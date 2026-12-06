export interface SoundCue { src: string; duration: number }
interface AudioOptions {
  createContext?: () => AudioContext | null;
  load?: (context: AudioContext, src: string, signal: AbortSignal) => Promise<AudioBuffer>;
  now?: () => number;
}

/** Campioni per scena: la rete precarica soltanto, senza avviare mai suoni in ritardo. */
export function createSceneAudio<K extends string>(cues: Readonly<Record<K, SoundCue>>, options: AudioOptions = {}) {
  const now = options.now ?? (() => performance.now());
  const customPipeline = Boolean(options.load || options.createContext);
  const createContext = options.createContext ?? (() => {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    return Ctor ? new Ctor() : null;
  });
  const load = options.load ?? (async (context: AudioContext, src: string, signal: AbortSignal) => {
    const response = await fetch(src, { cache: 'force-cache', signal });
    if (!response.ok) throw new Error('Effetto sonoro non disponibile');
    return context.decodeAudioData(await response.arrayBuffer());
  });
  const abort = new AbortController();
  const buffers = new Map<K, AudioBuffer>();
  const rawBuffers = new Map<K, ArrayBuffer>();
  const decoding = new Set<K>();
  let context: AudioContext | null = null, bus: GainNode | null = null;
  let active: AudioBufferSourceNode | null = null;
  let pendingResume: Promise<void> | null = null;
  let disposed = false, loading = false, muted = false, volume = .5, generation = 0;
  const updateVolume = () => { if (bus) bus.gain.value = muted ? 0 : volume; };
  const available = () => {
    if (disposed) return null;
    try {
      if (!context) {
        context = createContext();
        if (context) { bus = context.createGain(); updateVolume(); bus.connect(context.destination); }
      }
      return context?.state === 'closed' ? null : context;
    } catch { return null; }
  };
  const decodePending = (audio: AudioContext) => {
    for (const [key, raw] of rawBuffers.entries()) {
      if (buffers.has(key) || decoding.has(key)) continue;
      decoding.add(key);
      void audio.decodeAudioData(raw.slice(0)).then(buffer => {
        if (!disposed) {
          buffers.set(key, buffer);
          rawBuffers.delete(key);
        }
      }).catch(() => undefined).finally(() => { decoding.delete(key); });
    }
  };
  const stop = () => {
    generation++;
    if (active) {
      try { active.stop(); } catch { /* già terminato */ }
      active.disconnect(); active = null;
    }
  };
  const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
  const onVisibility = () => { if (!visible()) stop(); };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  return {
    preload() {
      if (disposed || loading) return;
      if (customPipeline) {
        const audio = available();
        if (!audio) return;
        loading = true;
        for (const key of Object.keys(cues) as K[]) {
          void Promise.resolve().then(() => load(audio, cues[key].src, abort.signal)).then(buffer => {
            if (!disposed) buffers.set(key, buffer);
          }).catch(() => undefined);
        }
        return;
      }
      // Nel browser precarica solo i byte HTTP senza creare AudioContext prima del primo gesto utente.
      loading = true;
      for (const key of Object.keys(cues) as K[]) {
        void fetch(cues[key].src, { cache: 'force-cache', signal: abort.signal })
          .then(response => {
            if (!response.ok) throw new Error('Effetto sonoro non disponibile');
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
      if (audio.state === 'running' || pendingResume) return;
      try {
        const request = audio.resume();
        pendingResume = request;
        void request.catch(() => undefined).finally(() => { if (pendingResume === request) pendingResume = null; });
      } catch { /* audio opzionale */ }
    },
    play(key: K) {
      stop();
      const audio = customPipeline ? available() : (context && context.state !== 'closed' ? context : null);
      const buffer = buffers.get(key);
      if (!audio || !buffer || muted || volume === 0 || !visible()) return;
      const version = generation, requested = now();
      const start = () => {
        if (disposed || version !== generation || muted || volume === 0 || !visible() || audio.state !== 'running' || now() - requested > 180) return;
        try {
          const source = audio.createBufferSource(); source.buffer = buffer;
          source.connect(bus!); active = source;
          source.onended = () => { source.disconnect(); if (active === source) active = null; };
          source.start(audio.currentTime); source.stop(audio.currentTime + cues[key].duration);
        } catch { stop(); }
      };
      if (audio.state === 'running') start();
      else if (pendingResume) void pendingResume.then(start).catch(() => undefined);
    },
    stop,
    setVolume(value: number) { volume = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0; updateVolume(); },
    setMuted(value: boolean) { muted = value; updateVolume(); if (value) stop(); },
    dispose() {
      if (disposed) return;
      disposed = true; stop(); abort.abort(); buffers.clear(); rawBuffers.clear(); decoding.clear(); bus?.disconnect();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      try { if (context && context.state !== 'closed') void context.close().catch(() => undefined); } catch { /* API opzionale */ }
      context = null; bus = null;
    },
  };
}
