import type { PassiveFeedbackKind } from '@/components/PassiveCombatFeedback';
import { hasBrowserUserActivation, sliderToBusGain } from './start-thud';

export type CombatAttackVariant = 'punch' | 'slash' | 'kick' | 'heavy';
export type CombatCardRank = 1 | 2 | 3;

export interface CombatSfxOptions {
  createContext?: () => AudioContext | null;
  now?: () => number;
  hasUserActivation?: () => boolean;
  initialMuted?: boolean;
  initialVolume?: number;
  onDuckMusic?: (db: number, holdMs: number) => void;
}

export interface CombatSfxEngine {
  unlock(): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  playAttack(variant?: CombatAttackVariant, rank?: CombatCardRank): void;
  playHit(isCrit?: boolean, variant?: CombatAttackVariant, rank?: CombatCardRank): void;
  playCardStrike(rank?: CombatCardRank, variant?: CombatAttackVariant): void;
  playCardRankMerge(newRank?: 2 | 3): void;
  playComboChainStep(step?: number): void;
  playStanceLock(isCounter?: boolean): void;
  playPostureBreak(): void;
  playTagAssist(bonded?: boolean): void;
  playBlock(isCounter?: boolean): void;
  playSpecial(vfx?: string, phase?: 'cutin' | 'impact'): void;
  playUltimate(vfx?: string, phase?: 'cutin' | 'impact'): void;
  playKo(): void;
  playPassive(kind: PassiveFeedbackKind): void;
  playHeal(): void;
  playSwitch(): void;
  playVsClash(): void;
  playTurnReady(): void;
  playTimerTick(urgent?: boolean): void;
  playUiHover(): void;
  playUiConfirm(): void;
  playVictory(): void;
  playDefeat(): void;
  dispose(): void;
}

type ShaperKind = 'warm' | 'crunch' | 'drop';

const NORMAL_ATTACK_CYCLE: readonly CombatAttackVariant[] = ['punch', 'kick', 'slash'];

function defaultCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number, seedInit: number): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = Math.max(8000, Math.round(ctx.sampleRate || 44100));
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let seed = seedInit || 1337;
  for (let i = 0; i < length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = ((seed >>> 0) / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

function createWarmShaperCurve(drive = 2.1, samples = 256): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = norm > 0 ? Math.tanh(x * drive) / norm : x;
  }
  return curve;
}

/**
 * Curva di saturazione asimmetrica stile Fire Force: enfatizza armoniche pari e dispari
 * mantenendo il segnale normalizzato in [-1, 1] senza clip digitale incontrollato.
 */
function createAsymmetricFireForceCurve(drive: number, samples = 512): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  const posDrive = drive * 1.16;
  const negDrive = drive * 0.86;
  const posNorm = Math.tanh(posDrive) || 1;
  const negNorm = Math.tanh(negDrive) || 1;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    if (x >= 0) {
      curve[i] = Math.tanh(x * posDrive) / posNorm;
    } else {
      curve[i] = (Math.tanh(x * negDrive) / negNorm) * 0.94;
    }
  }
  return curve;
}

/**
 * Motore SFX procedurale polifonico (Web Audio API) stile anime/Fire Force per combattimento,
 * special, ultimate, passive e UI.
 * Bus master con scala percettiva quadratica, limiter DynamicsCompressor anti-clipping,
 * saturazione asimmetrica per bass-drop profondi e ducking musicale automatico.
 */
export function createCombatSfx(options: CombatSfxOptions = {}): CombatSfxEngine {
  const customPipeline = Boolean(options.createContext);
  const createCtx = options.createContext ?? defaultCreateContext;
  const nowMs = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const hasActivation = options.hasUserActivation ?? hasBrowserUserActivation;
  const onDuckMusic = options.onDuckMusic;

  let ctx: AudioContext | null = null;
  let masterBus: GainNode | null = null;
  let limiter: DynamicsCompressorNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let warmCurve: Float32Array<ArrayBuffer> | null = null;
  let crunchCurve: Float32Array<ArrayBuffer> | null = null;
  let dropCurve: Float32Array<ArrayBuffer> | null = null;
  let disposed = false;
  let muted = Boolean(options.initialMuted);
  let volume = Number.isFinite(options.initialVolume) ? Math.max(0, Math.min(1, options.initialVolume!)) : 0.86;
  let variationSeed = 0x51a7c3d1;
  let attackCycleIdx = 0;
  let lastHoverAt = -Infinity;
  let lastTurnAt = -Infinity;

  const nextUnit = (): number => {
    variationSeed ^= variationSeed << 13;
    variationSeed ^= variationSeed >>> 17;
    variationSeed ^= variationSeed << 5;
    return ((variationSeed >>> 0) % 10000) / 10000;
  };

  /** Piccola variazione di pitch (±4.5%) per eliminare la ripetizione meccanica sui colpi. */
  const jitterPitch = (spread = 0.045): number => 1 + (nextUnit() * 2 - 1) * spread;
  /** Piccola variazione di volume (±10%) per naturalezza. */
  const jitterGain = (spread = 0.1): number => 1 + (nextUnit() * 2 - 1) * spread;

  const isVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

  const syncGain = () => {
    if (!masterBus) return;
    const target = muted ? 0 : sliderToBusGain(volume) * 0.88;
    try {
      if (ctx && typeof masterBus.gain.setTargetAtTime === 'function') {
        masterBus.gain.setTargetAtTime(target, ctx.currentTime, 0.015);
      } else {
        masterBus.gain.value = target;
      }
    } catch {
      masterBus.gain.value = target;
    }
  };

  const ensureReady = (fromGesture = false): AudioContext | null => {
    if (disposed || muted || volume <= 0 || !isVisible()) return null;
    if (!customPipeline && !fromGesture && !ctx && !hasActivation()) return null;
    try {
      if (!ctx) {
        ctx = createCtx();
        if (!ctx) return null;
        masterBus = ctx.createGain();
        masterBus.gain.value = muted ? 0 : sliderToBusGain(volume) * 0.88;
        if (typeof ctx.createDynamicsCompressor === 'function') {
          limiter = ctx.createDynamicsCompressor();
          try {
            limiter.threshold.value = -6;
            limiter.knee.value = 8;
            limiter.ratio.value = 16;
            limiter.attack.value = 0.002;
            limiter.release.value = 0.11;
          } catch {
            // Parametri opzionali nei mock
          }
          masterBus.connect(limiter);
          limiter.connect(ctx.destination);
        } else {
          masterBus.connect(ctx.destination);
        }
        noiseBuf = createNoiseBuffer(ctx, 0.85, 0x9e3779b9);
        warmCurve = createWarmShaperCurve(2.1);
        crunchCurve = createAsymmetricFireForceCurve(4.6);
        dropCurve = createAsymmetricFireForceCurve(5.8);
      }
      if (ctx.state === 'closed') return null;
      if (ctx.state === 'suspended' && (fromGesture || customPipeline || hasActivation())) {
        try {
          void ctx.resume()?.catch?.(() => undefined);
        } catch {
          // ignora
        }
      }
      return ctx.state === 'running' || customPipeline ? ctx : null;
    } catch {
      return null;
    }
  };

  const resolveCurve = (kind?: ShaperKind): Float32Array<ArrayBuffer> | null => {
    if (kind === 'drop') return dropCurve;
    if (kind === 'crunch') return crunchCurve;
    if (kind === 'warm') return warmCurve;
    return null;
  };

  const triggerDuck = (db: number, holdMs: number) => {
    try {
      onDuckMusic?.(db, holdMs);
    } catch {
      // ignora eventuali errori nel callback esterno
    }
  };

  const tone = (
    audio: AudioContext,
    opts: {
      type: OscillatorType;
      startHz: number;
      endHz?: number;
      startOffset?: number;
      duration: number;
      peak: number;
      attack?: number;
      saturate?: boolean;
      shaper?: ShaperKind;
      filterHz?: number;
      filterEndHz?: number;
      filterType?: BiquadFilterType;
      filterQ?: number;
    },
  ) => {
    if (!masterBus || typeof audio.createOscillator !== 'function') return;
    const t0 = audio.currentTime + (opts.startOffset ?? 0);
    const dur = Math.max(0.018, opts.duration);
    const atk = Math.min(dur * 0.88, Math.max(0.002, opts.attack ?? 0.006));
    const nodes: AudioNode[] = [];
    try {
      const osc = audio.createOscillator();
      const env = audio.createGain();
      nodes.push(osc, env);
      osc.type = opts.type;
      osc.frequency.setValueAtTime(Math.max(20, opts.startHz), t0);
      if (opts.endHz && opts.endHz !== opts.startHz) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endHz), t0 + dur);
      }
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.001, opts.peak), t0 + atk);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let chain: AudioNode = osc;
      const curve = resolveCurve(opts.shaper ?? (opts.saturate ? 'warm' : undefined));
      if (curve && typeof audio.createWaveShaper === 'function') {
        const shaper = audio.createWaveShaper();
        shaper.curve = curve;
        nodes.push(shaper);
        chain.connect(shaper);
        chain = shaper;
      }
      if (opts.filterHz && typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = opts.filterType ?? 'lowpass';
        if (opts.filterQ !== undefined) filter.Q.value = opts.filterQ;
        filter.frequency.setValueAtTime(Math.max(40, opts.filterHz), t0);
        if (opts.filterEndHz && opts.filterEndHz !== opts.filterHz) {
          filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEndHz), t0 + dur);
        }
        nodes.push(filter);
        chain.connect(filter);
        chain = filter;
      }
      chain.connect(env);
      env.connect(masterBus);
      osc.onended = () => {
        for (const node of nodes) {
          try {
            node.disconnect();
          } catch {
            // ignora
          }
        }
      };
      osc.start(t0);
      osc.stop(t0 + dur + 0.025);
    } catch {
      // ignora errori di nodi in contesti parziali
    }
  };

  const noise = (
    audio: AudioContext,
    opts: {
      startOffset?: number;
      duration: number;
      peak: number;
      attack?: number;
      filterType?: BiquadFilterType;
      startHz: number;
      endHz: number;
      q?: number;
      shaper?: ShaperKind;
    },
  ) => {
    if (!masterBus || !noiseBuf || typeof audio.createBufferSource !== 'function') return;
    const t0 = audio.currentTime + (opts.startOffset ?? 0);
    const dur = Math.max(0.015, Math.min(0.82, opts.duration));
    const atk = Math.min(dur * 0.9, Math.max(0.002, opts.attack ?? Math.min(0.01, dur * 0.22)));
    const nodes: AudioNode[] = [];
    try {
      const src = audio.createBufferSource();
      src.buffer = noiseBuf;
      const env = audio.createGain();
      nodes.push(src, env);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.001, opts.peak), t0 + atk);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let chain: AudioNode = src;
      const curve = resolveCurve(opts.shaper);
      if (curve && typeof audio.createWaveShaper === 'function') {
        const shaper = audio.createWaveShaper();
        shaper.curve = curve;
        nodes.push(shaper);
        chain.connect(shaper);
        chain = shaper;
      }
      if (typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = opts.filterType ?? 'bandpass';
        if (opts.q !== undefined) filter.Q.value = opts.q;
        filter.frequency.setValueAtTime(Math.max(60, opts.startHz), t0);
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endHz), t0 + dur);
        nodes.push(filter);
        chain.connect(filter);
        chain = filter;
      }
      chain.connect(env);
      env.connect(masterBus);
      src.onended = () => {
        for (const node of nodes) {
          try {
            node.disconnect();
          } catch {
            // ignora
          }
        }
      };
      src.start(t0);
      src.stop(t0 + dur + 0.025);
    } catch {
      // ignora
    }
  };

  return {
    unlock() {
      void ensureReady(true);
    },

    setMuted(value: boolean) {
      muted = value;
      syncGain();
    },

    setVolume(value: number) {
      volume = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
      syncGain();
    },

    playAttack(variant?: CombatAttackVariant, rank: CombatCardRank = 1) {
      const audio = ensureReady();
      if (!audio) return;
      const activeVariant = variant ?? NORMAL_ATTACK_CYCLE[attackCycleIdx++ % NORMAL_ATTACK_CYCLE.length];
      const p = jitterPitch(0.055);
      const g = jitterGain(0.08);
      const rankBoost = rank === 3 ? 1.24 : rank === 2 ? 1.12 : 1.0;

      if (activeVariant === 'slash') {
        // Fendente supersonico + bagliore acciaio + taglio sub
        noise(audio, { duration: 0.16, peak: 0.28 * g * rankBoost, filterType: 'bandpass', startHz: 3600 * p, endHz: 620 * p, q: 2.1 });
        tone(audio, { type: 'triangle', startHz: 1180 * p, endHz: 1760 * p, duration: 0.11, peak: 0.12 * g * rankBoost, filterHz: 3200 });
        tone(audio, { type: 'sine', startHz: 185 * p, endHz: 54 * p, duration: 0.12, peak: 0.24 * g * rankBoost, shaper: 'crunch', filterHz: 780 });
      } else if (activeVariant === 'kick') {
        // Calcio pesante: sweep sub profondo da petto + strappo d'aria basso
        noise(audio, { duration: 0.15, peak: 0.26 * g * rankBoost, filterType: 'bandpass', startHz: 1450 * p, endHz: 240 * p, q: 1.3 });
        tone(audio, { type: 'sine', startHz: 165 * p, endHz: 42 * p, duration: 0.15, peak: 0.34 * g * rankBoost, shaper: 'crunch', filterHz: 620 });
        tone(audio, { type: 'triangle', startHz: 310 * p, endHz: 88 * p, duration: 0.09, peak: 0.2 * g * rankBoost, shaper: 'warm' });
      } else if (activeVariant === 'heavy') {
        // Caricamento/fendente massiccio con basso sismico saturo
        noise(audio, { duration: 0.22, peak: 0.32 * g * rankBoost, filterType: 'bandpass', startHz: 1050 * p, endHz: 175 * p, q: 1.2, shaper: 'warm' });
        tone(audio, { type: 'sine', startHz: 145 * p, endHz: 34 * p, duration: 0.22, peak: 0.42 * g * rankBoost, shaper: 'crunch', filterHz: 540 });
        tone(audio, { type: 'sawtooth', startHz: 220 * p, endHz: 62 * p, duration: 0.16, peak: 0.2 * g * rankBoost, shaper: 'crunch', filterHz: 850 });
      } else {
        // 'punch': strappo d'aria veloce + sweep di basso + snap netto
        noise(audio, { duration: 0.13, peak: 0.26 * g * rankBoost, filterType: 'bandpass', startHz: 2200 * p, endHz: 380 * p, q: 1.5 });
        tone(audio, { type: 'triangle', startHz: 230 * p, endHz: 62 * p, duration: 0.12, peak: 0.28 * g * rankBoost, shaper: 'crunch', filterHz: 920 });
        tone(audio, { type: 'sine', startHz: 490 * p, endHz: 140 * p, duration: 0.06, peak: 0.16 * g * rankBoost });
      }

      // Escalation Fire Force per carte Rank ★2 / ★3
      if (rank >= 2) {
        tone(audio, {
          type: 'sine',
          startHz: (rank === 3 ? 155 : 132) * p,
          endHz: rank === 3 ? 28 : 38,
          startOffset: 0.014,
          duration: rank === 3 ? 0.26 : 0.18,
          peak: (rank === 3 ? 0.42 : 0.28) * g,
          shaper: rank === 3 ? 'drop' : 'crunch',
          filterHz: 540,
        });
      }
      if (rank === 3) {
        triggerDuck(-7, 260);
        noise(audio, {
          startOffset: 0.012,
          duration: 0.14,
          peak: 0.24 * g,
          filterType: 'bandpass',
          startHz: 4400 * p,
          endHz: 1100,
          q: 2.0,
          shaper: 'crunch',
        });
        tone(audio, {
          type: 'triangle',
          startHz: 1568 * p,
          endHz: 2349 * p,
          startOffset: 0.01,
          duration: 0.16,
          peak: 0.14 * g,
        });
      }
    },

    playHit(isCrit = false, variant?: CombatAttackVariant, rank: CombatCardRank = 1) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.05);
      const g = jitterGain(0.08);

      if (isCrit) {
        // SIGNATURE FIRE FORCE BASS DROP:
        // 1) Micro-vuoto / respiro 18ms -> 2) Sub 808 saturo colossale -> 3) Urlo metallico/ottone -> 4) Esplosione lowpass
        triggerDuck(-9, 340);
        noise(audio, {
          duration: 0.018,
          attack: 0.015,
          peak: 0.22 * g,
          filterType: 'bandpass',
          startHz: 850 * p,
          endHz: 3400 * p,
          q: 1.6,
        });
        const dropOffset = 0.018;
        tone(audio, {
          type: 'sine',
          startHz: 175 * p,
          endHz: 25,
          startOffset: dropOffset,
          duration: 0.42,
          attack: 0.004,
          peak: 0.56 * g,
          shaper: 'drop',
          filterHz: 520,
        });
        tone(audio, {
          type: 'triangle',
          startHz: 195 * p,
          endHz: 36,
          startOffset: dropOffset,
          duration: 0.34,
          attack: 0.004,
          peak: 0.34 * g,
          shaper: 'crunch',
          filterHz: 860,
        });
        tone(audio, {
          type: 'sawtooth',
          startHz: 640 * p,
          endHz: 980 * p,
          startOffset: dropOffset + 0.006,
          duration: 0.24,
          peak: 0.16 * g,
          shaper: 'crunch',
          filterHz: 2500,
        });
        tone(audio, {
          type: 'triangle',
          startHz: 1320 * p,
          endHz: 1760 * p,
          startOffset: dropOffset + 0.016,
          duration: 0.2,
          peak: 0.12 * g,
        });
        noise(audio, {
          startOffset: dropOffset,
          duration: 0.27,
          peak: 0.38 * g,
          filterType: 'lowpass',
          startHz: 2800,
          endHz: 170,
          shaper: 'crunch',
        });
        return;
      }

      // Impatto normale Fire Force:
      // 1) Sub-bass pulito (120 -> 36 Hz)
      tone(audio, {
        type: 'sine',
        startHz: 120 * p,
        endHz: 36,
        duration: 0.22,
        attack: 0.004,
        peak: 0.48 * g,
      });
      // 2) Layer crunch asimmetrico Fire Force (drive 4.6, 190 -> 44 Hz, filtrato 900 Hz)
      tone(audio, {
        type: 'sawtooth',
        startHz: 190 * p,
        endHz: 44,
        duration: 0.19,
        attack: 0.004,
        peak: 0.32 * g,
        shaper: 'crunch',
        filterHz: 900,
      });
      // 3) Transient crack secco (noise filtrato)
      noise(audio, {
        duration: 0.11,
        peak: 0.27 * g,
        filterType: 'lowpass',
        startHz: 2100 * p,
        endHz: 260,
      });

      // 4) Accento per variante
      if (variant === 'slash') {
        tone(audio, { type: 'triangle', startHz: 1480 * p, endHz: 2120 * p, duration: 0.14, peak: 0.14 * g });
        noise(audio, { duration: 0.09, peak: 0.16 * g, filterType: 'highpass', startHz: 3800 * p, endHz: 1800 });
      } else if (variant === 'kick') {
        tone(audio, { type: 'sine', startHz: 94 * p, endHz: 30, duration: 0.26, peak: 0.36 * g, shaper: 'warm', filterHz: 420 });
      } else if (variant === 'heavy') {
        tone(audio, { type: 'sine', startHz: 82 * p, endHz: 26, duration: 0.34, peak: 0.42 * g, shaper: 'crunch', filterHz: 380 });
        noise(audio, { duration: 0.21, peak: 0.24 * g, filterType: 'lowpass', startHz: 850, endHz: 120 });
      } else if (variant === 'punch') {
        tone(audio, { type: 'triangle', startHz: 320 * p, endHz: 92, duration: 0.085, peak: 0.26 * g, shaper: 'crunch', filterHz: 1200 });
      }

      // 5) Escalation Rank ★2 / ★3 sull'impatto
      if (rank >= 2) {
        tone(audio, {
          type: 'sine',
          startHz: (rank === 3 ? 168 : 138) * p,
          endHz: rank === 3 ? 24 : 32,
          startOffset: 0.008,
          duration: rank === 3 ? 0.36 : 0.24,
          attack: 0.004,
          peak: (rank === 3 ? 0.5 : 0.34) * g,
          shaper: rank === 3 ? 'drop' : 'crunch',
          filterHz: 520,
        });
      }
      if (rank === 3) {
        triggerDuck(-8, 300);
        tone(audio, {
          type: 'sawtooth',
          startHz: 680 * p,
          endHz: 1120 * p,
          startOffset: 0.012,
          duration: 0.2,
          peak: 0.14 * g,
          shaper: 'crunch',
          filterHz: 2400,
        });
        noise(audio, {
          startOffset: 0.01,
          duration: 0.16,
          peak: 0.26 * g,
          filterType: 'bandpass',
          startHz: 4200,
          endHz: 950,
          q: 1.9,
          shaper: 'crunch',
        });
      }
    },

    playCardStrike(rank: CombatCardRank = 1, variant?: CombatAttackVariant) {
      this.playAttack(variant, rank);
    },

    playCardRankMerge(newRank: 2 | 3 = 2) {
      const audio = ensureReady(true);
      if (!audio) return;
      const p = jitterPitch(0.02);
      const g = jitterGain(0.06);
      const isGold = newRank >= 3;
      // Risonanza metallica di fusione carta + sub-lock tattile
      tone(audio, {
        type: 'sine',
        startHz: (isGold ? 118 : 96) * p,
        endHz: isGold ? 42 : 48,
        duration: isGold ? 0.28 : 0.2,
        attack: 0.004,
        peak: (isGold ? 0.36 : 0.26) * g,
        shaper: isGold ? 'crunch' : 'warm',
        filterHz: 520,
      });
      const notes = isGold ? [587.33, 880, 1174.66, 1760] : [440, 659.25, 987.77];
      notes.forEach((hz, idx) => {
        tone(audio, {
          type: idx % 2 === 0 ? 'triangle' : 'sine',
          startHz: hz * p,
          endHz: hz * (isGold ? 1.015 : 1.005) * p,
          startOffset: idx * 0.036,
          duration: isGold ? 0.32 : 0.24,
          peak: (isGold ? 0.18 : 0.15) * g,
          filterHz: 3600,
        });
      });
      noise(audio, {
        startOffset: 0.02,
        duration: 0.13,
        peak: (isGold ? 0.2 : 0.14) * g,
        filterType: 'highpass',
        startHz: 4200 * p,
        endHz: 1900,
      });
    },

    playComboChainStep(step = 1) {
      const audio = ensureReady();
      if (!audio) return;
      const clamped = Math.max(1, Math.min(4, Math.round(step)));
      const p = jitterPitch(0.025);
      const g = jitterGain(0.06);
      // Scala armonica ascendente (D4 -> F#4 -> A4 -> D5) + punch Fire Force progressivo
      const harmonicHz = [293.66, 369.99, 440.0, 587.33][clamped - 1];
      const subStart = 128 + clamped * 16;
      const subEnd = Math.max(26, 44 - clamped * 4);
      tone(audio, {
        type: 'sine',
        startHz: subStart * p,
        endHz: subEnd,
        duration: 0.16 + clamped * 0.035,
        attack: 0.003,
        peak: (0.34 + clamped * 0.05) * g,
        shaper: clamped >= 3 ? 'drop' : 'crunch',
        filterHz: 560,
      });
      tone(audio, {
        type: 'triangle',
        startHz: harmonicHz * p,
        endHz: harmonicHz * 1.5 * p,
        startOffset: 0.008,
        duration: 0.18,
        peak: (0.16 + clamped * 0.02) * g,
        filterHz: 2800,
      });
      tone(audio, {
        type: 'sine',
        startHz: harmonicHz * 2.0 * p,
        startOffset: 0.022,
        duration: 0.2,
        peak: (0.11 + clamped * 0.018) * g,
      });
      noise(audio, {
        duration: 0.09,
        peak: (0.18 + clamped * 0.03) * g,
        filterType: 'bandpass',
        startHz: (2200 + clamped * 550) * p,
        endHz: 520,
        q: 1.8,
      });
      if (clamped >= 3) {
        triggerDuck(-6, 220);
      }
    },

    playStanceLock(isCounter = false) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.03);
      const g = jitterGain(0.07);
      // Ancoraggio a terra: sub-thump profondo + scatto geometrico d'acciaio
      tone(audio, {
        type: 'sine',
        startHz: 98 * p,
        endHz: 30,
        duration: 0.26,
        attack: 0.004,
        peak: 0.46 * g,
        shaper: 'crunch',
        filterHz: 420,
      });
      tone(audio, {
        type: 'triangle',
        startHz: 340 * p,
        endHz: 260 * p,
        startOffset: 0.01,
        duration: 0.18,
        peak: 0.22 * g,
        shaper: 'warm',
        filterHz: 1600,
      });
      tone(audio, {
        type: 'sine',
        startHz: 784 * p,
        endHz: 740 * p,
        startOffset: 0.02,
        duration: 0.24,
        peak: 0.14 * g,
      });
      noise(audio, {
        duration: 0.1,
        peak: 0.2 * g,
        filterType: 'bandpass',
        startHz: 2600 * p,
        endHz: 900,
        q: 2.2,
      });
      if (isCounter) {
        tone(audio, {
          type: 'triangle',
          startHz: 1318.5 * p,
          endHz: 1975.5 * p,
          startOffset: 0.024,
          duration: 0.24,
          peak: 0.16 * g,
        });
      }
    },

    playPostureBreak() {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.03);
      const g = jitterGain(0.06);
      // ROTTO! Frantumazione cristallo + bass drop Fire Force pesantissimo
      triggerDuck(-10, 420);
      noise(audio, {
        duration: 0.016,
        attack: 0.013,
        peak: 0.22 * g,
        filterType: 'bandpass',
        startHz: 760 * p,
        endHz: 3600 * p,
        q: 1.7,
      });
      const hitAt = 0.016;
      tone(audio, {
        type: 'sine',
        startHz: 184 * p,
        endHz: 23,
        startOffset: hitAt,
        duration: 0.48,
        attack: 0.004,
        peak: 0.6 * g,
        shaper: 'drop',
        filterHz: 480,
      });
      tone(audio, {
        type: 'sawtooth',
        startHz: 240 * p,
        endHz: 38,
        startOffset: hitAt,
        duration: 0.34,
        attack: 0.004,
        peak: 0.32 * g,
        shaper: 'crunch',
        filterHz: 920,
      });
      // Cascata di schegge di vetro/armatura ad alta frequenza
      [2640, 3320, 2180, 3960, 1780].forEach((hz, idx) => {
        tone(audio, {
          type: 'triangle',
          startHz: hz * p,
          endHz: hz * 0.82 * p,
          startOffset: hitAt + idx * 0.022,
          duration: 0.17,
          peak: 0.13 * g,
        });
      });
      noise(audio, {
        startOffset: hitAt,
        duration: 0.28,
        peak: 0.36 * g,
        filterType: 'highpass',
        startHz: 4600,
        endHz: 1350,
        shaper: 'crunch',
      });
      noise(audio, {
        startOffset: hitAt,
        duration: 0.34,
        peak: 0.32 * g,
        filterType: 'lowpass',
        startHz: 2400,
        endHz: 140,
        shaper: 'crunch',
      });
    },

    playTagAssist(bonded = false) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.035);
      const g = jitterGain(0.07);
      // ATTACCO LEGATO! Flash-in supersonico + taglio incrociato + impatto sub
      if (bonded) {
        triggerDuck(-8, 300);
      }
      noise(audio, {
        duration: 0.14,
        attack: 0.015,
        peak: (bonded ? 0.32 : 0.26) * g,
        filterType: 'bandpass',
        startHz: 420 * p,
        endHz: 4200 * p,
        q: 1.9,
      });
      tone(audio, {
        type: 'triangle',
        startHz: 980 * p,
        endHz: 1860 * p,
        startOffset: 0.045,
        duration: 0.14,
        peak: 0.16 * g,
      });
      tone(audio, {
        type: 'sine',
        startHz: (bonded ? 172 : 148) * p,
        endHz: bonded ? 26 : 34,
        startOffset: 0.065,
        duration: bonded ? 0.36 : 0.24,
        attack: 0.004,
        peak: (bonded ? 0.52 : 0.4) * g,
        shaper: bonded ? 'drop' : 'crunch',
        filterHz: 540,
      });
      noise(audio, {
        startOffset: 0.065,
        duration: 0.16,
        peak: 0.28 * g,
        filterType: 'bandpass',
        startHz: 3800 * p,
        endHz: 780,
        q: 2.0,
      });
      if (bonded) {
        [523.25, 783.99, 1046.5].forEach((hz, idx) => {
          tone(audio, {
            type: 'triangle',
            startHz: hz * p,
            startOffset: 0.075 + idx * 0.025,
            duration: 0.26,
            peak: 0.13 * g,
          });
        });
      }
    },

    playBlock(isCounter = false) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.035);
      const g = jitterGain(0.07);
      // Sub-thud dello scudo + risonanza metallica pesante
      tone(audio, { type: 'sine', startHz: 110 * p, endHz: 48, duration: 0.19, peak: 0.38 * g, shaper: 'warm' });
      tone(audio, { type: 'triangle', startHz: 430 * p, endHz: 375 * p, duration: 0.22, peak: 0.2 * g, filterHz: 1800 });
      tone(audio, { type: 'sine', startHz: 870 * p, endHz: 810 * p, startOffset: 0.008, duration: 0.24, peak: 0.16 * g });
      noise(audio, { duration: 0.11, peak: 0.22 * g, filterType: 'bandpass', startHz: 2900 * p, endHz: 1150, q: 2.4 });
      if (isCounter) {
        tone(audio, { type: 'triangle', startHz: 1620 * p, endHz: 2240 * p, startOffset: 0.018, duration: 0.26, peak: 0.18 * g });
        tone(audio, { type: 'sine', startHz: 2480 * p, startOffset: 0.025, duration: 0.22, peak: 0.12 * g });
      }
    },

    playSpecial(vfx = 'burst', phase: 'cutin' | 'impact' = 'impact') {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.035);
      const g = jitterGain(0.07);

      if (phase === 'cutin') {
        // Riser di accensione con risucchio d'aria + pressione sub + scintilla
        triggerDuck(-8, 450);
        noise(audio, {
          duration: 0.34,
          attack: 0.28,
          peak: 0.28 * g,
          filterType: 'bandpass',
          startHz: 260,
          endHz: 3400,
          q: 1.6,
        });
        tone(audio, {
          type: 'sine',
          startHz: 48,
          endHz: 96,
          duration: 0.32,
          attack: 0.24,
          peak: 0.38 * g,
          shaper: 'crunch',
          filterHz: 520,
        });
        tone(audio, {
          type: 'triangle',
          startHz: 1320 * p,
          endHz: 2480 * p,
          startOffset: 0.28,
          duration: 0.13,
          peak: 0.16 * g,
        });
        noise(audio, {
          startOffset: 0.28,
          duration: 0.08,
          peak: 0.18 * g,
          filterType: 'highpass',
          startHz: 3600,
          endHz: 1800,
        });
        return;
      }

      triggerDuck(-7, 280);
      const kind = (vfx || 'burst').toLowerCase();

      if (kind === 'fire') {
        tone(audio, { type: 'sine', startHz: 155 * p, endHz: 28, duration: 0.42, peak: 0.52 * g, shaper: 'drop', filterHz: 480 });
        tone(audio, { type: 'sawtooth', startHz: 230 * p, endHz: 52, duration: 0.3, peak: 0.26 * g, shaper: 'crunch', filterHz: 820 });
        noise(audio, { duration: 0.38, peak: 0.36 * g, filterType: 'lowpass', startHz: 1900, endHz: 180, shaper: 'crunch' });
        noise(audio, { startOffset: 0.05, duration: 0.18, peak: 0.18 * g, filterType: 'highpass', startHz: 3600, endHz: 1500 });
        return;
      }

      if (kind === 'lightning') {
        noise(audio, { duration: 0.14, peak: 0.34 * g, filterType: 'bandpass', startHz: 4600, endHz: 900, q: 2.0, shaper: 'crunch' });
        tone(audio, { type: 'sawtooth', startHz: 920 * p, endHz: 240, duration: 0.15, peak: 0.2 * g, shaper: 'crunch', filterHz: 2800 });
        tone(audio, { type: 'triangle', startHz: 1420 * p, endHz: 480, startOffset: 0.015, duration: 0.13, peak: 0.14 * g });
        tone(audio, { type: 'sine', startHz: 145 * p, endHz: 26, startOffset: 0.025, duration: 0.44, peak: 0.5 * g, shaper: 'drop', filterHz: 460 });
        return;
      }

      if (kind === 'slash') {
        noise(audio, { duration: 0.18, peak: 0.32 * g, filterType: 'bandpass', startHz: 5200 * p, endHz: 720, q: 2.3 });
        tone(audio, { type: 'triangle', startHz: 1568 * p, endHz: 1480 * p, duration: 0.28, peak: 0.17 * g });
        tone(audio, { type: 'sine', startHz: 2349 * p, endHz: 2217 * p, startOffset: 0.012, duration: 0.24, peak: 0.11 * g });
        tone(audio, { type: 'sine', startHz: 165 * p, endHz: 32, duration: 0.34, peak: 0.48 * g, shaper: 'crunch', filterHz: 540 });
        return;
      }

      if (kind === 'shatter') {
        [2200, 2850, 3420, 1940].forEach((hz, idx) => {
          tone(audio, { type: 'triangle', startHz: hz * p, endHz: hz * 0.86 * p, startOffset: idx * 0.024, duration: 0.16, peak: 0.12 * g });
        });
        noise(audio, { duration: 0.22, peak: 0.26 * g, filterType: 'highpass', startHz: 5200, endHz: 1700 });
        tone(audio, { type: 'sine', startHz: 132 * p, endHz: 28, duration: 0.38, peak: 0.48 * g, shaper: 'drop', filterHz: 460 });
        return;
      }

      if (kind === 'shield') {
        tone(audio, { type: 'sine', startHz: 125 * p, endHz: 42, duration: 0.44, peak: 0.44 * g, shaper: 'warm' });
        tone(audio, { type: 'triangle', startHz: 293.66 * p, duration: 0.38, peak: 0.2 * g, filterHz: 1500 });
        tone(audio, { type: 'sine', startHz: 440 * p, startOffset: 0.015, duration: 0.34, peak: 0.16 * g });
        tone(audio, { type: 'sine', startHz: 659.25 * p, startOffset: 0.03, duration: 0.3, peak: 0.12 * g });
        noise(audio, { duration: 0.18, peak: 0.18 * g, filterType: 'lowpass', startHz: 1100, endHz: 220 });
        return;
      }

      if (kind === 'drain') {
        tone(audio, { type: 'sawtooth', startHz: 195 * p, endHz: 74, duration: 0.36, peak: 0.2 * g, shaper: 'crunch', filterHz: 650 });
        tone(audio, { type: 'sine', startHz: 98 * p, endHz: 44, duration: 0.4, peak: 0.4 * g, shaper: 'crunch', filterHz: 420 });
        noise(audio, { duration: 0.3, peak: 0.22 * g, filterType: 'bandpass', startHz: 920, endHz: 260, q: 2.0 });
        return;
      }

      if (kind === 'flurry') {
        [0, 0.055, 0.11].forEach((offset, idx) => {
          const fp = p * (1 + idx * 0.04);
          tone(audio, { type: 'sine', startHz: 185 * fp, endHz: 44, startOffset: offset, duration: 0.11, peak: 0.36 * g, shaper: 'crunch', filterHz: 780 });
          noise(audio, { startOffset: offset, duration: 0.075, peak: 0.24 * g, filterType: 'lowpass', startHz: 2200 * fp, endHz: 280 });
        });
        return;
      }

      // 'burst' o default: onda d'urto bass-heavy Fire Force
      tone(audio, { type: 'sine', startHz: 165 * p, endHz: 28, duration: 0.4, peak: 0.52 * g, shaper: 'drop', filterHz: 500 });
      tone(audio, { type: 'triangle', startHz: 260 * p, endHz: 54, duration: 0.24, peak: 0.3 * g, shaper: 'crunch', filterHz: 950 });
      tone(audio, { type: 'sawtooth', startHz: 520 * p, endHz: 780 * p, startOffset: 0.015, duration: 0.2, peak: 0.13 * g, filterHz: 1800 });
      noise(audio, { duration: 0.3, peak: 0.34 * g, filterType: 'lowpass', startHz: 2400, endHz: 180, shaper: 'crunch' });
    },

    playUltimate(vfx = 'burst', phase: 'cutin' | 'impact' = 'impact') {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.03);
      const g = jitterGain(0.06);

      if (phase === 'cutin') {
        // Riser epico a 2 stadi stile turbina anime + shimmer armonico + crack di accensione
        triggerDuck(-12, 700);
        tone(audio, {
          type: 'sine',
          startHz: 38,
          endHz: 74,
          duration: 0.38,
          attack: 0.3,
          peak: 0.42 * g,
          shaper: 'crunch',
          filterHz: 440,
        });
        noise(audio, {
          duration: 0.36,
          attack: 0.28,
          peak: 0.24 * g,
          filterType: 'bandpass',
          startHz: 180,
          endHz: 1400,
          q: 1.8,
        });
        tone(audio, {
          type: 'sine',
          startHz: 72,
          endHz: 120,
          startOffset: 0.3,
          duration: 0.38,
          attack: 0.28,
          peak: 0.48 * g,
          shaper: 'drop',
          filterHz: 580,
        });
        tone(audio, {
          type: 'triangle',
          startHz: 440 * p,
          endHz: 880 * p,
          startOffset: 0.3,
          duration: 0.34,
          attack: 0.24,
          peak: 0.15 * g,
        });
        tone(audio, {
          type: 'sine',
          startHz: 659.25 * p,
          endHz: 1318.5 * p,
          startOffset: 0.34,
          duration: 0.3,
          attack: 0.2,
          peak: 0.12 * g,
        });
        tone(audio, {
          type: 'triangle',
          startHz: 1760 * p,
          endHz: 2640 * p,
          startOffset: 0.62,
          duration: 0.14,
          peak: 0.17 * g,
        });
        noise(audio, {
          startOffset: 0.62,
          duration: 0.09,
          peak: 0.24 * g,
          filterType: 'highpass',
          startHz: 3800,
          endHz: 1600,
        });
        return;
      }

      // IMPATTO ULTIMATE: Catastrophic Fire Force Bass Drop!
      triggerDuck(-13, 520);
      // 1) Micro-vuoto 25ms
      noise(audio, {
        duration: 0.025,
        attack: 0.02,
        peak: 0.24 * g,
        filterType: 'bandpass',
        startHz: 600,
        endHz: 3800,
        q: 1.8,
      });
      const hitAt = 0.025;
      // 2) Onda d'urto sub-bass titanica satura (190 -> 22 Hz, 0.62s)
      tone(audio, {
        type: 'sine',
        startHz: 190 * p,
        endHz: 22,
        startOffset: hitAt,
        duration: 0.62,
        attack: 0.004,
        peak: 0.62 * g,
        shaper: 'drop',
        filterHz: 480,
      });
      // 3) Nucleo sismico
      tone(audio, {
        type: 'triangle',
        startHz: 108 * p,
        endHz: 24,
        startOffset: hitAt,
        duration: 0.58,
        attack: 0.004,
        peak: 0.4 * g,
        shaper: 'drop',
        filterHz: 640,
      });
      // 4) Ruggito metallico stratificato
      tone(audio, {
        type: 'sawtooth',
        startHz: 340 * p,
        endHz: 110,
        startOffset: hitAt + 0.006,
        duration: 0.34,
        peak: 0.22 * g,
        shaper: 'crunch',
        filterHz: 1400,
      });
      tone(audio, {
        type: 'sawtooth',
        startHz: 740 * p,
        endHz: 1180 * p,
        startOffset: hitAt + 0.012,
        duration: 0.3,
        peak: 0.16 * g,
        shaper: 'crunch',
        filterHz: 2600,
      });
      // 5) Esplosione + coda di detriti crepitanti
      noise(audio, {
        startOffset: hitAt,
        duration: 0.55,
        peak: 0.42 * g,
        filterType: 'lowpass',
        startHz: 3200,
        endHz: 120,
        shaper: 'crunch',
      });
      noise(audio, {
        startOffset: hitAt + 0.14,
        duration: 0.42,
        peak: 0.18 * g,
        filterType: 'highpass',
        startHz: 2800,
        endHz: 950,
      });

      const kind = (vfx || 'burst').toLowerCase();
      if (kind === 'slash') {
        tone(audio, { type: 'triangle', startHz: 1760 * p, endHz: 1480 * p, startOffset: hitAt + 0.01, duration: 0.34, peak: 0.15 * g });
      } else if (kind === 'lightning') {
        noise(audio, { startOffset: hitAt, duration: 0.18, peak: 0.3 * g, filterType: 'bandpass', startHz: 4800, endHz: 1100, q: 2.2, shaper: 'crunch' });
      } else if (kind === 'shatter') {
        tone(audio, { type: 'triangle', startHz: 2640 * p, endHz: 2100 * p, startOffset: hitAt + 0.02, duration: 0.24, peak: 0.13 * g });
      }
    },

    playKo() {
      const audio = ensureReady();
      if (!audio) return;
      triggerDuck(-14, 700);
      // Sub-drop drammatico in slow-motion + boato sismico riverberante
      tone(audio, {
        type: 'sine',
        startHz: 145,
        endHz: 22,
        duration: 0.72,
        attack: 0.006,
        peak: 0.56,
        shaper: 'drop',
        filterHz: 420,
      });
      tone(audio, {
        type: 'triangle',
        startHz: 88,
        endHz: 24,
        startOffset: 0.03,
        duration: 0.68,
        peak: 0.34,
        shaper: 'crunch',
        filterHz: 500,
      });
      tone(audio, {
        type: 'sawtooth',
        startHz: 311.13,
        endHz: 155.56,
        startOffset: 0.02,
        duration: 0.55,
        peak: 0.15,
        filterHz: 750,
      });
      noise(audio, {
        duration: 0.65,
        peak: 0.34,
        filterType: 'lowpass',
        startHz: 1100,
        endHz: 95,
        shaper: 'warm',
      });
    },

    playPassive(kind: PassiveFeedbackKind) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.03);
      if (kind === 'ward' || kind === 'founder') {
        tone(audio, { type: 'sine', startHz: 261.6 * p, duration: 0.38, peak: 0.24 });
        tone(audio, { type: 'triangle', startHz: 392 * p, startOffset: 0.02, duration: 0.32, peak: 0.18 });
        tone(audio, { type: 'sine', startHz: 523.25 * p, startOffset: 0.045, duration: 0.3, peak: 0.14 });
        if (kind === 'founder') {
          tone(audio, { type: 'sine', startHz: 110, endHz: 48, duration: 0.36, peak: 0.36, saturate: true });
        }
        return;
      }
      if (kind === 'siphon' || kind === 'breeze' || kind === 'reunion') {
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((hz, i) => {
          tone(audio, { type: 'sine', startHz: hz * p, startOffset: i * 0.042, duration: 0.24, peak: 0.14 });
        });
        return;
      }
      if (kind === 'counter') {
        tone(audio, { type: 'triangle', startHz: 1046 * p, endHz: 1568 * p, duration: 0.13, peak: 0.2 });
        noise(audio, { duration: 0.08, peak: 0.18, filterType: 'highpass', startHz: 2400, endHz: 1200 });
        return;
      }
      if (kind === 'bleed' || kind === 'confusion') {
        tone(audio, { type: 'sawtooth', startHz: 340 * p, endHz: 185 * p, duration: 0.24, peak: 0.14, filterHz: 950 });
        tone(audio, { type: 'triangle', startHz: 220 * p, endHz: 145 * p, startOffset: 0.05, duration: 0.22, peak: 0.16 });
        return;
      }
      if (kind === 'growth' || kind === 'tasks') {
        [329.63, 440, 587.33].forEach((hz, i) => {
          tone(audio, { type: 'triangle', startHz: hz * p, startOffset: i * 0.05, duration: 0.24, peak: 0.16 });
        });
        return;
      }
      [493.88, 659.25, 987.77].forEach((hz, i) => {
        tone(audio, { type: 'sawtooth', startHz: hz * p, startOffset: i * 0.036, duration: 0.18, peak: 0.12, filterHz: 2200 });
      });
    },

    playHeal() {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.025);
      [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
        tone(audio, { type: 'sine', startHz: hz * p, startOffset: i * 0.045, duration: 0.26, peak: 0.14 });
      });
    },

    playSwitch() {
      const audio = ensureReady();
      if (!audio) return;
      noise(audio, { duration: 0.2, peak: 0.22, filterType: 'bandpass', startHz: 340, endHz: 1450, q: 1.8 });
      tone(audio, { type: 'triangle', startHz: 392, endHz: 523.25, startOffset: 0.04, duration: 0.14, peak: 0.18 });
      tone(audio, { type: 'sine', startHz: 587.33, endHz: 783.99, startOffset: 0.11, duration: 0.2, peak: 0.2 });
    },

    playVsClash() {
      const audio = ensureReady();
      if (!audio) return;
      triggerDuck(-8, 320);
      tone(audio, { type: 'sine', startHz: 142, endHz: 28, duration: 0.56, peak: 0.54, shaper: 'drop', filterHz: 480 });
      noise(audio, { duration: 0.28, peak: 0.32, filterType: 'lowpass', startHz: 2000, endHz: 170, shaper: 'crunch' });
      tone(audio, { type: 'triangle', startHz: 587.33, endHz: 880, startOffset: 0.04, duration: 0.3, peak: 0.16 });
      tone(audio, { type: 'sine', startHz: 1174.66, startOffset: 0.06, duration: 0.28, peak: 0.11 });
    },

    playTurnReady() {
      const t = nowMs();
      if (t - lastTurnAt < 280) return;
      lastTurnAt = t;
      const audio = ensureReady();
      if (!audio) return;
      tone(audio, { type: 'sine', startHz: 587.33, duration: 0.13, peak: 0.11 });
      tone(audio, { type: 'sine', startHz: 880, startOffset: 0.065, duration: 0.2, peak: 0.13 });
    },

    playTimerTick(urgent = false) {
      const audio = ensureReady();
      if (!audio) return;
      tone(audio, {
        type: 'sine',
        startHz: urgent ? 920 : 680,
        endHz: urgent ? 660 : 520,
        duration: 0.055,
        peak: urgent ? 0.12 : 0.07,
      });
    },

    playUiHover() {
      const t = nowMs();
      if (t - lastHoverAt < 95) return;
      lastHoverAt = t;
      const audio = ensureReady();
      if (!audio) return;
      tone(audio, { type: 'sine', startHz: 560 * jitterPitch(0.03), endHz: 740, duration: 0.045, peak: 0.055 });
    },

    playUiConfirm() {
      const audio = ensureReady(true);
      if (!audio) return;
      [329.63, 493.88, 659.25].forEach((hz, i) => {
        tone(audio, { type: 'triangle', startHz: hz, startOffset: i * 0.032, duration: 0.2, peak: 0.14 });
      });
    },

    playVictory() {
      const audio = ensureReady();
      if (!audio) return;
      [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
        tone(audio, { type: 'triangle', startHz: hz, startOffset: i * 0.075, duration: 0.42, peak: 0.19 });
      });
    },

    playDefeat() {
      const audio = ensureReady();
      if (!audio) return;
      [293.66, 261.63, 220, 174.61].forEach((hz, i) => {
        tone(audio, { type: 'triangle', startHz: hz, startOffset: i * 0.095, duration: 0.36, peak: 0.17, filterHz: 900 });
      });
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      try {
        masterBus?.disconnect();
        limiter?.disconnect();
        if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
      } catch {
        // ignora
      }
      ctx = null;
      masterBus = null;
      limiter = null;
      noiseBuf = null;
      warmCurve = null;
      crunchCurve = null;
      dropCurve = null;
    },
  };
}
