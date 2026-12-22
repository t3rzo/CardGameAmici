/**
 * Motore SFX dedicato alle Evocazioni (Web Audio sintetico, Fire Force bass impact + eventi dedicati per rarità).
 * 7 tier distinti: standard, rare, epic, legendary, exotic, mythic, secret.
 * Integrato con le preferenze audio globali (`audio-prefs.ts`) e ducking musica (`music-engine.ts`).
 */

import { getAudioPrefs, subscribeAudioPrefs } from './audio-prefs';
import { getGlobalSfx } from './global-sfx';
import { duckGlobalMusic } from './music-engine';
import type { SkillVfxKind } from '@/lib/data/character-skills';
import type { Rarity } from '@/lib/rarity';

export type SummonRarityTier =
  | 'standard'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'exotic'
  | 'mythic'
  | 'secret';

export function rarityToSummonTier(rarity: string | undefined): SummonRarityTier {
  switch (rarity) {
    case 'segreto':
      return 'secret';
    case 'mitico':
      return 'mythic';
    case 'esotico':
      return 'exotic';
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

export function summonChargeDurationMs(rarity: string | undefined): number {
  switch (rarityToSummonTier(rarity)) {
    case 'secret':
      return 3600;
    case 'mythic':
      return 3400;
    case 'exotic':
      return 3100;
    case 'legendary':
      return 2800;
    case 'epic':
      return 2250;
    case 'rare':
      return 1900;
    default:
      return 1600;
  }
}

const RARITY_RANK: Record<string, number> = {
  comune: 0,
  'non-comune': 1,
  raro: 2,
  epico: 3,
  leggendario: 4,
  esotico: 5,
  mitico: 6,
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
      driveCurve = makeWarmDriveCurve(4.1);
      return ctx;
    } catch {
      ctx = null;
      masterGain = null;
      return null;
    }
  }

  function getNoiseBuffer(ac: AudioContext): AudioBuffer {
    if (noiseBuf && noiseBuf.sampleRate === ac.sampleRate) return noiseBuf;
    const length = Math.max(1, Math.floor(ac.sampleRate * 1.4));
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
    noteOpts?: { drive?: boolean; lowpassHz?: number },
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
    if (noteOpts?.drive && driveCurve && typeof ac.createWaveShaper === 'function') {
      const shaper = ac.createWaveShaper();
      shaper.curve = driveCurve;
      shaper.oversample = '2x';
      lastNode.connect(shaper);
      lastNode = shaper;
    }
    if (noteOpts?.lowpassHz) {
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(noteOpts.lowpassHz, t0);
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
      const totalMs = summonChargeDurationMs(peakRarity);
      const isTopTier = tier === 'legendary' || tier === 'exotic' || tier === 'mythic' || tier === 'secret';

      onDuck?.(isTopTier ? 0.18 : 0.36, totalMs + 160, 480);

      // Act 1: Universal base altar ignition + swirling wisps
      scheduleNote(ac, 'sine', 42, isTopTier ? 94 : 78, 0, Math.min(1.4, totalMs / 1000 * 0.65), 0.34);
      scheduleNote(ac, 'sawtooth', 84, 168, 0.05, 1.05, 0.14, { drive: true, lowpassHz: 560 });
      scheduleWhoosh(ac, 0.04, 1.05, 220, 2400, 0.2, 1.6);

      const meteors = count === 10 ? 8 : 3;
      const pentatonic = [293.66, 349.23, 440, 523.25, 587.33, 698.46, 880, 1046.5];
      for (let i = 0; i < meteors; i++) {
        const offset = 0.08 + i * (0.78 / meteors);
        const freq = pentatonic[i % pentatonic.length];
        scheduleNote(ac, 'triangle', freq, freq * 1.03, offset, 0.24, 0.11);
        scheduleWhoosh(ac, offset, 0.16, 720 + i * 140, 2300 + i * 160, 0.08, 2.3);
      }

      // Act 2: Bespoke multi-act cinematic audio per top rarity
      if (tier === 'epic') {
        scheduleNote(ac, 'sawtooth', 146.83, 293.66, 0.85, 0.85, 0.15, { drive: true, lowpassHz: 1100 });
        scheduleWhoosh(ac, 0.9, 0.72, 420, 3200, 0.24, 2.2);
        [440, 587.33, 739.99, 880].forEach((f, idx) => {
          scheduleNote(ac, 'triangle', f, f * 1.02, 1.05 + idx * 0.14, 0.36, 0.13);
        });
      } else if (tier === 'legendary') {
        // SOLAR ECLIPSE: Deep brass solar horn + ascending golden spears
        scheduleNote(ac, 'sine', 92, 34, 0.88, 0.42, 0.48, { drive: true });
        scheduleNote(ac, 'sawtooth', 146.83, 220, 0.95, 1.25, 0.2, { drive: true, lowpassHz: 940 });
        scheduleNote(ac, 'triangle', 293.66, 440, 0.98, 1.25, 0.18);
        scheduleWhoosh(ac, 1.0, 1.15, 280, 3400, 0.26, 1.4);
        [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, idx) => {
          scheduleNote(ac, 'sine', f, f * 1.01, 1.12 + idx * 0.16, 0.46, 0.14);
        });
      } else if (tier === 'exotic') {
        // PRISMATIC REALITY SHATTER: Detuned glass bend + crystalline shard cracks
        scheduleNote(ac, 'sine', 112, 38, 0.84, 0.36, 0.46, { drive: true });
        scheduleWhoosh(ac, 0.86, 0.45, 3800, 460, 0.28, 3.2);
        const cracks = [1318.5, 1567.98, 1975.53, 2349.32, 2637.02, 3135.96];
        cracks.forEach((f, idx) => {
          scheduleNote(ac, 'triangle', f, f * 0.96, 1.02 + idx * 0.17, 0.28, 0.14);
          scheduleNote(ac, 'sine', f * 1.012, f * 1.04, 1.05 + idx * 0.17, 0.34, 0.1);
        });
        scheduleNote(ac, 'sawtooth', 164.81, 329.63, 1.15, 1.35, 0.16, { drive: true, lowpassHz: 1600 });
      } else if (tier === 'mythic') {
        // CRIMSON ASTRAL CATACLYSM (Fire Force): Twin-stage breakthrough + pillar roar + seismic rumble
        scheduleNote(ac, 'sine', 128, 26, 0.9, 0.48, 0.56, { drive: true });
        scheduleNote(ac, 'sawtooth', 73.42, 146.83, 0.95, 1.65, 0.24, { drive: true, lowpassHz: 780 });
        scheduleWhoosh(ac, 0.96, 1.55, 160, 3800, 0.32, 1.1);
        // Twin flame helix strikes
        [1.18, 1.52, 1.86, 2.18].forEach((offset, idx) => {
          scheduleNote(ac, 'sine', 110 + idx * 14, 28, offset, 0.24, 0.42, { drive: true });
          scheduleWhoosh(ac, offset, 0.24, 600 + idx * 320, 3400, 0.18, 2.0);
        });
        [440, 554.37, 659.25, 880, 1108.73].forEach((f, idx) => {
          scheduleNote(ac, 'triangle', f, f * 1.02, 1.45 + idx * 0.18, 0.52, 0.15);
        });
      } else if (tier === 'secret') {
        // DIMENSIONAL SINGULARITY / NETRUNNER ANOMALY: Signal hijack + laser constellation lock
        scheduleNote(ac, 'sawtooth', 880, 110, 0.9, 0.28, 0.22, { drive: true, lowpassHz: 2800 });
        scheduleNote(ac, 'sine', 142, 24, 0.94, 0.46, 0.54, { drive: true });
        const nodes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
        nodes.forEach((f, idx) => {
          scheduleNote(ac, 'sine', f, f, 1.18 + idx * 0.21, 0.38, 0.14);
          scheduleNote(ac, 'triangle', f * 0.5, f * 0.505, 1.2 + idx * 0.21, 0.42, 0.1);
        });
        scheduleWhoosh(ac, 1.35, 1.4, 260, 4800, 0.26, 2.8);
      }

      // Act 3: Final Shatter Detonation timed near end of ritual
      const shatterMs = Math.max(850, totalMs - 360);
      queueTimeout(() => {
        this.playShatter(peakRarity);
      }, shatterMs);
    },

    playShatter(peakRarity: string) {
      const ac = ready();
      if (!ac) return;
      const tier = rarityToSummonTier(peakRarity);
      const isSupreme = tier === 'mythic' || tier === 'secret';
      const isHigh = isSupreme || tier === 'legendary' || tier === 'exotic';
      onDuck?.(isSupreme ? 0.12 : isHigh ? 0.18 : 0.32, isHigh ? 560 : 280, 440);

      // Fire Force sub-bass seal shatter drop
      scheduleNote(ac, 'sine', isSupreme ? 168 : isHigh ? 142 : 108, 22, 0, isSupreme ? 0.72 : isHigh ? 0.56 : 0.34, isSupreme ? 0.62 : isHigh ? 0.54 : 0.38, {
        drive: true,
      });
      scheduleNote(ac, 'triangle', isSupreme ? 220 : 190, 38, 0, 0.32, isSupreme ? 0.38 : 0.3, { drive: true });
      scheduleWhoosh(ac, 0, isHigh ? 0.44 : 0.22, 3800, 260, isHigh ? 0.36 : 0.22, 1.0);

      if (tier === 'exotic') {
        [783.99, 1046.5, 1318.5, 1567.98, 2093, 2637.02].forEach((f, idx) => {
          scheduleNote(ac, 'triangle', f, f * 1.03, 0.015 + idx * 0.022, 0.52, 0.14);
        });
        return;
      }
      if (tier === 'secret') {
        [523.25, 783.99, 1046.5, 1567.98, 2093, 2637.02].forEach((f, idx) => {
          scheduleNote(ac, 'sine', f, f * 1.01, 0.015 + idx * 0.02, 0.64, 0.15);
        });
        return;
      }
      const chord = isHigh ? [587.33, 880, 1174.66, 1479.98, 1760] : [440, 659.25, 880];
      chord.forEach((f, idx) => {
        scheduleNote(ac, 'sine', f, f * 1.015, 0.02 + idx * 0.024, 0.48, 0.14);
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
        onDuck?.(0.22, 560, 440);
        scheduleNote(ac, 'sine', 128, 28, 0, 0.48, 0.48, { drive: true });
        scheduleNote(ac, 'sawtooth', 196, 196, 0.04, 0.48, 0.16, { lowpassHz: 1180 });
        scheduleWhoosh(ac, 0, 0.3, 3600, 420, 0.26, 1.2);
        [440, 554.37, 659.25, 880, 1108.73, 1318.5].forEach((f, i) => {
          scheduleNote(ac, 'triangle', f, f * 1.008, 0.03 + i * 0.048, 0.6, 0.16);
        });
        return;
      }

      if (tier === 'exotic') {
        onDuck?.(0.18, 660, 480);
        scheduleNote(ac, 'sine', 142, 26, 0, 0.56, 0.52, { drive: true });
        scheduleWhoosh(ac, 0, 0.34, 4200, 380, 0.3, 2.2);
        [523.25, 659.25, 783.99, 987.77, 1318.5, 1567.98, 1975.53].forEach((f, i) => {
          scheduleNote(ac, i % 2 === 0 ? 'triangle' : 'sine', f, f * 1.014, 0.025 + i * 0.044, 0.66, 0.15);
        });
        return;
      }

      if (tier === 'mythic') {
        onDuck?.(0.14, 820, 560);
        scheduleNote(ac, 'sine', 162, 22, 0, 0.74, 0.6, { drive: true });
        scheduleNote(ac, 'sawtooth', 110, 42, 0, 0.48, 0.3, { drive: true, lowpassHz: 720 });
        scheduleWhoosh(ac, 0, 0.44, 4400, 240, 0.34, 1.0);
        [293.66, 440, 554.37, 659.25, 880, 1108.73, 1318.5, 1760].forEach((f, i) => {
          scheduleNote(ac, i % 2 === 0 ? 'triangle' : 'sine', f, f * 1.01, 0.04 + i * 0.048, 0.76, 0.16);
        });
        return;
      }

      // Secret — Celestial Singularity / Electric-Gold Chord
      onDuck?.(0.12, 880, 600);
      scheduleNote(ac, 'sine', 174, 21, 0, 0.78, 0.6, { drive: true });
      scheduleNote(ac, 'sawtooth', 261.63, 130.81, 0.02, 0.42, 0.2, { drive: true, lowpassHz: 1800 });
      scheduleWhoosh(ac, 0, 0.42, 5000, 300, 0.32, 2.4);
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093].forEach((f, i) => {
        scheduleNote(ac, 'sine', f, f * 1.006, 0.03 + i * 0.045, 0.82, 0.15);
      });
    },

    playSummaryFanfare(peakRarity: string) {
      const ac = ready();
      if (!ac) return;
      const tier = rarityToSummonTier(peakRarity);
      const isTop = tier === 'legendary' || tier === 'exotic' || tier === 'mythic' || tier === 'secret';
      onDuck?.(isTop ? 0.26 : 0.34, 540, 440);
      const chord = isTop
        ? [293.66, 440, 587.33, 739.99, 880, 1174.66]
        : [261.63, 392, 523.25, 659.25, 783.99];
      scheduleNote(ac, 'sine', isTop ? 124 : 104, 34, 0, 0.38, 0.38, { drive: true });
      chord.forEach((f, i) => {
        scheduleNote(ac, 'triangle', f, f, 0.03 + i * 0.055, 0.58, 0.14);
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
