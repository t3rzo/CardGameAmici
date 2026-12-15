import type { PassiveFeedbackKind } from '@/components/PassiveCombatFeedback';
import { hasBrowserUserActivation, sliderToBusGain } from './start-thud';

export interface CombatSfxOptions {
  createContext?: () => AudioContext | null;
  now?: () => number;
  hasUserActivation?: () => boolean;
  initialMuted?: boolean;
  initialVolume?: number;
}

export interface CombatSfxEngine {
  unlock(): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  playAttack(): void;
  playHit(isCrit?: boolean): void;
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

function createWarmShaperCurve(drive = 2.0, samples = 128): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = norm > 0 ? Math.tanh(x * drive) / norm : x;
  }
  return curve;
}

/**
 * Motore SFX procedurale polifonico (Web Audio API) per combattimento, passive e UI.
 * Segue audio-design: bus master con guadagno quadratico percettivo, limiter anti-clipping,
 * variazione di pitch/volume su colpi ripetuti e gestione rigorosa del gesto utente.
 */
export function createCombatSfx(options: CombatSfxOptions = {}): CombatSfxEngine {
  const customPipeline = Boolean(options.createContext);
  const createCtx = options.createContext ?? defaultCreateContext;
  const nowMs = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const hasActivation = options.hasUserActivation ?? hasBrowserUserActivation;

  let ctx: AudioContext | null = null;
  let masterBus: GainNode | null = null;
  let limiter: DynamicsCompressorNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let shaperCurve: Float32Array<ArrayBuffer> | null = null;
  let disposed = false;
  let muted = Boolean(options.initialMuted);
  let volume = Number.isFinite(options.initialVolume) ? Math.max(0, Math.min(1, options.initialVolume!)) : 0.72;
  let variationSeed = 0x51a7c3d1;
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
    const target = muted ? 0 : sliderToBusGain(volume) * 0.86;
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
        masterBus.gain.value = muted ? 0 : sliderToBusGain(volume) * 0.86;
        if (typeof ctx.createDynamicsCompressor === 'function') {
          limiter = ctx.createDynamicsCompressor();
          try {
            limiter.threshold.value = -8;
            limiter.knee.value = 12;
            limiter.ratio.value = 10;
            limiter.attack.value = 0.003;
            limiter.release.value = 0.12;
          } catch {
            // Parametri opzionali nei mock
          }
          masterBus.connect(limiter);
          limiter.connect(ctx.destination);
        } else {
          masterBus.connect(ctx.destination);
        }
        noiseBuf = createNoiseBuffer(ctx, 0.45, 0x9e3779b9);
        shaperCurve = createWarmShaperCurve(2.1);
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
      filterHz?: number;
    },
  ) => {
    if (!masterBus || typeof audio.createOscillator !== 'function') return;
    const t0 = audio.currentTime + (opts.startOffset ?? 0);
    const dur = Math.max(0.02, opts.duration);
    const atk = Math.min(dur * 0.4, opts.attack ?? 0.008);
    try {
      const osc = audio.createOscillator();
      const env = audio.createGain();
      osc.type = opts.type;
      osc.frequency.setValueAtTime(Math.max(20, opts.startHz), t0);
      if (opts.endHz && opts.endHz !== opts.startHz) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endHz), t0 + dur);
      }
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.001, opts.peak), t0 + atk);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let chain: AudioNode = osc;
      if (opts.saturate && shaperCurve && typeof audio.createWaveShaper === 'function') {
        const shaper = audio.createWaveShaper();
        shaper.curve = shaperCurve;
        chain.connect(shaper);
        chain = shaper;
      }
      if (opts.filterHz && typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(opts.filterHz, t0);
        chain.connect(filter);
        chain = filter;
      }
      chain.connect(env);
      env.connect(masterBus);
      osc.onended = () => {
        try {
          osc.disconnect();
          env.disconnect();
        } catch {
          // ignora
        }
      };
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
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
      filterType?: BiquadFilterType;
      startHz: number;
      endHz: number;
      q?: number;
    },
  ) => {
    if (!masterBus || !noiseBuf || typeof audio.createBufferSource !== 'function') return;
    const t0 = audio.currentTime + (opts.startOffset ?? 0);
    const dur = Math.max(0.02, Math.min(0.42, opts.duration));
    try {
      const src = audio.createBufferSource();
      src.buffer = noiseBuf;
      const env = audio.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.001, opts.peak), t0 + Math.min(0.012, dur * 0.25));
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      if (typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = opts.filterType ?? 'bandpass';
        if (opts.q !== undefined) filter.Q.value = opts.q;
        filter.frequency.setValueAtTime(Math.max(60, opts.startHz), t0);
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.endHz), t0 + dur);
        src.connect(filter);
        filter.connect(env);
      } else {
        src.connect(env);
      }
      env.connect(masterBus);
      src.onended = () => {
        try {
          src.disconnect();
          env.disconnect();
        } catch {
          // ignora
        }
      };
      src.start(t0);
      src.stop(t0 + dur + 0.02);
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

    playAttack() {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.05);
      const g = jitterGain(0.08);
      // Fendente d'aria + snap centrale
      noise(audio, { duration: 0.14, peak: 0.24 * g, filterType: 'bandpass', startHz: 1900 * p, endHz: 340 * p, q: 1.4 });
      tone(audio, { type: 'triangle', startHz: 240 * p, endHz: 82 * p, duration: 0.12, peak: 0.22 * g, saturate: true });
    },

    playHit(isCrit = false) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.045);
      const g = jitterGain(0.08);
      if (isCrit) {
        // Colpo critico: sub-slam profondo + crack + scintilla metallica armonica
        tone(audio, { type: 'sine', startHz: 175 * p, endHz: 34, duration: 0.32, peak: 0.52 * g, saturate: true });
        tone(audio, { type: 'triangle', startHz: 320 * p, endHz: 78, duration: 0.18, peak: 0.34 * g, saturate: true });
        noise(audio, { duration: 0.19, peak: 0.36 * g, filterType: 'lowpass', startHz: 2600, endHz: 220 });
        tone(audio, { type: 'sine', startHz: 880 * p, endHz: 1320 * p, startOffset: 0.015, duration: 0.22, peak: 0.16 * g });
        tone(audio, { type: 'triangle', startHz: 1320 * p, endHz: 1760 * p, startOffset: 0.03, duration: 0.18, peak: 0.12 * g });
      } else {
        // Impatto standard: thud corposo + crack corto
        tone(audio, { type: 'triangle', startHz: 150 * p, endHz: 46, duration: 0.18, peak: 0.38 * g, saturate: true });
        noise(audio, { duration: 0.11, peak: 0.24 * g, filterType: 'lowpass', startHz: 1500 * p, endHz: 240 });
      }
    },

    playPassive(kind: PassiveFeedbackKind) {
      const audio = ensureReady();
      if (!audio) return;
      const p = jitterPitch(0.03);
      if (kind === 'ward' || kind === 'founder') {
        // Campana/scudo risonante
        tone(audio, { type: 'sine', startHz: 261.6 * p, duration: 0.38, peak: 0.24 });
        tone(audio, { type: 'triangle', startHz: 392 * p, startOffset: 0.02, duration: 0.32, peak: 0.18 });
        tone(audio, { type: 'sine', startHz: 523.25 * p, startOffset: 0.045, duration: 0.3, peak: 0.14 });
        if (kind === 'founder') {
          tone(audio, { type: 'sine', startHz: 110, endHz: 48, duration: 0.36, peak: 0.36, saturate: true });
        }
        return;
      }
      if (kind === 'siphon' || kind === 'breeze' || kind === 'reunion') {
        // Accordo curativo brillante
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((hz, i) => {
          tone(audio, { type: 'sine', startHz: hz * p, startOffset: i * 0.042, duration: 0.24, peak: 0.14 });
        });
        return;
      }
      if (kind === 'counter') {
        // Parata metallica secca
        tone(audio, { type: 'triangle', startHz: 1046 * p, endHz: 1568 * p, duration: 0.13, peak: 0.2 });
        noise(audio, { duration: 0.08, peak: 0.18, filterType: 'highpass', startHz: 2400, endHz: 1200 });
        return;
      }
      if (kind === 'bleed' || kind === 'confusion') {
        // Sting oscuro di malus
        tone(audio, { type: 'sawtooth', startHz: 340 * p, endHz: 185 * p, duration: 0.24, peak: 0.14, filterHz: 950 });
        tone(audio, { type: 'triangle', startHz: 220 * p, endHz: 145 * p, startOffset: 0.05, duration: 0.22, peak: 0.16 });
        return;
      }
      if (kind === 'growth' || kind === 'tasks') {
        // Potenziamento crescente
        [329.63, 440, 587.33].forEach((hz, i) => {
          tone(audio, { type: 'triangle', startHz: hz * p, startOffset: i * 0.05, duration: 0.24, peak: 0.16 });
        });
        return;
      }
      // surge / popolano: scarica elettrica energica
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
      // Whoosh tag-in + conferma di ingresso Amico
      noise(audio, { duration: 0.2, peak: 0.22, filterType: 'bandpass', startHz: 340, endHz: 1450, q: 1.8 });
      tone(audio, { type: 'triangle', startHz: 392, endHz: 523.25, startOffset: 0.04, duration: 0.14, peak: 0.18 });
      tone(audio, { type: 'sine', startHz: 587.33, endHz: 783.99, startOffset: 0.11, duration: 0.2, peak: 0.2 });
    },

    playVsClash() {
      const audio = ensureReady();
      if (!audio) return;
      // Impatto VS 3v3: sub-boom + scintilla acciaio
      tone(audio, { type: 'sine', startHz: 132, endHz: 32, duration: 0.55, peak: 0.5, saturate: true });
      noise(audio, { duration: 0.28, peak: 0.3, filterType: 'lowpass', startHz: 1900, endHz: 180 });
      tone(audio, { type: 'triangle', startHz: 587.33, endHz: 880, startOffset: 0.04, duration: 0.3, peak: 0.15 });
      tone(audio, { type: 'sine', startHz: 1174.66, startOffset: 0.06, duration: 0.28, peak: 0.1 });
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
    },
  };
}
