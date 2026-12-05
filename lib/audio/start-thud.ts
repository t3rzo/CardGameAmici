/**
 * Motore audio procedurale (Web Audio API) per il pannello iniziale AMICI.
 * Impatto cinematico a 3 fasi (~2.0s totali):
 *   1. Gravity Whoosh (0–280ms): sweep d'aria discendente 1400Hz -> 180Hz.
 *   2. Massive THUD Slam (~280ms): sub-bass 110Hz -> 34Hz -> 24Hz + triangolare calda
 *      attraverso WaveShaperNode (udibile anche su speaker laptop/mobile), punch 190Hz -> 55Hz
 *      e crack filtrato di pietra/polvere.
 *   3. Long Resonant Tail (300ms–2000ms): sub-boom sostenuto + 3 riflessioni smorzate da sala.
 * Usa scala percettiva quadratica del volume, limiter master anti-clipping e chiusura differita
 * su navigazione SPA così la coda del THUD non viene mai troncata al clic su PLAY.
 */

export type StartAudioStatus = 'ready' | 'suspended' | 'blocked' | 'muted' | 'unavailable';

export const START_AUDIO_PREF_KEY = 'amiciStartAudioMuted';

export const START_THUD_CONFIG = {
  whooshDurationSec: 0.28,
  whooshStartCutoffHz: 1400,
  whooshEndCutoffHz: 180,
  impactDelayMs: 280,
  subStartHz: 110,
  subEndHz: 34,
  subTailHz: 24,
  subDropSec: 0.26,
  subDurationSec: 1.72,
  punchStartHz: 190,
  punchEndHz: 55,
  punchDropSec: 0.11,
  punchDurationSec: 0.24,
  noiseDurationSec: 0.42,
  noiseStartCutoffHz: 1150,
  noiseEndCutoffHz: 125,
  shaperDrive: 2.2,
  roomTaps: [
    { delaySec: 0.085, gain: 0.28, cutoffHz: 380 },
    { delaySec: 0.19, gain: 0.19, cutoffHz: 280 },
    { delaySec: 0.34, gain: 0.11, cutoffHz: 190 },
  ] as readonly { readonly delaySec: number; readonly gain: number; readonly cutoffHz: number }[],
  roomDecaySec: 1.74,
  totalDurationSec: 2.02,
  hoverStartHz: 540,
  hoverEndHz: 710,
  hoverDurationSec: 0.055,
  hoverCooldownMs: 95,
  confirmNotesHz: [293.66, 440, 587.33] as readonly number[],
  confirmDurationSec: 0.56,
  defaultVolume: 0.94,
} as const;

export interface StartAudioState {
  muted: boolean;
  volume: number;
  status: StartAudioStatus;
  unlocked: boolean;
  pendingIntroThud: boolean;
}

export interface StartThudStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface StartThudPlayOptions {
  intensity?: number;
  delaySec?: number;
  includeWhoosh?: boolean;
  fromGesture?: boolean;
}

export interface StartThudDisposeOptions {
  forceClose?: boolean;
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
  playPlayImpact(): Promise<boolean>;
  isTailPlaying(): boolean;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  dispose(options?: StartThudDisposeOptions): void;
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

/** Scala percettiva quadratica per slider 0..1 (audio-design: evita sbalzi concentrati in basso). */
export function sliderToBusGain(slider: number): number {
  if (!Number.isFinite(slider)) return 0;
  const clamped = Math.max(0, Math.min(1, slider));
  return clamped * clamped;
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

function createSoftSaturationCurve(drive: number, samples = 256): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT));
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = norm > 0 ? Math.tanh(x * drive) / norm : x;
  }
  return curve;
}

function createNoiseBuffer(
  ctx: AudioContext,
  durationSec: number,
  seedInit: number,
  envelopePower: number,
): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = Math.max(8000, Math.round(ctx.sampleRate || 44100));
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const channel = buffer.getChannelData(0);
  let seed = seedInit;
  for (let i = 0; i < length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const white = ((seed >>> 0) / 0xffffffff) * 2 - 1;
    const t = i / length;
    channel[i] = envelopePower > 0 ? white * Math.pow(1 - t, envelopePower) : white;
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
  let sfxBus: GainNode | null = null;
  let uiBus: GainNode | null = null;
  let busOutput: AudioNode | null = null;
  let activeVoiceGain: GainNode | null = null;
  let impactNoiseBuffer: AudioBuffer | null = null;
  let whooshNoiseBuffer: AudioBuffer | null = null;
  let saturationCurve: Float32Array<ArrayBuffer> | null = null;
  let deferredCloseTimer: ReturnType<typeof setTimeout> | null = null;

  let disposed = false;
  let inFlightPlayCount = 0;
  let muted = options.initialMuted ?? readStoredMuted(storage);
  let volume = clamp(options.volume ?? START_THUD_CONFIG.defaultVolume, 0, 1);
  let status: StartAudioStatus = muted ? 'muted' : 'suspended';
  let unlocked = false;
  let pendingIntroThud = false;
  let lastHoverAt = -Infinity;
  let thudCount = 0;
  let tailEndsAtMs = 0;

  const snapshot = (): StartAudioState => ({
    muted,
    volume,
    status,
    unlocked,
    pendingIntroThud,
  });

  const notifyChange = () => {
    onStatusChange?.(snapshot());
  };

  const emitStatus = (next: StartAudioStatus, nextPending = pendingIntroThud) => {
    if (status === next && pendingIntroThud === nextPending) return;
    status = next;
    pendingIntroThud = nextPending;
    notifyChange();
  };

  const syncMasterGain = () => {
    if (!masterGain || !ctx) return;
    const target = muted ? 0 : sliderToBusGain(volume);
    try {
      masterGain.gain.setValueAtTime(target, ctx.currentTime);
    } catch {
      masterGain.gain.value = target;
    }
  };

  const markTailDuration = (durationSec: number) => {
    const endMs = now() + Math.ceil(durationSec * 1000);
    if (endMs > tailEndsAtMs) tailEndsAtMs = endMs;
  };

  const ensureContext = (): AudioContext | null => {
    if (disposed) return null;
    if (ctx && ctx.state !== 'closed') return ctx;
    try {
      ctx = createContext();
      if (!ctx || ctx.state === 'closed') {
        ctx = null;
        emitStatus('unavailable', false);
        return null;
      }

      // Bus layout (audio-design): SFX + UI -> Master -> Limiter -> Destination
      masterGain = ctx.createGain();
      sfxBus = ctx.createGain();
      uiBus = ctx.createGain();
      sfxBus.gain.value = 1.0;
      uiBus.gain.value = 0.78;
      syncMasterGain();

      sfxBus.connect(masterGain);
      uiBus.connect(masterGain);

      if (typeof ctx.createDynamicsCompressor === 'function') {
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -6;
        limiter.knee.value = 10;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.25;
        masterGain.connect(limiter);
        limiter.connect(ctx.destination);
        busOutput = limiter;
      } else {
        masterGain.connect(ctx.destination);
        busOutput = masterGain;
      }

      if (ctx.state === 'running') {
        unlocked = true;
        emitStatus(muted ? 'muted' : 'ready', false);
      } else {
        emitStatus(muted ? 'muted' : 'suspended', pendingIntroThud);
      }
      return ctx;
    } catch {
      ctx = null;
      masterGain = null;
      sfxBus = null;
      uiBus = null;
      busOutput = null;
      emitStatus('unavailable', false);
      return null;
    }
  };

  const tryResume = async (audio: AudioContext, allowResumeCall = true): Promise<boolean> => {
    if (audio.state === 'running') {
      unlocked = true;
      emitStatus(muted ? 'muted' : 'ready', false);
      return true;
    }
    if (!allowResumeCall || typeof audio.resume !== 'function') {
      if (!muted) emitStatus('blocked', true);
      return false;
    }
    try {
      await Promise.race([
        audio.resume(),
        new Promise<void>((resolve) => setTimeout(resolve, 450)),
      ]);
      const running = (audio.state as AudioContextState) === 'running';
      if (running) {
        unlocked = true;
        emitStatus(muted ? 'muted' : 'ready', false);
      } else if (!muted) {
        emitStatus('blocked', true);
      }
      return running;
    } catch {
      if (!muted) emitStatus('blocked', true);
      return false;
    }
  };

  const stealActiveVoice = (audio: AudioContext) => {
    const prev = activeVoiceGain;
    activeVoiceGain = null;
    if (!prev) return;
    try {
      const t = audio.currentTime;
      prev.gain.cancelScheduledValues(t);
      prev.gain.setValueAtTime(Math.max(0.0001, prev.gain.value), t);
      prev.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      setTimeout(() => {
        try { prev.disconnect(); } catch { /* già disconnesso */ }
      }, 45);
    } catch {
      try { prev.disconnect(); } catch { /* già disconnesso */ }
    }
  };

  const synthesizeWhoosh = (audio: AudioContext, destination: AudioNode, tStart: number, scale: number) => {
    const cfg = START_THUD_CONFIG;
    if (!whooshNoiseBuffer) {
      whooshNoiseBuffer = createNoiseBuffer(audio, cfg.whooshDurationSec + 0.05, 0x3b71a2f5, 0);
    }
    if (!whooshNoiseBuffer || typeof audio.createBufferSource !== 'function') return;

    const src = audio.createBufferSource();
    src.buffer = whooshNoiseBuffer;

    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.001, tStart);
    gain.gain.exponentialRampToValueAtTime(0.32 * scale, tStart + cfg.whooshDurationSec * 0.84);
    gain.gain.exponentialRampToValueAtTime(0.001, tStart + cfg.whooshDurationSec + 0.03);

    if (typeof audio.createBiquadFilter === 'function') {
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, tStart);
      filter.frequency.setValueAtTime(cfg.whooshStartCutoffHz, tStart);
      filter.frequency.exponentialRampToValueAtTime(cfg.whooshEndCutoffHz, tStart + cfg.whooshDurationSec);
      src.connect(filter);
      filter.connect(gain);
    } else {
      src.connect(gain);
    }

    gain.connect(destination);
    src.start(tStart);
    src.stop(tStart + cfg.whooshDurationSec + 0.04);
    src.onended = () => {
      src.disconnect();
      gain.disconnect();
    };
  };

  const synthesizeThud = (
    audio: AudioContext,
    destination: AudioNode,
    intensity: number,
    delaySec: number,
    includeWhoosh: boolean,
  ): number => {
    const cfg = START_THUD_CONFIG;
    const scale = clamp(intensity, 0.4, 1.25);
    const tStart = audio.currentTime + clamp(delaySec, 0, 1.5);
    const tImpact = includeWhoosh ? tStart + cfg.whooshDurationSec : tStart;

    // Leggera variazione di intonazione (+/-2.5%) sui replay (audio-design: evita effetto mitragliatrice).
    const jitterPattern = [1, 1.024, 0.976, 1.014, 0.986];
    const pitchMul = jitterPattern[thudCount % jitterPattern.length];
    thudCount += 1;

    // Voice-stealing pulito: evita sovrapposizioni/glitch sui replay ravvicinati.
    stealActiveVoice(audio);
    const voiceGate = audio.createGain();
    voiceGate.gain.setValueAtTime(1, tStart);
    voiceGate.connect(destination);
    activeVoiceGain = voiceGate;

    // Fase 1: Gravity Whoosh discendente (0 -> 280ms)
    if (includeWhoosh) {
      synthesizeWhoosh(audio, voiceGate, tStart, scale);
    }

    const impactBus = audio.createGain();
    impactBus.gain.setValueAtTime(scale, tImpact);
    impactBus.connect(voiceGate);

    // Calore armonico morbido tramite WaveShaperNode (rende il basso udibile anche su laptop/smartphone)
    let warmTarget: AudioNode = impactBus;
    if (typeof audio.createWaveShaper === 'function') {
      if (!saturationCurve) {
        saturationCurve = createSoftSaturationCurve(cfg.shaperDrive);
      }
      const shaper = audio.createWaveShaper();
      shaper.curve = saturationCurve;
      shaper.oversample = '2x';
      shaper.connect(impactBus);
      warmTarget = shaper;
    }

    // Fase 2A: Sub-bass profondo prolungato (110Hz -> 34Hz -> 24Hz fino a +1.72s)
    const subOsc = audio.createOscillator();
    const subGain = audio.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(cfg.subStartHz * pitchMul, tImpact);
    subOsc.frequency.exponentialRampToValueAtTime(cfg.subEndHz * pitchMul, tImpact + cfg.subDropSec);
    subOsc.frequency.exponentialRampToValueAtTime(cfg.subTailHz * pitchMul, tImpact + cfg.subDurationSec);

    subGain.gain.setValueAtTime(0.001, tImpact);
    subGain.gain.linearRampToValueAtTime(0.95, tImpact + 0.006);
    subGain.gain.exponentialRampToValueAtTime(0.46, tImpact + 0.42);
    subGain.gain.exponentialRampToValueAtTime(0.14, tImpact + 1.05);
    subGain.gain.exponentialRampToValueAtTime(0.0008, tImpact + cfg.subDurationSec);

    subOsc.connect(subGain);
    subGain.connect(warmTarget);
    subOsc.start(tImpact);
    subOsc.stop(tImpact + cfg.subDurationSec + 0.03);
    subOsc.onended = () => {
      subOsc.disconnect();
      subGain.disconnect();
    };

    // Fase 2B: Strato triangolare ricco di armoniche (per speaker piccoli che tagliano sotto i 60Hz)
    const bodyOsc = audio.createOscillator();
    const bodyGain = audio.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(cfg.subStartHz * 1.15 * pitchMul, tImpact);
    bodyOsc.frequency.exponentialRampToValueAtTime(cfg.subEndHz * 1.5 * pitchMul, tImpact + 0.34);
    bodyOsc.frequency.exponentialRampToValueAtTime(cfg.subTailHz * 1.5 * pitchMul, tImpact + 1.38);

    bodyGain.gain.setValueAtTime(0.001, tImpact);
    bodyGain.gain.linearRampToValueAtTime(0.54, tImpact + 0.005);
    bodyGain.gain.exponentialRampToValueAtTime(0.18, tImpact + 0.48);
    bodyGain.gain.exponentialRampToValueAtTime(0.0008, tImpact + 1.42);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(warmTarget);
    bodyOsc.start(tImpact);
    bodyOsc.stop(tImpact + 1.45);
    bodyOsc.onended = () => {
      bodyOsc.disconnect();
      bodyGain.disconnect();
    };

    // Fase 2C: Punch transiente sul petto (190Hz -> 55Hz)
    const punchOsc = audio.createOscillator();
    const punchGain = audio.createGain();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(cfg.punchStartHz * pitchMul, tImpact);
    punchOsc.frequency.exponentialRampToValueAtTime(cfg.punchEndHz * pitchMul, tImpact + cfg.punchDropSec);

    punchGain.gain.setValueAtTime(0.001, tImpact);
    punchGain.gain.linearRampToValueAtTime(0.72, tImpact + 0.003);
    punchGain.gain.exponentialRampToValueAtTime(0.001, tImpact + cfg.punchDurationSec);

    punchOsc.connect(punchGain);
    punchGain.connect(impactBus);
    punchOsc.start(tImpact);
    punchOsc.stop(tImpact + cfg.punchDurationSec + 0.02);
    punchOsc.onended = () => {
      punchOsc.disconnect();
      punchGain.disconnect();
    };

    // Fase 2D: Burst di rumore filtrato (impatto pietra/polvere)
    if (!impactNoiseBuffer) {
      impactNoiseBuffer = createNoiseBuffer(audio, cfg.noiseDurationSec, 0x51a7c3d9, 1.65);
    }
    if (impactNoiseBuffer && typeof audio.createBufferSource === 'function') {
      const noiseSrc = audio.createBufferSource();
      noiseSrc.buffer = impactNoiseBuffer;
      const noiseGain = audio.createGain();
      noiseGain.gain.setValueAtTime(0.001, tImpact);
      noiseGain.gain.linearRampToValueAtTime(0.52, tImpact + 0.004);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, tImpact + cfg.noiseDurationSec);

      if (typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.setValueAtTime(2.3, tImpact);
        filter.frequency.setValueAtTime(cfg.noiseStartCutoffHz, tImpact);
        filter.frequency.exponentialRampToValueAtTime(cfg.noiseEndCutoffHz, tImpact + cfg.noiseDurationSec);
        noiseSrc.connect(filter);
        filter.connect(noiseGain);
      } else {
        noiseSrc.connect(noiseGain);
      }
      noiseGain.connect(impactBus);
      noiseSrc.start(tImpact);
      noiseSrc.stop(tImpact + cfg.noiseDurationSec + 0.02);
      noiseSrc.onended = () => {
        noiseSrc.disconnect();
        noiseGain.disconnect();
      };
    }

    // Fase 3: Coda ambientale lunga da sala monumentale (3 riflessioni fino a ~2.02s totali)
    if (typeof audio.createDelay === 'function' && typeof audio.createBiquadFilter === 'function') {
      for (const tap of cfg.roomTaps) {
        const delay = audio.createDelay(0.6);
        delay.delayTime.setValueAtTime(tap.delaySec, tImpact);
        const damp = audio.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.setValueAtTime(tap.cutoffHz, tImpact);
        const tapGain = audio.createGain();
        tapGain.gain.setValueAtTime(tap.gain, tImpact);
        tapGain.gain.exponentialRampToValueAtTime(0.0008, tImpact + cfg.roomDecaySec);

        impactBus.connect(delay);
        delay.connect(damp);
        damp.connect(tapGain);
        tapGain.connect(voiceGate);
      }
    }

    const totalSec = clamp(delaySec, 0, 1.5) + (includeWhoosh ? cfg.whooshDurationSec : 0) + cfg.roomDecaySec;
    return totalSec;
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
    gain.gain.linearRampToValueAtTime(0.09, t0 + 0.006);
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
    sub.frequency.exponentialRampToValueAtTime(42, t0 + 0.24);
    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.linearRampToValueAtTime(0.42, t0 + 0.005);
    subGain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.34);
    sub.connect(subGain);
    subGain.connect(destination);
    sub.start(t0);
    sub.stop(t0 + 0.36);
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
      gain.gain.linearRampToValueAtTime(idx === 2 ? 0.2 : 0.14, onset + 0.012);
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

    return cfg.confirmDurationSec + 0.08;
  };

  const closeResourcesNow = () => {
    if (deferredCloseTimer) {
      clearTimeout(deferredCloseTimer);
      deferredCloseTimer = null;
    }
    impactNoiseBuffer = null;
    whooshNoiseBuffer = null;
    try {
      sfxBus?.disconnect();
      uiBus?.disconnect();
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
    sfxBus = null;
    uiBus = null;
    busOutput = null;
  };

  return {
    getState: snapshot,

    isTailPlaying() {
      return now() < tailEndsAtMs;
    },

    async unlock() {
      if (disposed) return false;
      const audio = ensureContext();
      if (!audio) return false;
      return tryResume(audio);
    },

    async playThud(opts = {}) {
      if (disposed || muted || volume <= 0) return false;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
      if (!opts.fromGesture && !unlocked && options.hasUserActivation && !checkActivation()) {
        emitStatus('blocked', true);
        return false;
      }
      const audio = ensureContext();
      if (!audio || !sfxBus) return false;
      inFlightPlayCount += 1;
      try {
        // Al caricamento pagina: se il browser permette già l'autoplay (ctx.state === 'running'),
        // suona subito senza blocchi; se è 'suspended' senza gesto utente, attende il primo gesto
        // senza chiamare resume() prematuramente (zero warning Chrome).
        const allowResume = Boolean(opts.fromGesture || unlocked || checkActivation());
        const running = await tryResume(audio, allowResume);
        if (!running || muted) return false;
        const includeWhoosh = opts.includeWhoosh ?? true;
        const totalSec = synthesizeThud(audio, sfxBus, opts.intensity ?? 1, opts.delaySec ?? 0, includeWhoosh);
        markTailDuration(totalSec);
        emitStatus('ready', false);
        return true;
      } catch {
        return false;
      } finally {
        inFlightPlayCount = Math.max(0, inFlightPlayCount - 1);
      }
    },

    playHover() {
      if (disposed || muted || volume <= 0) return false;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
      const ts = now();
      if (ts - lastHoverAt < START_THUD_CONFIG.hoverCooldownMs) return false;
      if (!ctx || !uiBus || ctx.state !== 'running') return false;
      lastHoverAt = ts;
      try {
        synthesizeHover(ctx, uiBus);
        return true;
      } catch {
        return false;
      }
    },

    async playConfirm() {
      if (disposed || muted || volume <= 0) return false;
      const audio = ensureContext();
      if (!audio || !uiBus) return false;
      inFlightPlayCount += 1;
      try {
        const running = await tryResume(audio, true);
        if (!running || muted) return false;
        const dur = synthesizeConfirm(audio, uiBus);
        markTailDuration(dur);
        return true;
      } catch {
        return false;
      } finally {
        inFlightPlayCount = Math.max(0, inFlightPlayCount - 1);
      }
    },

    async playPlayImpact() {
      if (disposed || muted || volume <= 0) return false;
      const audio = ensureContext();
      if (!audio || !sfxBus || !uiBus) return false;
      inFlightPlayCount += 1;
      try {
        const running = await tryResume(audio, true);
        if (!running || muted) return false;
        const thudDur = synthesizeThud(audio, sfxBus, 0.96, 0, false);
        const confirmDur = synthesizeConfirm(audio, uiBus);
        markTailDuration(Math.max(thudDur, confirmDur));
        emitStatus('ready', false);
        return true;
      } catch {
        return false;
      } finally {
        inFlightPlayCount = Math.max(0, inFlightPlayCount - 1);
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
        emitStatus('muted', false);
      } else if (ctx && ctx.state === 'running') {
        emitStatus('ready', false);
      } else {
        emitStatus('suspended', pendingIntroThud);
      }
    },

    setVolume(nextVolume: number) {
      if (disposed) return;
      volume = clamp(nextVolume, 0, 1);
      syncMasterGain();
    },

    dispose(disposeOpts = {}) {
      if (disposed) return;
      disposed = true;
      const remainingMs = Math.max(0, Math.ceil(tailEndsAtMs - now()));
      const waitMs = inFlightPlayCount > 0 ? Math.max(remainingMs, Math.ceil(START_THUD_CONFIG.totalDurationSec * 1000)) : remainingMs;
      if (!disposeOpts.forceClose && ctx && ctx.state !== 'closed' && waitMs > 0) {
        // Lascia completare eventuale resume in corso e la coda del THUD attraverso la navigazione SPA.
        deferredCloseTimer = setTimeout(() => {
          closeResourcesNow();
        }, waitMs + 220);
        if (typeof deferredCloseTimer === 'object' && deferredCloseTimer !== null && 'unref' in deferredCloseTimer) {
          (deferredCloseTimer as { unref?: () => void }).unref?.();
        }
        return;
      }
      closeResourcesNow();
    },
  };
}
