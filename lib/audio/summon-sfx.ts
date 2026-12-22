/**
 * Motore SFX dedicato alle Evocazioni (Web Audio sintetico, Fire Force bass impact + arpeggi arcani).
 * Integrato con le preferenze audio globali (`audio-prefs.ts`) e ducking musica (`music-engine.ts`).
 */

import { getAudioPrefs, subscribeAudioPrefs } from './audio-prefs';
import { getGlobalSfx } from './global-sfx';
import { duckGlobalMusic } from './music-engine';
import type { SkillVfxKind } from '@/lib/data/character-skills';
import type { Rarity } from '@/lib/rarity';

export type SummonRarityTier = 'standard' | 'rare' | 'epic' | 'legendary' | 'mythic';

export function rarityToSummonTier(rarity: string | undefined): SummonRarityTier {
  switch (rarity) {
    case 'segreto':
    case 'esotico':
    case 'mitico':
      return 'mythic';
    case 'leggendario':
      return 'legendary';
    case 'epico':
      return 'epic';
    case 'raro':
      return 'rare';
    default:
      return 'standard';
  }
}

const RARITY_RANK: Record<string, number> = {
  comune: 0,
  'non-comune': 1,
  raro: 2,
  epico: 3,
  leggendario: 4,
  mitico: 5,
  esotico: 6,
  segreto: 7,
};

export function highestPullRarity(rarities: readonly string[]): Rarity {
  let best = 'comune';
  let bestRank = -1;
  for (const rarity of rarities) {
    const rank = RARITY_RANK[rarity] ?? 0;
    if (rank > bestRank) {
      bestRank = rank;
      best = rarity;
    }
  }
  return best as Rarity;
}

export interface SummonSfxEngine {
  unlock(): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  playBannerSwitch(): void;
  playShowcaseMove(vfx: SkillVfxKind, isUltimate: boolean): void;
  playCharge(count: 1 | 10, peakRarity: string): void;
  playShatter(peakRarity: string): void;
  playCardReveal(rarity: string): void;
  playSummaryFanfare(peakRarity: string): void;
  stopAll(): void;
}

type AudioContextCtor = new () => AudioContext;

function resolveAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function makeWarmDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 512;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    const biased = x + 0.08 * x * x;
    curve[i] = Math.tanh(biased * amount);
  }
  return curve;
}

export function createSummonSfx(options?: {
  initialVolume?: number;
  initialMuted?: boolean;
  onDuckMusic?: (amount: number, holdMs: number, releaseMs?: number) => void;
}): SummonSfxEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let driveCurve: Float32Array<ArrayBuffer> | null = null;
  let muted = options?.initialMuted ?? false;
  let volume = Math.max(0, Math.min(1, options?.initialVolume ?? 0.86));
  const onDuck = options?.onDuckMusic;
  const activeTimers = new Set<ReturnType<typeof setTimeout>>();

  function ensureContext(): AudioContext | null {
    if (ctx) return ctx;
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      if (typeof ctx.createDynamicsCompressor === 'function') {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -8;
        limiter.knee.value = 10;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.14;
        masterGain.connect(limiter);
        limiter.connect(ctx.destination);
      } else {
        masterGain.connect(ctx.destination);
      }
      driveCurve = makeWarmDriveCurve(3.8);
      return ctx;
    } catch {
      ctx = null;
      masterGain = null;
      return null;
    }
  }

  function getNoiseBuffer(ac: AudioContext): AudioBuffer {
    if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
    const length = Math.max(1, Math.floor(ac.sampleRate * 1.1));
    const buf = ac.createBuffer(1, length, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuf = buf;
    return buf;
  }

  function ready(): AudioContext | null {
    if (muted || volume <= 0) return null;
    const ac = ensureContext();
    if (!ac) return null;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }
    if (masterGain) {
      masterGain.gain.setValueAtTime(volume, ac.currentTime);
    }
    return ac;
  }

  function scheduleNote(
    ac: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    options?: { drive?: boolean; lowpassHz?: number },
  ): void {
    if (!masterGain) return;
    const t0 = ac.currentTime + Math.max(0, startOffset);
    const t1 = t0 + Math.max(0.02, duration);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(18, startFreq), t0);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(18, endFreq), t1);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.014, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    let lastNode: AudioNode = osc;
    if (options?.drive && driveCurve && typeof ac.createWaveShaper === 'function') {
      const shaper = ac.createWaveShaper();
      shaper.curve = driveCurve;
      shaper.oversample = '2x';
      lastNode.connect(shaper);
      lastNode = shaper;
    }
    if (options?.lowpassHz) {
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(options.lowpassHz, t0);
      lastNode.connect(filter);
      lastNode = filter;
    }
    lastNode.connect(gain);
    gain.connect(masterGain);
    osc.start(t0);
    osc.stop(t1 + 0.03);
  }

  function scheduleWhoosh(
    ac: AudioContext,
    startOffset: number,
    duration: number,
    fromHz: number,
    toHz: number,
    peakGain: number,
    q = 1.8,
  ): void {
    if (!masterGain) return;
    const t0 = ac.currentTime + Math.max(0, startOffset);
    const t1 = t0 + Math.max(0.03, duration);
    const src = ac.createBufferSource();
    src.buffer = getNoiseBuffer(ac);
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(q, t0);
    filter.frequency.setValueAtTime(Math.max(60, fromHz), t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, toHz), t1);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + duration * 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(t0);
    src.stop(t1 + 0.03);
  }

  function queueTimeout(fn: () => void, ms: number): void {
    const id = setTimeout(() => {
      activeTimers.delete(id);
      fn();
    }, ms);
    activeTimers.add(id);
  }

  function clearTimers(): void {
    for (const id of activeTimers) {
      clearTimeout(id);
    }
    activeTimers.clear();
  }

  return {
    unlock() {
      const ac = ensureContext();
      if (ac && ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
    },

    setMuted(nextMuted: boolean) {
      muted = Boolean(nextMuted);
      if (ctx && masterGain) {
        masterGain.gain.setValueAtTime(muted ? 0 : volume, ctx.currentTime);
      }
    },

    setVolume(nextVolume: number) {
      volume = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 0.86));
      if (ctx && masterGain && !muted) {
        masterGain.gain.setValueAtTime(volume, ctx.currentTime);
      }
    },

    playBannerSwitch() {
      const ac = ready();
      if (!ac) return;
      // Scorrevolezza pergamena + scintilla d'ottone caldo
      scheduleWhoosh(ac, 0, 0.14, 480, 1900, 0.16, 1.4);
      scheduleNote(ac, 'triangle', 523.25, 659.25, 0.01, 0.14, 0.13, { lowpassHz: 2400 });
      scheduleNote(ac, 'sine', 783.99, 1046.5, 0.05, 0.18, 0.08);
    },

    playShowcaseMove(vfx: SkillVfxKind, isUltimate: boolean) {
      if (muted || volume <= 0) return;
      const combat = getGlobalSfx();
      if (!combat) return;
      combat.unlock();
      if (isUltimate) {
        combat.playUltimate(vfx, 'cutin');
        queueTimeout(() => {
          combat.playUltimate(vfx, 'impact');
        }, 340);
      } else {
        combat.playSpecial(vfx, 'cutin');
        queueTimeout(() => {
          combat.playSpecial(vfx, 'impact');
        }, 220);
      }
    },

    playCharge(count: 1 | 10, peakRarity: string) {
      clearTimers();
      const ac = ready();
      if (!ac) return;
      const tier = rarityToSummonTier(peakRarity);
      onDuck?.(tier === 'mythic' || tier === 'legendary' ? 0.24 : 0.38, 1500, 420);

      // 1. Sub-bass ritual riser (Fire Force warm power hum)
      scheduleNote(ac, 'sine', 42, tier === 'mythic' ? 112 : 84, 0, 1.26, 0.34);
      scheduleNote(ac, 'sawtooth', 84, tier === 'mythic' ? 224 : 168, 0.06, 1.18, 0.15, {
        drive: true,
        lowpassHz: 620,
      });

      // 2. Swirling wind / meteor convergence (10 meteors for x10)
      scheduleWhoosh(ac, 0.04, 1.15, 220, 2600, 0.22, 1.6);
      const meteors = count === 10 ? 7 : 3;
      const pentatonic = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880, 1046.5];
      for (let i = 0; i < meteors; i++) {
        const offset = 0.08 + i * (0.95 / meteors);
        const freq = pentatonic[i % pentatonic.length];
        scheduleNote(ac, 'triangle', freq, freq * 1.03, offset, 0.26, 0.12);
        scheduleWhoosh(ac, offset, 0.18, 700 + i * 160, 2400 + i * 180, 0.09, 2.4);
      }

      // 3. High-rarity suspense fakeout surge around 0.68s
      if (tier === 'legendary' || tier === 'mythic') {
        scheduleNote(ac, 'sine', 96, 32, 0.68, 0.32, 0.44, { drive: true });
        scheduleNote(ac, 'triangle', 587.33, 1174.66, 0.72, 0.45, 0.18);
        if (tier === 'mythic') {
          scheduleNote(ac, 'sawtooth', 440, 880, 0.78, 0.46, 0.14, { drive: true, lowpassHz: 1800 });
        }
      }

      // 4. Anticipation shatter near end of charge
      queueTimeout(() => {
        this.playShatter(peakRarity);
      }, 1220);
    },

    playShatter(peakRarity: string) {
      const ac = ready();
      if (!ac) return;
      const tier = rarityToSummonTier(peakRarity);
      const isHigh = tier === 'mythic' || tier === 'legendary';
      onDuck?.(isHigh ? 0.18 : 0.32, isHigh ? 520 : 280, 420);

      // Fire Force sub-bass seal shatter drop
      scheduleNote(ac, 'sine', isHigh ? 140 : 108, 26, 0, isHigh ? 0.56 : 0.34, isHigh ? 0.54 : 0.38, {
        drive: true,
      });
      scheduleNote(ac, 'triangle', 190, 44, 0, 0.26, 0.32, { drive: true });
      scheduleWhoosh(ac, 0, isHigh ? 0.38 : 0.22, 3400, 320, isHigh ? 0.34 : 0.22, 1.1);

      // Crystalline shards burst
      const chord = isHigh ? [587.33, 880, 1174.66, 1479.98] : [440, 659.25, 880];
      chord.forEach((f, idx) => {
        scheduleNote(ac, 'sine', f, f * 1.015, 0.02 + idx * 0.024, 0.42, 0.13);
      });
    },

    playCardReveal(rarity: string) {
      const ac = ready();
      if (!ac) return;
      const tier = rarityToSummonTier(rarity);

      if (tier === 'standard') {
        scheduleWhoosh(ac, 0, 0.12, 600, 1800, 0.14);
        scheduleNote(ac, 'triangle', 440, 523.25, 0.02, 0.22, 0.18);
        scheduleNote(ac, 'sine', 659.25, 659.25, 0.07, 0.26, 0.12);
        return;
      }

      if (tier === 'rare') {
        scheduleWhoosh(ac, 0, 0.16, 700, 2400, 0.18);
        [440, 554.37, 659.25, 880].forEach((f, i) => {
          scheduleNote(ac, 'triangle', f, f, 0.02 + i * 0.045, 0.32, 0.16);
        });
        return;
      }

      if (tier === 'epic') {
        onDuck?.(0.35, 360, 380);
        scheduleNote(ac, 'sine', 98, 36, 0, 0.28, 0.34, { drive: true });
        scheduleWhoosh(ac, 0, 0.22, 500, 3000, 0.22);
        [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => {
          scheduleNote(ac, 'triangle', f, f * 1.006, 0.03 + i * 0.05, 0.44, 0.16);
        });
        return;
      }

      if (tier === 'legendary') {
        onDuck?.(0.24, 520, 440);
        scheduleNote(ac, 'sine', 124, 29, 0, 0.45, 0.46, { drive: true });
        scheduleNote(ac, 'sawtooth', 196, 196, 0.04, 0.42, 0.15, { lowpassHz: 1100 });
        scheduleWhoosh(ac, 0, 0.28, 3600, 420, 0.26, 1.2);
        [440, 554.37, 659.25, 880, 1108.73, 1318.5].forEach((f, i) => {
          scheduleNote(ac, 'triangle', f, f * 1.008, 0.03 + i * 0.05, 0.56, 0.16);
        });
        return;
      }

      // Mythic / Exotic / Secret — Fire Force seismic drop + celestial gold choir shimmer
      onDuck?.(0.16, 760, 540);
      scheduleNote(ac, 'sine', 150, 24, 0, 0.68, 0.56, { drive: true });
      scheduleNote(ac, 'sawtooth', 110, 44, 0, 0.42, 0.28, { drive: true, lowpassHz: 680 });
      scheduleWhoosh(ac, 0, 0.42, 4200, 260, 0.32, 1.0);
      [293.66, 440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760].forEach((f, i) => {
        scheduleNote(ac, i % 2 === 0 ? 'triangle' : 'sine', f, f * 1.01, 0.04 + i * 0.048, 0.72, 0.15);
      });
    },

    playSummaryFanfare(peakRarity: string) {
      const ac = ready();
      if (!ac) return;
      const tier = rarityToSummonTier(peakRarity);
      onDuck?.(0.32, 520, 440);
      const chord = tier === 'mythic' || tier === 'legendary'
        ? [293.66, 440, 587.33, 739.99, 880, 1174.66]
        : [261.63, 392, 523.25, 659.25, 783.99];
      scheduleNote(ac, 'sine', 110, 38, 0, 0.34, 0.34, { drive: true });
      chord.forEach((f, i) => {
        scheduleNote(ac, 'triangle', f, f, 0.03 + i * 0.055, 0.55, 0.14);
      });
    },

    stopAll() {
      clearTimers();
    },
  };
}

let sharedSummonSfx: SummonSfxEngine | null = null;
let prefsUnsub: (() => void) | null = null;

export function getGlobalSummonSfx(): SummonSfxEngine | null {
  if (typeof window === 'undefined') return null;
  if (!sharedSummonSfx) {
    const prefs = getAudioPrefs();
    sharedSummonSfx = createSummonSfx({
      initialVolume: prefs.sfxVolume,
      initialMuted: prefs.masterMuted || prefs.sfxMuted,
      onDuckMusic: duckGlobalMusic,
    });
    if (!prefsUnsub) {
      prefsUnsub = subscribeAudioPrefs((next) => {
        sharedSummonSfx?.setMuted(next.masterMuted || next.sfxMuted);
        sharedSummonSfx?.setVolume(next.sfxVolume);
      });
    }
  }
  return sharedSummonSfx;
}
