import { getAudioPrefs, subscribeAudioPrefs } from './audio-prefs';
import { hasBrowserUserActivation, sliderToBusGain } from './start-thud';

export type MusicTheme = 'none' | 'hub-jazz' | 'battle-tension';
export type MusicIntensity = 0 | 1 | 2;

export interface MusicEngineOptions {
  createContext?: () => AudioContext | null;
  hasUserActivation?: () => boolean;
  initialMuted?: boolean;
  initialVolume?: number;
}

export interface MusicEngineState {
  theme: MusicTheme;
  intensity: MusicIntensity;
  playing: boolean;
  muted: boolean;
  volume: number;
}

export interface MusicEngine {
  unlock(): void;
  setTheme(theme: MusicTheme, intensity?: MusicIntensity): void;
  setIntensity(intensity: MusicIntensity): void;
  setMuted(muted: boolean): void;
  setVolume(volume: number): void;
  duck(db?: number, holdMs?: number): void;
  setExternalTrackActive(active: boolean): void;
  getState(): MusicEngineState;
  dispose(): void;
}

export interface GlobalMusicSnapshot extends MusicEngineState {
  externalActive: boolean;
}

interface JazzBarDef {
  root: number;
  walk: readonly [number, number, number, number];
  chord: readonly number[];
  motif?: readonly { step: number; midi: number; dur: number }[];
}

interface BattleBarDef {
  root: number;
  chord: readonly number[];
  lead: readonly { step: number; midi: number }[];
}

const SCHEDULER_INTERVAL_MS = 45;
const LOOKAHEAD_SEC = 0.14;
const MUSIC_BUS_HEADROOM = 0.48;
const CROSSFADE_TC_SEC = 0.24; // ~0.85s smooth exponential crossfade

// Warm RPG Lounge Jazz (~82 BPM, 58% swing): 16-bar original A + B progression
const JAZZ_BEAT_SEC = 60 / 82;
const JAZZ_SWING_LONG = JAZZ_BEAT_SEC * 0.58;
const JAZZ_SWING_SHORT = JAZZ_BEAT_SEC * 0.42;

const JAZZ_BARS: readonly JazzBarDef[] = [
  // A-section: Dm9 -> G13 -> Cmaj9 -> A7alt -> Dm9 -> G13 -> Em9 -> A13b9
  { root: 38, walk: [38, 41, 45, 44], chord: [53, 57, 60, 64], motif: [{ step: 3, midi: 69, dur: 0.72 }] },
  { root: 43, walk: [43, 47, 45, 37], chord: [53, 57, 59, 64], motif: [{ step: 1, midi: 67, dur: 0.55 }, { step: 5, midi: 64, dur: 0.65 }] },
  { root: 36, walk: [36, 40, 43, 44], chord: [52, 55, 59, 62], motif: [{ step: 0, midi: 62, dur: 0.9 }] },
  { root: 45, walk: [45, 43, 40, 39], chord: [55, 58, 61, 65] },
  { root: 38, walk: [38, 45, 41, 42], chord: [53, 57, 60, 64], motif: [{ step: 4, midi: 72, dur: 0.7 }] },
  { root: 43, walk: [43, 41, 40, 39], chord: [53, 57, 59, 64], motif: [{ step: 2, midi: 69, dur: 0.65 }] },
  { root: 40, walk: [40, 43, 47, 46], chord: [55, 59, 62, 66], motif: [{ step: 0, midi: 67, dur: 0.85 }] },
  { root: 45, walk: [45, 43, 42, 40], chord: [55, 58, 61, 66] },
  // B-section: Fmaj9 -> Fm9 -> Em9 -> A7 -> Dm9 -> G13 -> Cmaj9 -> C6/9
  { root: 41, walk: [41, 45, 48, 42], chord: [57, 60, 64, 67], motif: [{ step: 2, midi: 72, dur: 0.85 }] },
  { root: 41, walk: [41, 44, 48, 41], chord: [56, 60, 63, 67], motif: [{ step: 3, midi: 70, dur: 0.78 }] },
  { root: 40, walk: [40, 43, 47, 46], chord: [55, 59, 62, 66], motif: [{ step: 0, midi: 67, dur: 0.8 }] },
  { root: 45, walk: [45, 43, 40, 39], chord: [55, 59, 61, 64] },
  { root: 38, walk: [38, 41, 45, 42], chord: [53, 57, 60, 64], motif: [{ step: 3, midi: 69, dur: 0.68 }] },
  { root: 43, walk: [43, 47, 45, 37], chord: [53, 57, 59, 64], motif: [{ step: 5, midi: 67, dur: 0.65 }] },
  { root: 36, walk: [36, 40, 43, 40], chord: [52, 55, 59, 62], motif: [{ step: 0, midi: 64, dur: 1.05 }] },
  { root: 36, walk: [36, 43, 40, 39], chord: [52, 57, 62, 67] },
];

// Dynamic Anime-RPG Combat Tension (~134 BPM, 16th-note grid): 8-bar minor heroic progression
const BATTLE_STEP_SEC = 60 / 134 / 4;
const BATTLE_BASS_PATTERN = [1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1] as const;

const BATTLE_BARS: readonly BattleBarDef[] = [
  // Em -> C -> D -> Bm -> Em -> C -> Am -> B7
  { root: 40, chord: [52, 55, 59], lead: [{ step: 0, midi: 64 }, { step: 6, midi: 67 }, { step: 12, midi: 71 }] },
  { root: 36, chord: [52, 55, 60], lead: [{ step: 0, midi: 72 }, { step: 6, midi: 71 }, { step: 10, midi: 67 }] },
  { root: 38, chord: [50, 54, 57], lead: [{ step: 0, midi: 69 }, { step: 6, midi: 66 }, { step: 12, midi: 69 }] },
  { root: 35, chord: [50, 54, 59], lead: [{ step: 0, midi: 71 }, { step: 8, midi: 66 }] },
  { root: 40, chord: [52, 55, 59], lead: [{ step: 0, midi: 64 }, { step: 4, midi: 67 }, { step: 8, midi: 71 }, { step: 14, midi: 74 }] },
  { root: 36, chord: [52, 55, 60], lead: [{ step: 0, midi: 76 }, { step: 6, midi: 72 }, { step: 12, midi: 71 }] },
  { root: 33, chord: [52, 57, 60], lead: [{ step: 0, midi: 69 }, { step: 6, midi: 72 }, { step: 12, midi: 69 }] },
  { root: 35, chord: [51, 54, 57, 59], lead: [{ step: 0, midi: 71 }, { step: 6, midi: 75 }, { step: 12, midi: 71 }] },
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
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

function createMusicNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = Math.max(8000, Math.round(ctx.sampleRate || 44100));
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x243f6a88;
  for (let i = 0; i < length; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    data[i] = ((seed >>> 0) / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

function setParamSmooth(param: AudioParam, target: number, now: number, timeConstant: number): void {
  try {
    if (typeof param.setTargetAtTime === 'function') {
      param.setTargetAtTime(target, now, timeConstant);
    } else if (typeof param.setValueAtTime === 'function') {
      param.setValueAtTime(target, now);
    } else {
      param.value = target;
    }
  } catch {
    param.value = target;
  }
}

/**
 * Motore musicale procedurale originale (Web Audio API) senza file protetti da copyright:
 * - Bus graph: jazzBus & battleBus -> duckBus -> musicBus -> limiter -> destination
 * - Crossfade fluido (~0.85s) tra Jazz Lounge rilassante e Tensione Battaglia adattiva
 * - Ducking prioritario dedicato che non sovrascrive mai il volume scelto dall'utente
 * - Scheduler lookahead immune a catch-up burst quando il tab torna visibile
 */
export function createMusicEngine(options: MusicEngineOptions = {}): MusicEngine {
  const customPipeline = Boolean(options.createContext);
  const createCtx = options.createContext ?? defaultCreateContext;
  const hasActivation = options.hasUserActivation ?? hasBrowserUserActivation;

  let ctx: AudioContext | null = null;
  let jazzBus: GainNode | null = null;
  let battleBus: GainNode | null = null;
  let duckBus: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let limiter: DynamicsCompressorNode | null = null;
  let noiseBuf: AudioBuffer | null = null;

  let theme: MusicTheme = 'none';
  let intensity: MusicIntensity = 1;
  let muted = Boolean(options.initialMuted);
  let volume = Number.isFinite(options.initialVolume) ? clamp(options.initialVolume!, 0, 1) : 0.42;
  let externalActive = false;
  let disposed = false;

  let schedulerId: ReturnType<typeof setInterval> | null = null;
  let nextStepTime = 0;
  let jazzStep = 0;
  let battleStep = 0;
  let duckUntilTime = 0;
  let duckCurrentGain = 1;

  const isDocHidden = (): boolean => typeof document !== 'undefined' && document.hidden === true;

  const shouldSchedule = (): boolean =>
    !disposed && !muted && volume > 0 && theme !== 'none' && !externalActive && !isDocHidden();

  const isActuallyPlaying = (): boolean =>
    shouldSchedule() &&
    ctx !== null &&
    ctx.state !== 'closed' &&
    (ctx.state === 'running' || customPipeline);

  const syncMasterBus = () => {
    if (!musicBus || !ctx) return;
    const target = muted ? 0 : sliderToBusGain(volume) * MUSIC_BUS_HEADROOM;
    setParamSmooth(musicBus.gain, target, ctx.currentTime, 0.03);
  };

  const syncThemeCrossfade = (fast = false) => {
    if (!ctx || !jazzBus || !battleBus) return;
    const tc = fast ? 0.06 : CROSSFADE_TC_SEC;
    const active = !externalActive && !isDocHidden();
    const jazzTarget = active && theme === 'hub-jazz' ? 1 : 0;
    const battleTarget = active && theme === 'battle-tension' ? 1 : 0;
    setParamSmooth(jazzBus.gain, jazzTarget, ctx.currentTime, tc);
    setParamSmooth(battleBus.gain, battleTarget, ctx.currentTime, tc);
  };

  const ensureContext = (fromGesture = false): AudioContext | null => {
    if (disposed) return null;
    if (!customPipeline && !fromGesture && !ctx && !hasActivation()) return null;
    try {
      if (!ctx) {
        ctx = createCtx();
        if (!ctx) return null;
        jazzBus = ctx.createGain();
        battleBus = ctx.createGain();
        duckBus = ctx.createGain();
        musicBus = ctx.createGain();

        jazzBus.gain.value = !externalActive && !isDocHidden() && theme === 'hub-jazz' ? 1 : 0;
        battleBus.gain.value = !externalActive && !isDocHidden() && theme === 'battle-tension' ? 1 : 0;
        duckBus.gain.value = 1;
        musicBus.gain.value = muted ? 0 : sliderToBusGain(volume) * MUSIC_BUS_HEADROOM;

        jazzBus.connect(duckBus);
        battleBus.connect(duckBus);
        duckBus.connect(musicBus);

        if (typeof ctx.createDynamicsCompressor === 'function') {
          limiter = ctx.createDynamicsCompressor();
          try {
            limiter.threshold.value = -8;
            limiter.knee.value = 12;
            limiter.ratio.value = 12;
            limiter.attack.value = 0.004;
            limiter.release.value = 0.14;
          } catch {
            // Parametri opzionali nei mock
          }
          musicBus.connect(limiter);
          limiter.connect(ctx.destination);
        } else {
          musicBus.connect(ctx.destination);
        }
        noiseBuf = createMusicNoiseBuffer(ctx, 0.35);
      }

      if (ctx.state === 'closed') return null;
      if (ctx.state === 'suspended' && (fromGesture || customPipeline || hasActivation())) {
        try {
          void ctx.resume()?.catch?.(() => undefined);
        } catch {
          // ignora
        }
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const playVoice = (
    audio: AudioContext,
    dest: AudioNode,
    opts: {
      type: OscillatorType;
      freq: number;
      endFreq?: number;
      time: number;
      dur: number;
      peak: number;
      attack?: number;
      filterHz?: number;
      filterType?: BiquadFilterType;
    },
  ) => {
    if (typeof audio.createOscillator !== 'function') return;
    const t0 = opts.time;
    const dur = Math.max(0.025, opts.dur);
    const atk = Math.min(dur * 0.45, Math.max(0.003, opts.attack ?? 0.01));
    const nodes: AudioNode[] = [];
    try {
      const osc = audio.createOscillator();
      const env = audio.createGain();
      nodes.push(osc, env);
      osc.type = opts.type;
      osc.frequency.setValueAtTime(Math.max(24, opts.freq), t0);
      if (opts.endFreq && opts.endFreq !== opts.freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, opts.endFreq), t0 + dur);
      }
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.0005, opts.peak), t0 + atk);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let chain: AudioNode = osc;
      if (opts.filterHz && typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = opts.filterType ?? 'lowpass';
        filter.frequency.setValueAtTime(opts.filterHz, t0);
        nodes.push(filter);
        chain.connect(filter);
        chain = filter;
      }
      chain.connect(env);
      env.connect(dest);
      osc.onended = () => {
        for (const n of nodes) {
          try {
            n.disconnect();
          } catch {
            // ignora
          }
        }
      };
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // ignora in mock parziali
    }
  };

  const playNoiseHit = (
    audio: AudioContext,
    dest: AudioNode,
    opts: {
      time: number;
      dur: number;
      peak: number;
      attack?: number;
      filterType: BiquadFilterType;
      startHz: number;
      endHz?: number;
      q?: number;
    },
  ) => {
    if (!noiseBuf || typeof audio.createBufferSource !== 'function') return;
    const t0 = opts.time;
    const dur = Math.max(0.015, Math.min(0.32, opts.dur));
    const atk = Math.min(dur * 0.5, Math.max(0.002, opts.attack ?? 0.004));
    const nodes: AudioNode[] = [];
    try {
      const src = audio.createBufferSource();
      src.buffer = noiseBuf;
      const env = audio.createGain();
      nodes.push(src, env);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.0005, opts.peak), t0 + atk);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      let chain: AudioNode = src;
      if (typeof audio.createBiquadFilter === 'function') {
        const filter = audio.createBiquadFilter();
        filter.type = opts.filterType;
        if (opts.q !== undefined) filter.Q.value = opts.q;
        filter.frequency.setValueAtTime(opts.startHz, t0);
        if (opts.endHz && opts.endHz !== opts.startHz) {
          filter.frequency.exponentialRampToValueAtTime(opts.endHz, t0 + dur);
        }
        nodes.push(filter);
        chain.connect(filter);
        chain = filter;
      }
      chain.connect(env);
      env.connect(dest);
      src.onended = () => {
        for (const n of nodes) {
          try {
            n.disconnect();
          } catch {
            // ignora
          }
        }
      };
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch {
      // ignora
    }
  };

  const scheduleJazzStep = (audio: AudioContext, dest: AudioNode, step: number, time: number): number => {
    const barIdx = Math.floor(step / 8) % JAZZ_BARS.length;
    const stepInBar = step % 8;
    const bar = JAZZ_BARS[barIdx];

    // 1. Warm Rhodes Electric Piano (downbeat rolled chord + gentle syncopated comp)
    const compStep = barIdx % 2 === 0 ? 3 : 5;
    if (stepInBar === 0 || stepInBar === compStep) {
      const isDownbeat = stepInBar === 0;
      const chordDur = isDownbeat ? 1.32 : 0.56;
      const basePeak = isDownbeat ? 0.055 : 0.036;
      bar.chord.forEach((midi, idx) => {
        const hz = midiToHz(midi);
        const roll = isDownbeat ? idx * 0.018 : idx * 0.008;
        playVoice(audio, dest, {
          type: 'sine',
          freq: hz,
          time: time + roll,
          dur: chordDur,
          peak: basePeak,
          attack: 0.014,
          filterHz: 1550,
        });
        // Subtle 2nd harmonic Rhodes tine
        playVoice(audio, dest, {
          type: 'sine',
          freq: hz * 2,
          time: time + roll,
          dur: Math.min(0.45, chordDur * 0.45),
          peak: basePeak * 0.22,
          attack: 0.01,
          filterHz: 1550,
        });
      });
    }

    // 2. Upright Walking Bass on beats 1..4
    if (stepInBar % 2 === 0) {
      const beatIdx = (stepInBar / 2) as 0 | 1 | 2 | 3;
      const bassHz = midiToHz(bar.walk[beatIdx]);
      playVoice(audio, dest, {
        type: 'triangle',
        freq: bassHz,
        time,
        dur: 0.48,
        peak: beatIdx === 0 ? 0.16 : 0.13,
        attack: 0.01,
        filterHz: 360,
      });
    }

    // 3. Soft Brushed Drums
    if (stepInBar === 0) {
      // Soft felt kick
      playVoice(audio, dest, {
        type: 'sine',
        freq: 86,
        endFreq: 42,
        time,
        dur: 0.14,
        peak: 0.13,
        attack: 0.006,
        filterHz: 220,
      });
    }
    if (stepInBar === 2 || stepInBar === 6) {
      // Airy brush sweep on beats 2 & 4
      playNoiseHit(audio, dest, {
        time,
        dur: 0.16,
        peak: 0.04,
        attack: 0.024,
        filterType: 'bandpass',
        startHz: 1850,
        endHz: 2600,
        q: 1.1,
      });
    }
    // Delicate swung ride cymbal shimmer ("ding, ding-a-ding, ding-a")
    if (stepInBar !== 1 && stepInBar !== 5) {
      const isMainBeat = stepInBar === 0 || stepInBar === 4;
      playNoiseHit(audio, dest, {
        time,
        dur: isMainBeat ? 0.11 : 0.06,
        peak: isMainBeat ? 0.025 : 0.017,
        attack: 0.004,
        filterType: 'highpass',
        startHz: 6200,
      });
    }

    // 4. Sparse Mellow Vibraphone / Bell Motif
    if (bar.motif) {
      for (const note of bar.motif) {
        if (note.step === stepInBar) {
          const hz = midiToHz(note.midi);
          playVoice(audio, dest, {
            type: 'sine',
            freq: hz,
            time,
            dur: note.dur,
            peak: 0.048,
            attack: 0.01,
            filterHz: 2200,
          });
          playVoice(audio, dest, {
            type: 'sine',
            freq: hz * 4,
            time,
            dur: 0.08,
            peak: 0.008,
            attack: 0.004,
            filterHz: 3200,
          });
        }
      }
    }

    return stepInBar % 2 === 0 ? JAZZ_SWING_LONG : JAZZ_SWING_SHORT;
  };

  const scheduleBattleStep = (audio: AudioContext, dest: AudioNode, step: number, time: number): number => {
    const barIdx = Math.floor(step / 16) % BATTLE_BARS.length;
    const stepInBar = step % 16;
    const bar = BATTLE_BARS[barIdx];

    // Intensity 0 (Prep/Lobby): Pulsing low-pass sub ostinato + subtle metallic tension tick
    if (intensity === 0) {
      if (stepInBar % 2 === 0) {
        const accent = stepInBar === 0 || stepInBar === 6 || stepInBar === 12;
        playVoice(audio, dest, {
          type: 'triangle',
          freq: midiToHz(bar.root),
          time,
          dur: 0.16,
          peak: accent ? 0.18 : 0.12,
          attack: 0.005,
          filterHz: accent ? 440 : 320,
        });
      }
      if (stepInBar % 4 === 2) {
        playNoiseHit(audio, dest, {
          time,
          dur: 0.032,
          peak: 0.026,
          filterType: 'highpass',
          startHz: 5200,
        });
      }
      return BATTLE_STEP_SEC;
    }

    // Intensity 1 & 2: Active Battle & High Tension
    const highTension = intensity === 2;
    const padCutoff = highTension ? 2400 : 1400;
    const bassCutoff = highTension ? 980 : 680;

    // 1. Driving syncopated bassline
    if (BATTLE_BASS_PATTERN[stepInBar]) {
      const octaveJump = stepInBar === 6 || stepInBar === 13 || stepInBar === 15;
      const bassHz = midiToHz(bar.root + (octaveJump ? 12 : 0));
      playVoice(audio, dest, {
        type: 'sawtooth',
        freq: bassHz,
        time,
        dur: 0.105,
        peak: 0.14,
        attack: 0.004,
        filterHz: bassCutoff,
      });
      playVoice(audio, dest, {
        type: 'sine',
        freq: midiToHz(bar.root),
        time,
        dur: 0.12,
        peak: 0.14,
        attack: 0.004,
        filterHz: 260,
      });
    }

    // 2. Tight battle drums (kick, snare, hats; double-time 16th percussion on intensity 2)
    const kickHit = highTension
      ? stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10 || stepInBar === 14
      : stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10;
    if (kickHit) {
      playVoice(audio, dest, {
        type: 'sine',
        freq: 124,
        endFreq: 42,
        time,
        dur: 0.12,
        peak: 0.25,
        attack: 0.003,
      });
    }

    const snareHit = stepInBar === 4 || stepInBar === 12 || (highTension && stepInBar === 15);
    if (snareHit) {
      const isGhost = stepInBar === 15;
      playVoice(audio, dest, {
        type: 'triangle',
        freq: 210,
        endFreq: 112,
        time,
        dur: 0.09,
        peak: isGhost ? 0.07 : 0.13,
        attack: 0.003,
      });
      playNoiseHit(audio, dest, {
        time,
        dur: isGhost ? 0.055 : 0.11,
        peak: isGhost ? 0.06 : 0.15,
        filterType: 'bandpass',
        startHz: 1900,
        endHz: 950,
        q: 1.2,
      });
    }

    if (highTension || stepInBar % 2 === 0) {
      const accentedHat = stepInBar % 4 === 2;
      playNoiseHit(audio, dest, {
        time,
        dur: accentedHat ? 0.048 : 0.028,
        peak: accentedHat ? 0.044 : 0.024,
        filterType: 'highpass',
        startHz: 7000,
      });
    }

    // 3. Tense staccato sawtooth/triangle pad stabs
    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 12) {
      bar.chord.forEach((midi, idx) => {
        playVoice(audio, dest, {
          type: idx % 2 === 0 ? 'sawtooth' : 'triangle',
          freq: midiToHz(midi),
          time,
          dur: 0.17,
          peak: highTension ? 0.056 : 0.044,
          attack: 0.006,
          filterHz: padCutoff,
        });
      });
    }

    // 4. Intensity 2: Dramatic octave lead stabs
    if (highTension) {
      for (const note of bar.lead) {
        if (note.step === stepInBar) {
          const hz = midiToHz(note.midi);
          playVoice(audio, dest, {
            type: 'sawtooth',
            freq: hz,
            time,
            dur: 0.21,
            peak: 0.062,
            attack: 0.006,
            filterHz: 2400,
          });
          playVoice(audio, dest, {
            type: 'triangle',
            freq: hz * 2,
            time,
            dur: 0.18,
            peak: 0.032,
            attack: 0.006,
            filterHz: 2800,
          });
        }
      }
    }

    return BATTLE_STEP_SEC;
  };

  const stopScheduler = () => {
    if (schedulerId !== null) {
      clearInterval(schedulerId);
      schedulerId = null;
    }
  };

  const runSchedulerTick = () => {
    if (!shouldSchedule()) {
      stopScheduler();
      return;
    }
    const audio = ctx;
    if (!audio || audio.state === 'closed') {
      stopScheduler();
      return;
    }
    if (!customPipeline && audio.state !== 'running') {
      return;
    }
    const now = audio.currentTime;
    // Protezione anti catch-up burst: se nextStepTime è rimasto indietro, riallinea al presente
    if (nextStepTime < now - 0.05 || nextStepTime === 0) {
      nextStepTime = now + 0.05;
    }
    let guard = 0;
    while (nextStepTime < now + LOOKAHEAD_SEC && guard < 16) {
      guard++;
      if (theme === 'hub-jazz' && jazzBus) {
        const dur = scheduleJazzStep(audio, jazzBus, jazzStep++, nextStepTime);
        nextStepTime += dur;
      } else if (theme === 'battle-tension' && battleBus) {
        const dur = scheduleBattleStep(audio, battleBus, battleStep++, nextStepTime);
        nextStepTime += dur;
      } else {
        break;
      }
    }
  };

  const ensureScheduler = (fromGesture = false) => {
    if (!shouldSchedule()) {
      stopScheduler();
      return;
    }
    const audio = ensureContext(fromGesture);
    if (!audio) return;
    syncMasterBus();
    syncThemeCrossfade();
    if (nextStepTime < audio.currentTime) {
      nextStepTime = audio.currentTime + 0.05;
    }
    runSchedulerTick();
    if (schedulerId === null) {
      schedulerId = setInterval(runSchedulerTick, SCHEDULER_INTERVAL_MS);
      if (schedulerId && typeof schedulerId === 'object' && 'unref' in schedulerId && typeof (schedulerId as { unref?: () => void }).unref === 'function') {
        (schedulerId as { unref: () => void }).unref();
      }
    }
  };

  const handleVisibilityChange = () => {
    if (disposed) return;
    if (isDocHidden()) {
      stopScheduler();
      syncThemeCrossfade(true);
    } else if (ctx) {
      // Zero catch-up burst al rientro nel tab
      nextStepTime = ctx.currentTime + 0.05;
      syncThemeCrossfade(false);
      ensureScheduler(false);
    }
  };

  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  return {
    unlock() {
      if (disposed) return;
      ensureContext(true);
      syncMasterBus();
      syncThemeCrossfade();
      ensureScheduler(true);
    },

    setTheme(nextTheme: MusicTheme, nextIntensity?: MusicIntensity) {
      if (disposed) return;
      const themeChanged = theme !== nextTheme;
      theme = nextTheme;
      if (nextIntensity !== undefined) {
        intensity = nextIntensity;
      }
      if (themeChanged && ctx) {
        nextStepTime = ctx.currentTime + 0.05;
      }
      syncThemeCrossfade();
      if (theme === 'none') {
        stopScheduler();
      } else {
        ensureScheduler(false);
      }
    },

    setIntensity(nextIntensity: MusicIntensity) {
      if (disposed) return;
      intensity = nextIntensity;
    },

    setMuted(nextMuted: boolean) {
      if (disposed) return;
      muted = Boolean(nextMuted);
      syncMasterBus();
      if (muted) {
        stopScheduler();
      } else {
        ensureScheduler(false);
      }
    },

    setVolume(nextVolume: number) {
      if (disposed) return;
      volume = clamp(nextVolume, 0, 1);
      syncMasterBus();
      if (volume <= 0) {
        stopScheduler();
      } else {
        ensureScheduler(false);
      }
    },

    duck(db = -8, holdMs = 300) {
      if (disposed || !ctx || !duckBus) return;
      const now = ctx.currentTime;
      const clampedDb = clamp(db, -30, 0);
      const targetGain = Math.pow(10, clampedDb / 20);
      const holdSec = clamp(holdMs, 20, 4000) / 1000;
      const attackSec = 0.018;
      const releaseSec = 0.36;

      const effectiveGain = now < duckUntilTime ? Math.min(duckCurrentGain, targetGain) : targetGain;
      const holdEnd = Math.max(duckUntilTime, now + attackSec + holdSec);
      duckCurrentGain = effectiveGain;
      duckUntilTime = holdEnd;

      const g = duckBus.gain;
      try {
        const currentVal = Number.isFinite(g.value) ? g.value : 1;
        if (typeof g.cancelScheduledValues === 'function') {
          g.cancelScheduledValues(now);
        }
        g.setValueAtTime(currentVal, now);
        g.linearRampToValueAtTime(effectiveGain, now + attackSec);
        g.setValueAtTime(effectiveGain, holdEnd);
        g.linearRampToValueAtTime(1, holdEnd + releaseSec);
      } catch {
        g.value = effectiveGain;
      }
    },

    setExternalTrackActive(active: boolean) {
      if (disposed) return;
      const next = Boolean(active);
      if (externalActive === next) return;
      externalActive = next;
      if (externalActive) {
        stopScheduler();
        syncThemeCrossfade(false);
      } else {
        if (ctx) {
          nextStepTime = ctx.currentTime + 0.06;
        }
        syncThemeCrossfade(false);
        ensureScheduler(false);
      }
    },

    getState(): MusicEngineState {
      return {
        theme,
        intensity,
        playing: isActuallyPlaying(),
        muted,
        volume,
      };
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      stopScheduler();
      if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      try {
        jazzBus?.disconnect();
        battleBus?.disconnect();
        duckBus?.disconnect();
        musicBus?.disconnect();
        limiter?.disconnect();
        if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
      } catch {
        // ignora
      }
      ctx = null;
      jazzBus = null;
      battleBus = null;
      duckBus = null;
      musicBus = null;
      limiter = null;
      noiseBuf = null;
    },
  };
}

// ── Singleton globale coordinato con audio-prefs e scene overrides ──────────

let sharedMusic: MusicEngine | null = null;
let prefsUnsub: (() => void) | null = null;
let routeDefaultTheme: MusicTheme = 'none';
let sceneOverride: { theme: MusicTheme; intensity?: MusicIntensity } | null = null;
let globalExternalActive = false;

type MusicStateListener = (snapshot: GlobalMusicSnapshot) => void;
const stateListeners = new Set<MusicStateListener>();

function computeEffectiveTarget(): { theme: MusicTheme; intensity: MusicIntensity } {
  if (sceneOverride) {
    return {
      theme: sceneOverride.theme,
      intensity: sceneOverride.intensity ?? 1,
    };
  }
  return {
    theme: routeDefaultTheme,
    intensity: 1,
  };
}

function buildSnapshot(): GlobalMusicSnapshot {
  const prefs = getAudioPrefs();
  const target = computeEffectiveTarget();
  if (sharedMusic) {
    return {
      ...sharedMusic.getState(),
      externalActive: globalExternalActive,
    };
  }
  return {
    theme: target.theme,
    intensity: target.intensity,
    playing: false,
    muted: prefs.masterMuted || prefs.musicMuted,
    volume: prefs.musicVolume,
    externalActive: globalExternalActive,
  };
}

function emitGlobalMusicState(): void {
  const snap = buildSnapshot();
  stateListeners.forEach((listener) => {
    try {
      listener(snap);
    } catch {
      // ignora
    }
  });
}

function syncEngineWithTarget(): void {
  const engine = getGlobalMusic();
  const target = computeEffectiveTarget();
  engine?.setTheme(target.theme, target.intensity);
  emitGlobalMusicState();
}

export function getGlobalMusic(): MusicEngine | null {
  if (typeof window === 'undefined') return null;
  if (!sharedMusic) {
    const prefs = getAudioPrefs();
    sharedMusic = createMusicEngine({
      initialMuted: prefs.masterMuted || prefs.musicMuted,
      initialVolume: prefs.musicVolume,
    });
    const target = computeEffectiveTarget();
    sharedMusic.setTheme(target.theme, target.intensity);
    if (globalExternalActive) {
      sharedMusic.setExternalTrackActive(true);
    }
    if (!prefsUnsub) {
      prefsUnsub = subscribeAudioPrefs((next) => {
        sharedMusic?.setMuted(next.masterMuted || next.musicMuted);
        sharedMusic?.setVolume(next.musicVolume);
        emitGlobalMusicState();
      });
    }
  }
  return sharedMusic;
}

export function setMusicRouteTheme(theme: MusicTheme): void {
  routeDefaultTheme = theme;
  syncEngineWithTarget();
}

export function setMusicSceneOverride(theme: MusicTheme | null, intensity?: MusicIntensity): void {
  sceneOverride = theme === null ? null : { theme, intensity };
  syncEngineWithTarget();
}

export function duckGlobalMusic(db = -8, holdMs = 300): void {
  getGlobalMusic()?.duck(db, holdMs);
}

export function setExternalAudioActive(active: boolean): void {
  globalExternalActive = Boolean(active);
  getGlobalMusic()?.setExternalTrackActive(globalExternalActive);
  emitGlobalMusicState();
}

export function getGlobalMusicSnapshot(): GlobalMusicSnapshot {
  return buildSnapshot();
}

export function subscribeGlobalMusicState(listener: MusicStateListener): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}
