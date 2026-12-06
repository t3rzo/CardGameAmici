import { COMBAT_SOUNDS } from './game-sounds';

const sharedBattleCues = {
  'battle-hit': COMBAT_SOUNDS.hit,
  'battle-skill': COMBAT_SOUNDS.skill,
  'battle-victory': COMBAT_SOUNDS.victory,
  'battle-defeat': COMBAT_SOUNDS.defeat,
} as const;

export type UgoCue = 'normal' | 'critical' | 'dice-positive' | 'dice-negative' | 'dice-six' | 'rapidity' | 'domain' | 'domain-impact' | 'slot-spin' | 'slot-stop' | 'slot-pair' | 'slot-miss' | 'jackpot' | 'regen' | 'coin' | 'heads' | 'tails' | 'death' | 'opening-failed' | keyof typeof sharedBattleCues;
type MusicMode = 'domain' | 'jackpot';
interface UgoAudioOptions {
  createContext?: () => AudioContext | null;
  load?: (context: AudioContext, src: string, signal: AbortSignal) => Promise<AudioBuffer>;
  visibility?: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
  now?: () => number;
}
const durations: Readonly<Record<UgoCue, number>> = {
  normal: .35, critical: .6, 'dice-positive': .45, 'dice-negative': .45, 'dice-six': .45,
  rapidity: .22, domain: 2.5, 'domain-impact': 1.1, 'slot-spin': 3, 'slot-stop': .2, 'slot-pair': .3,
  'slot-miss': .3, jackpot: 3, regen: .25, coin: .45, heads: .65, tails: .55,
  death: 1.4, 'opening-failed': .3,
  'battle-hit': sharedBattleCues['battle-hit'].duration,
  'battle-skill': sharedBattleCues['battle-skill'].duration,
  'battle-victory': sharedBattleCues['battle-victory'].duration,
  'battle-defeat': sharedBattleCues['battle-defeat'].duration,
};
const epsilon = .0001;
const gainDb = (db: number) => 10 ** (db / 20);
interface Voice {
  source: AudioBufferSourceNode; gain: GainNode; start: number; end: number; priority: number;
  baseGain: number; naturalEnd: number; fade?: { start: number; from: number; target: number };
}

/** An isolated, predecoded Ugo mixer. Effects never wait for downloads; hidden pages freeze its clock. */
export function createUgoAudio(options: UgoAudioOptions = {}) {
  const visibility = options.visibility ?? (typeof document === 'undefined' ? undefined : document);
  const clock = options.now ?? (() => performance.now());
  const customPipeline = Boolean(options.load || options.createContext);
  const createContext = options.createContext ?? (() => {
    if (typeof window === 'undefined') return null;
    const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Constructor ? new Constructor() : null;
  });
  const load = options.load ?? (async (context: AudioContext, src: string, signal: AbortSignal) => {
    const response = await fetch(src, { cache: 'force-cache', signal });
    if (!response.ok) throw new Error('Audio Ugo non disponibile');
    return context.decodeAudioData(await response.arrayBuffer());
  });
  const abort = new AbortController(), buffers = new Map<string, AudioBuffer>(), rawBuffers = new Map<string, ArrayBuffer>(), decoding = new Set<string>(), voices = new Set<Voice>();
  let context: AudioContext | null = null, master: GainNode | null = null, musicBus: GainNode | null = null;
  let foreground: Voice | null = null, reels: Voice | null = null, music: Voice | null = null;
  let mode: MusicMode | null = null, playingMode: MusicMode | null = null;
  let disposed = false, loading = false, unlocked = false, muted = false, volume = .5, generation = 0;
  let transition: Promise<void> | null = null;
  let duckEnvelope: { level: number; attackEnd: number; holdUntil: number; release: number; end: number } | null = null;
  const visible = () => visibility?.visibilityState !== 'hidden';
  const setMaster = () => { if (master) master.gain.value = muted ? 0 : volume; };
  const available = () => {
    if (disposed) return null;
    try {
      if (!context) {
        context = createContext();
        if (context) {
          master = context.createGain(); master.connect(context.destination); setMaster();
          musicBus = context.createGain(); musicBus.gain.value = 1; musicBus.connect(master);
        }
      }
      return context?.state === 'closed' ? null : context;
    } catch { return null; }
  };
  const hold = (parameter: AudioParam, time: number, trackedValue?: number) => {
    if (typeof parameter.cancelAndHoldAtTime === 'function') parameter.cancelAndHoldAtTime(time);
    else { const value = Math.max(epsilon, trackedValue ?? parameter.value); parameter.cancelScheduledValues(time); parameter.setValueAtTime(value, time); }
  };
  const voiceLevelAt = (voice: Voice, time: number) => {
    const interpolate = (from: number, to: number, progress: number) => from * (to / from) ** Math.max(0, Math.min(1, progress));
    if (voice.fade && time >= voice.fade.start) {
      const elapsed = time - voice.fade.start;
      return elapsed <= .06 ? interpolate(voice.fade.from, voice.fade.target, elapsed / .06)
        : interpolate(voice.fade.target, epsilon, (elapsed - .06) / .02);
    }
    return time > voice.naturalEnd - .012 ? interpolate(voice.baseGain, epsilon, (time - voice.naturalEnd + .012) / .012) : voice.baseGain;
  };
  const fade = (voice: Voice | null, immediate = false, at?: number) => {
    if (!voice || !context) return;
    const time = at ?? context.currentTime;
    if (voice.end <= time) return;
    try {
      if (immediate || voice.start > time) { voice.source.stop(time); voice.end = time; }
      else {
        const from = Math.max(epsilon, voiceLevelAt(voice, time));
        const target = Math.max(epsilon, from * gainDb(-18));
        hold(voice.gain.gain, time, from);
        voice.gain.gain.exponentialRampToValueAtTime(target, time + .06);
        voice.gain.gain.exponentialRampToValueAtTime(epsilon, time + .08);
        voice.fade = { start: time, from, target };
        voice.end = Math.min(voice.end, time + .08);
        voice.source.stop(voice.end);
      }
    } catch { /* A naturally ended voice is already silent. */ }
  };
  const makeVoice = (buffer: AudioBuffer, start: number, duration: number, priority: number, isMusic = false) => {
    if (!context || !master || !musicBus) return null;
    const source = context.createBufferSource(), gain = context.createGain();
    const end = isMusic ? Infinity : start + Math.min(duration, buffer.duration);
    const voice: Voice = { source, gain, start, end, naturalEnd: end, priority, baseGain: isMusic ? .38 : 1 };
    source.buffer = buffer; source.connect(gain); gain.connect(isMusic ? musicBus : master);
    gain.gain.setValueAtTime(isMusic ? .38 : 1, start);
    if (isMusic) { source.loop = true; source.loopEnd = Math.min(buffer.duration, 25.6); }
    source.onended = () => {
      source.disconnect(); gain.disconnect(); voices.delete(voice);
      if (foreground === voice) foreground = null;
      if (reels === voice) reels = null;
      if (music === voice) { music = null; playingMode = null; }
    };
    voices.add(voice); source.start(start);
    if (!isMusic) {
      // The last few milliseconds are always click-free, including browser decoding padding.
      gain.gain.setValueAtTime(1, Math.max(start, end - .012));
      gain.gain.exponentialRampToValueAtTime(epsilon, end);
      source.stop(end);
    }
    return voice;
  };
  const syncMusic = () => {
    if (disposed || !mode || music || !context || context.state !== 'running' || !visible() || !unlocked) return;
    const buffer = buffers.get(`${mode}-music`);
    if (!buffer) return;
    try { music = makeVoice(buffer, context.currentTime, Infinity, 0, true); playingMode = mode; } catch { /* Audio remains optional. */ }
  };
  // Call resume synchronously from unlock's gesture; serialize later visibility changes.
  const reconcile = () => {
    const audio = context;
    if (!audio || transition || disposed || audio.state === 'closed') return;
    const running = unlocked && visible();
    if (running === (audio.state === 'running')) { if (running) syncMusic(); return; }
    let request: Promise<void>;
    try { request = running ? audio.resume() : audio.suspend(); } catch { return; }
    transition = request;
    void request.catch(() => undefined).finally(() => {
      if (transition !== request) return;
      transition = null;
      if (disposed) return;
      // Retry only when the desired state changed while an operation was in flight.
      if (running !== (unlocked && visible())) reconcile();
      else if (audio.state === 'running') syncMusic();
    });
  };
  const onVisibility = () => { generation++; reconcile(); };
  visibility?.addEventListener('visibilitychange', onVisibility);
  const cutTail = () => {
    generation++;
    for (const voice of voices) if (voice.priority > 0) fade(voice);
    foreground = null;
  };
  const duck = (cue: UgoCue, start: number) => {
    if (!musicBus) return;
    let depth = -6, attack = 0, holdSeconds = 0, release = .1;
    if (cue.startsWith('dice-')) { attack = .05; holdSeconds = .45; release = .3; }
    else if (cue === 'coin') { depth = -10; attack = .04; holdSeconds = .45; release = .4; }
    else if (cue === 'domain-impact') { depth = -12; attack = .015; holdSeconds = .28; release = .45; }
    else if (cue === 'jackpot') { depth = -18; attack = .01; holdSeconds = durations.jackpot; release = .5; }
    else if (cue !== 'normal' && cue !== 'critical') return;
    const previous = duckEnvelope && duckEnvelope.end > start ? duckEnvelope : null;
    const requestedLevel = gainDb(depth);
    const level = Math.min(requestedLevel, previous?.level ?? 1);
    const attackEnd = previous && previous.level <= requestedLevel && start <= previous.holdUntil
      ? Math.max(start, previous.attackEnd) : start + attack;
    const holdUntil = Math.max(start + Math.max(attack, holdSeconds), previous?.holdUntil ?? start);
    release = Math.max(release, previous?.release ?? 0);
    duckEnvelope = { level, attackEnd, holdUntil, release, end: holdUntil + release };
    // Holding the actual automated value avoids a step when the next cue is delayed.
    // A weaker overlapping cue cannot shorten an existing die/coin envelope.
    hold(musicBus.gain, start);
    musicBus.gain.exponentialRampToValueAtTime(level, attackEnd);
    musicBus.gain.setValueAtTime(level, holdUntil);
    musicBus.gain.exponentialRampToValueAtTime(1, holdUntil + release);
  };
  const decodePending = (audio: AudioContext) => {
    for (const [key, raw] of rawBuffers.entries()) {
      if (buffers.has(key) || decoding.has(key)) continue;
      decoding.add(key);
      void audio.decodeAudioData(raw.slice(0)).then(buffer => {
        if (disposed) return;
        buffers.set(key, buffer);
        rawBuffers.delete(key);
        if (key === `${mode}-music`) syncMusic();
      }).catch(() => undefined).finally(() => { decoding.delete(key); });
    }
  };
  return {
    preload() {
      if (disposed || loading) return;
      if (customPipeline) {
        const audio = available();
        if (!audio) return;
        loading = true;
        for (const key of [...Object.keys(durations), 'domain-music', 'jackpot-music']) {
          const src = sharedBattleCues[key as keyof typeof sharedBattleCues]?.src ?? `/audio/ugo/${key}.mp3`;
          void Promise.resolve().then(() => load(audio, src, abort.signal)).then(buffer => {
            if (disposed) return;
            buffers.set(key, buffer);
            if (key === `${mode}-music`) syncMusic();
          }).catch(() => undefined);
        }
        return;
      }
      // Browser runtime: prefetch raw bytes without instantiating AudioContext before user gesture.
      loading = true;
      for (const key of [...Object.keys(durations), 'domain-music', 'jackpot-music']) {
        const src = sharedBattleCues[key as keyof typeof sharedBattleCues]?.src ?? `/audio/ugo/${key}.mp3`;
        void fetch(src, { cache: 'force-cache', signal: abort.signal })
          .then(response => {
            if (!response.ok) throw new Error('Audio Ugo non disponibile');
            return response.arrayBuffer();
          })
          .then(raw => {
            if (disposed) return;
            rawBuffers.set(key, raw);
            if (context && context.state !== 'closed') decodePending(context);
          })
          .catch(() => undefined);
      }
    },
    unlock() {
      const audio = available();
      if (!audio) return;
      if (!customPipeline) decodePending(audio);
      unlocked = true;
      reconcile();
    },
    play(cue: UgoCue, delayMs = 0) {
      const audio = customPipeline ? available() : (context && context.state !== 'closed' ? context : null);
      const buffer = buffers.get(cue);
      if (!audio || !buffer || disposed || muted || volume === 0 || !visible() || !unlocked) return;
      const version = generation, requested = clock();
      const start = () => {
        if (disposed || muted || volume === 0 || !visible() || version !== generation || audio.state !== 'running' || clock() - requested > 180) return;
        const at = audio.currentTime + (Number.isFinite(delayMs) ? Math.max(0, delayMs) / 1000 : 0);
        const priority = cue === 'death' ? 3 : ['heads', 'tails', 'jackpot', 'domain-impact', 'battle-victory', 'battle-defeat'].includes(cue) ? 2 : 1;
        if (foreground && foreground.end > audio.currentTime && foreground.priority > priority) return;
        if (cue === 'slot-spin') {
          fade(reels);
          try { reels = makeVoice(buffer, at, durations[cue], 0); } catch { /* Drop an unavailable reel sample. */ }
          return;
        }
        if (['slot-pair', 'slot-miss', 'jackpot', 'heads', 'death', 'battle-victory', 'battle-defeat'].includes(cue)) { fade(reels); reels = null; }
        if (priority > 1) for (const voice of voices) if (voice.priority > 0) fade(voice, false, at);
        // A delayed clack must not truncate another already scheduled reel stop.
        if (foreground && foreground.start <= at && foreground.end > at) {
          if (priority <= 1) fade(foreground, false, at);
        }
        try { foreground = makeVoice(buffer, at, durations[cue], priority); duck(cue, at); } catch { /* Drop this optional effect. */ }
      };
      if (audio.state === 'running') start();
      else if (transition) void transition.then(start).catch(() => undefined);
    },
    setMusic(next: MusicMode | null) {
      if (disposed) return;
      mode = next;
      if (playingMode !== next) { fade(music); music = null; playingMode = null; }
      syncMusic();
    },
    cutTail,
    setVolume(value: number) { volume = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0; setMaster(); },
    setMuted(value: boolean) {
      muted = value; setMaster();
      if (value) { generation++; for (const voice of voices) if (voice !== music) fade(voice, true); foreground = null; reels = null; }
    },
    dispose() {
      if (disposed) return;
      disposed = true; generation++; abort.abort();
      visibility?.removeEventListener('visibilitychange', onVisibility);
      for (const voice of voices) { fade(voice, true); voice.source.disconnect(); voice.gain.disconnect(); }
      voices.clear(); buffers.clear(); rawBuffers.clear(); decoding.clear(); master?.disconnect(); musicBus?.disconnect();
      const closingContext = context;
      const close = () => {
        try { if (closingContext && closingContext.state !== 'closed') void closingContext.close().catch(() => undefined); } catch { /* Optional API. */ }
      };
      if (transition) void transition.then(close, close);
      else close();
      foreground = reels = music = null; context = null; master = musicBus = null;
    },
  };
}
