/**
 * Motore audio procedurale (Web Audio API) per il pannello iniziale AMICI.
 * Sintetizza l'impatto THUD del titolo (sub-bass 120Hz->30Hz, punch transiente,
 * rumore d'impatto filtrato e coda ambientale) più i micro-SFX di hover e conferma PLAY.
 * Nessuna dipendenza esterna: sicuro in SSR, headless e in assenza di AudioContext.
 */

export type StartAudioStatus = 'ready' | 'suspended' | 'blocked' | 'muted' | 'unavailable';

export const START_AUDIO_PREF_KEY = 'amiciStartAudioMuted';

export const START_THUD_CONFIG = {
  subStartHz: 120,
  subEndHz: 30,
  subTailHz: 24,
  subDropSec: 0.34,
  subDurationSec: 0.86,
  punchStartHz: 220,
  punchEndHz: 48,
  punchDurationSec: 0.15,
  noiseDurationSec: 0.34,
  noiseStartCutoffHz: 960,
  noiseEndCutoffHz: 130,
  roomTap1Sec: 0.068,
  roomTap2Sec: 0.145,
  roomDecaySec: 0.94,
  hoverStartHz: 540,
  hoverEndHz: 710,
  hoverDurationSec: 0.055,
  hoverCooldownMs: 95,
  confirmNotesHz: [293.66, 440, 587.33] as readonly number[],
  confirmDurationSec: 0.44,
  defaultVolume: 0.85,
  impactDelayMs: 260,
} as const;

export interface StartAudioState {
  muted: boolean;
  volume: number;
  status: StartAudioStatus;
  unlocked: boolean;
}

export interface StartThudStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StartThudPlayOptions {
  intensity?: number;
  delaySec?: number;
  fromGesture?: boolean;
}

export interface StartThudOptions {
  createContext?: () => AudioContext | null;
  storage?: StartThudStorage | null;
  now?: () => number;
  initialMuted?: boolean;
  volume?: number;
  /** Override testabile per `navigator.userActivation.hasBeenActive`. */
  hasUserActivation?: () => boolean;
  onStatusChange?: (state: StartAudioState) => void;
}

export interface StartThudEngine {
  getState(): StartAudioState;
  unlock(): Promise<boolean>;
  playThud(options?: StartThudPlayOptions): Promise<boolean>;
  playHover(): boolean;
  playConfirm(): Promise<boolean>;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  dispose(): void;
}

/** Rileva se il documento ha già ricevuto un gesto utente (evita warning Chrome su AudioContext). */
export function hasBrowserUserActivation(
  nav: { userActivation?: { hasBeenActive?: boolean } } | null | undefined =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } })
      : null,
): boolean {
  if (!nav || !nav.userActivation) return true;
  return Boolean(nav.userActivation.hasBeenActive);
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

function defaultStorage(): StartThudStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function readStoredMuted(storage: StartThudStorage | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(START_AUDIO_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = Math.max(8000, Math.round(ctx.sampleRate || 44100));
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);
  // Generatore deterministico leggero (xorshift32) per un impatto coerente senza allocazioni pesanti.
  let seed = 0x51a7c3d9;
  for (let i = 0; i < length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const white = ((seed >>> 0) / 0xffffffff) * 2 - 1;
    const t = i / length;
    channel[i] = white * Math.pow(1 - t, 1.85);
  }
  return buffer;
}

export function createStartThudEngine(options: StartThudOptions = {}): StartThudEngine {
  const createContext = options.createContext ?? defaultCreateContext;
  const storage = options.storage !== undefined ? options.storage : defaultStorage();
  const now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const checkActivation = options.hasUserActivation ?? (() => hasBrowserUserActivation());
  const onStatusChange = options.onStatusChange;

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let busOutput: AudioNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;

  let disposed = false;
  let muted = options.initialMuted ?? readStoredMuted(storage);
  let volume = clamp(options.volume ?? START_THUD_CONFIG.defaultVolume, 0, 1);
  let status: StartAudioStatus = muted ? 'muted' : 'suspended';
  let unlocked = false;
  let lastHoverAt = -Infinity;
  let thudCount = 0;

  const snapshot = (): StartAudioState => ({
    muted,
    volume,
    status,
    unlocked,
  });

  const emitStatus = (next: StartAudioStatus) => {
    if (status === next) return;
    status = next;
    onStatusChange?.(snapshot());
  };

  const syncMasterGain = () => {
    if (!masterGain || !ctx) return;
    const target = muted ? 0 : volume;
    try {
      masterGain.gain.setValueAtTime(target, ctx.currentTime);
    } catch {
      masterGain.gain.value = target;
    }
  };

  const ensureContext = (): AudioContext | null => {
    if (disposed) return null;
    if (ctx && ctx.state !== 'closed') return ctx;
    try {
      ctx = createContext();
      if (!ctx || ctx.state === 'closed') {
        ctx = null;
        emitStatus('unavailable');
        return null;
      }
      masterGain = ctx.createGain();
      syncMasterGain();

      if (typeof ctx.createDynamicsCompressor === 'function') {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.knee.value = 12;
        limiter.ratio.value = 6;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.14;
        masterGain.connect(limiter);
        limiter.connect(ctx.destination);
        busOutput = limiter;
      } else {
        masterGain.connect(ctx.destination);
        busOutput = masterGain;
      }

      if (ctx.state === 'running') {
        unlocked = true;
        emitStatus(muted ? 'muted' : 'ready');
      } else {
        emitStatus(muted ? 'muted' : 'suspended');
      }
      return ctx;
    } catch {
      ctx = null;
      masterGain = null;
      busOutput = null;
      emitStatus('unavailable');
      return null;
    }
  };

  const tryResume = async (audio: AudioContext): Promise<boolean> => {
    if (disposed) return false;
    if (audio.state === 'running') {
      unlocked = true;
      emitStatus(muted ? 'muted' : 'ready');
      return true;
    }
    if (typeof audio.resume !== 'function') {
      emitStatus('blocked');
      return false;
    }
    try {
      await Promise.race([
        audio.resume(),
        new Promise<void>((resolve) => setTimeout(resolve, 60)),
      ]);
      if (disposed) return false;
      const running = (audio.state as AudioContextState) === 'running';
      if (running) {
        unlocked = true;
        emitStatus(muted ? 'muted' : 'ready');
      } else if (!muted) {
        emitStatus('blocked');
      }
      return running;
    } catch {
      if (!muted) emitStatus('blocked');
      return false;
    }
  };

  const synthesizeThud = (
    audio: AudioContext,
    destination: AudioNode,
    intensity: number,
    delaySec: number,
  ) => {
    const t0 = audio.currentTime + clamp(delaySec, 0, 1.5);
    const scale = clamp(intensity, 0.35, 1.2);
    const cfg = START_THUD_CONFIG;
    // Leggera variazione di intonazione (+/-2.5%) sui replay per evitare fatica uditiva.
    const jitterPattern = [1, 1.025, 0.975, 1.015, 0.985];
    const pitchMul = jitterPattern[thudCount % jitterPattern.length];
    thudCount += 1;

    const impactBus = audio.createGain();
    impactBus.gain.setValueAtTime(scale, t0);
    impactBus.connect(destination);

    // 1. Sub-bass gravity drop: 120Hz -> 30Hz -> 24Hz
    const subOsc = audio.createOscillator();
    const subGain = audio.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(cfg.subStartHz * pitchMul, t0);
    subOsc.frequency.exponentialRampToValueAtTime(cfg.subEndHz * pitchMul, t0 + cfg.subDropSec);
    subOsc.frequency.exponentialRampToValueAtTime(cfg.subTailHz * pitchMul, t0 + cfg.subDurationSec);

    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.linearRampToValueAtTime(0.92, t0 + 0.005);
    subGain.gain.exponentialRampToValueAtTime(0.32, t0 + 0.24);
    subGain.gain.exponentialRampToValueAtTime(0.0008, t0 + cfg.subDurationSec);

    subOsc.connect(subGain);
    subGain.connect(impactBus);
    subOsc.start(t0);
    subOsc.stop(t0 + cfg.subDurationSec + 0.02);
    subOsc.onended = () => {
      subOsc.disconnect();
      subGain.disconnect();
    };

    // 2. Punch transiente medio-basso (udibile anche su speaker mobile/laptop)
    const punchOsc = audio.createOscillator();
    const punchGain = audio.createGain();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(cfg.punchStartHz * pitchMul, t0);
    punchOsc.frequency.exponentialRampToValueAtTime(cfg.punchEndHz * pitchMul, t0 + 0.068);

    punchGain.gain.setValueAtTime(0.001, t0);
    punchGain.gain.linearRampToValueAtTime(0.56, t0 + 0.003);
    punchGain.gain.exponentialRampToValueAtTime(0.001, t0 + cfg.punchDurationSec);

    punchOsc.connect(punchGain);
    punchGain.connect(impactBus);
    punchOsc.start(t0);
    punchOsc.stop(t0 + cfg.punchDurationSec + 0.02);
    punchOsc.onended = () => {
      punchOsc.disconnect();
      punchGain.disconnect();
    };

    // 3. Burst di rumore filtrato (contatto a terra e polvere)
    if (!noiseBuffer) {
      noiseBuffer = createNoiseBuffer(audio, cfg.noiseDurationSec);
    }
    if (noiseBuffer && typeof audio.createBufferSource === 'function') {
      const noiseSrc = audio.createBufferSource();
      noiseSrc.buffer = noiseBuffer;
      const noiseGain = audio.createGain();
      noiseGain.gain.setValueAtTime(0.001, t0);
      noiseGain.gain.linearRampToValueAtTime(0.45, t0 + 0.004);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t0 + cfg.noiseDurationSec);

      if (typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.setValueAtTime(2.2, t0);
        filter.frequency.setValueAtTime(cfg.noiseStartCutoffHz, t0);
        filter.frequency.exponentialRampToValueAtTime(cfg.noiseEndCutoffHz, t0 + cfg.noiseDurationSec);
        noiseSrc.connect(filter);
        filter.connect(noiseGain);
      } else {
        noiseSrc.connect(noiseGain);
      }
      noiseGain.connect(impactBus);
      noiseSrc.start(t0);
      noiseSrc.stop(t0 + cfg.noiseDurationSec + 0.02);
      noiseSrc.onended = () => {
        noiseSrc.disconnect();
        noiseGain.disconnect();
      };
    }

    // 4. Coda ambientale discreta (due riflessioni smorzate da sala ampia)
    if (typeof audio.createDelay === 'function' && typeof audio.createBiquadFilter === 'function') {
      const taps: Array<[number, number, number]> = [
        [cfg.roomTap1Sec, 0.24, 340],
        [cfg.roomTap2Sec, 0.12, 220],
      ];
      for (const [tapDelaySec, gainLevel, cutoff] of taps) {
        const delay = audio.createDelay(0.5);
        delay.delayTime.setValueAtTime(tapDelaySec, t0);
        const damp = audio.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.setValueAtTime(cutoff, t0);
        const tapGain = audio.createGain();
        tapGain.gain.setValueAtTime(gainLevel, t0);
        tapGain.gain.exponentialRampToValueAtTime(0.001, t0 + cfg.roomDecaySec);

        impactBus.connect(delay);
        delay.connect(damp);
        damp.connect(tapGain);
        tapGain.connect(destination);
      }
    }
  };

  const synthesizeHover = (audio: AudioContext, destination: AudioNode) => {
    const t0 = audio.currentTime;
    const cfg = START_THUD_CONFIG;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(cfg.hoverStartHz, t0);
    osc.frequency.exponentialRampToValueAtTime(cfg.hoverEndHz, t0 + cfg.hoverDurationSec);

    gain.gain.setValueAtTime(0.0008, t0);
    gain.gain.linearRampToValueAtTime(0.08, t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, t0 + cfg.hoverDurationSec);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(t0);
    osc.stop(t0 + cfg.hoverDurationSec + 0.01);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  };

  const synthesizeConfirm = (audio: AudioContext, destination: AudioNode) => {
    const t0 = audio.currentTime;
    const cfg = START_THUD_CONFIG;

    const sub = audio.createOscillator();
    const subGain = audio.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, t0);
    sub.frequency.exponentialRampToValueAtTime(42, t0 + 0.18);
    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.linearRampToValueAtTime(0.38, t0 + 0.005);
    subGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.22);
    sub.connect(subGain);
    subGain.connect(destination);
    sub.start(t0);
    sub.stop(t0 + 0.24);
    sub.onended = () => {
      sub.disconnect();
      subGain.disconnect();
    };

    cfg.confirmNotesHz.forEach((freq, idx) => {
      const onset = t0 + idx * 0.028;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, onset);
      gain.gain.setValueAtTime(0.0008, onset);
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.16 : 0.12, onset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, onset + cfg.confirmDurationSec);
      osc.connect(gain);
      gain.connect(destination);
      osc.start(onset);
      osc.stop(onset + cfg.confirmDurationSec + 0.02);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    });
  };

  return {
    getState: snapshot,

    async unlock() {
      if (disposed) return false;
      const audio = ensureContext();
      if (!audio) return false;
      return tryResume(audio);
    },

    async playThud(opts = {}) {
      if (disposed || muted || volume <= 0) return false;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
      if (!opts.fromGesture && !unlocked && !checkActivation()) {
        emitStatus('blocked');
        return false;
      }
      const audio = ensureContext();
      if (!audio || !masterGain) return false;
      const running = await tryResume(audio);
      if (!running || disposed || muted) return false;
      try {
        synthesizeThud(audio, masterGain, opts.intensity ?? 1, opts.delaySec ?? 0);
        return true;
      } catch {
        return false;
      }
    },

    playHover() {
      if (disposed || muted || volume <= 0) return false;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
      const ts = now();
      if (ts - lastHoverAt < START_THUD_CONFIG.hoverCooldownMs) return false;
      if (!ctx || !masterGain || ctx.state !== 'running') return false;
      lastHoverAt = ts;
      try {
        synthesizeHover(ctx, masterGain);
        return true;
      } catch {
        return false;
      }
    },

    async playConfirm() {
      if (disposed || muted || volume <= 0) return false;
      const audio = ensureContext();
      if (!audio || !masterGain) return false;
      const running = await tryResume(audio);
      if (!running || disposed || muted) return false;
      try {
        synthesizeConfirm(audio, masterGain);
        return true;
      } catch {
        return false;
      }
    },

    setMuted(nextMuted: boolean) {
      if (disposed) return;
      muted = Boolean(nextMuted);
      syncMasterGain();
      try {
        storage?.setItem(START_AUDIO_PREF_KEY, muted ? '1' : '0');
      } catch {
        // Preferenza opzionale: ignora errori di storage privato.
      }
      if (muted) {
        emitStatus('muted');
      } else if (ctx && ctx.state === 'running') {
        emitStatus('ready');
      } else {
        emitStatus('suspended');
      }
    },

    setVolume(nextVolume: number) {
      if (disposed) return;
      volume = clamp(nextVolume, 0, 1);
      syncMasterGain();
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      noiseBuffer = null;
      try {
        masterGain?.disconnect();
        if (busOutput && busOutput !== masterGain) busOutput.disconnect();
      } catch {
        // Ignora errori durante il rilascio.
      }
      try {
        if (ctx && ctx.state !== 'closed') {
          void ctx.close().catch(() => undefined);
        }
      } catch {
        // API opzionale.
      }
      ctx = null;
      masterGain = null;
      busOutput = null;
    },
  };
}
