export interface AudioPrefs {
  masterMuted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number; // 0..1, default 0.42 (comfortable low-enough relaxing jazz level)
  sfxVolume: number;   // 0..1, default 0.86 (punchy Fire Force SFX)
}

const AUDIO_PREFS_STORAGE_KEY = 'cga-audio-prefs-v1';
const LEGACY_SFX_MUTE_KEY = 'cga-global-sfx-muted-v1';

const DEFAULT_AUDIO_PREFS: AudioPrefs = {
  masterMuted: false,
  musicMuted: false,
  sfxMuted: false,
  musicVolume: 0.42,
  sfxVolume: 0.86,
};

type AudioPrefsListener = (prefs: AudioPrefs) => void;

const listeners = new Set<AudioPrefsListener>();
let cachedPrefs: AudioPrefs | null = null;
let lastObservedRaw: string | null | undefined = undefined;

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, value));
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  try {
    const g = globalThis as { localStorage?: Storage };
    if (g && g.localStorage) {
      return g.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizePrefs(raw: Partial<AudioPrefs> | null | undefined, base: AudioPrefs = DEFAULT_AUDIO_PREFS): AudioPrefs {
  return {
    masterMuted: typeof raw?.masterMuted === 'boolean' ? raw.masterMuted : base.masterMuted,
    musicMuted: typeof raw?.musicMuted === 'boolean' ? raw.musicMuted : base.musicMuted,
    sfxMuted: typeof raw?.sfxMuted === 'boolean' ? raw.sfxMuted : base.sfxMuted,
    musicVolume: clampVolume(raw?.musicVolume, base.musicVolume),
    sfxVolume: clampVolume(raw?.sfxVolume, base.sfxVolume),
  };
}

function readFromStorage(): AudioPrefs {
  const storage = getStorage();
  if (!storage) {
    return cachedPrefs ? { ...cachedPrefs } : { ...DEFAULT_AUDIO_PREFS };
  }
  try {
    const raw = storage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (cachedPrefs !== null && raw === lastObservedRaw) {
      return { ...cachedPrefs };
    }
    lastObservedRaw = raw;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
      cachedPrefs = sanitizePrefs(parsed, DEFAULT_AUDIO_PREFS);
      return { ...cachedPrefs };
    }
    const legacyMuted = storage.getItem(LEGACY_SFX_MUTE_KEY) === '1';
    cachedPrefs = {
      ...DEFAULT_AUDIO_PREFS,
      sfxMuted: legacyMuted,
    };
    return { ...cachedPrefs };
  } catch {
    cachedPrefs = cachedPrefs ? { ...cachedPrefs } : { ...DEFAULT_AUDIO_PREFS };
    return { ...cachedPrefs };
  }
}

function writeToStorage(prefs: AudioPrefs): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const serialized = JSON.stringify(prefs);
    storage.setItem(AUDIO_PREFS_STORAGE_KEY, serialized);
    lastObservedRaw = serialized;
  } catch {
    // Ignora errori di storage (SSR, quota, modalità privata restrittiva)
  }
  try {
    const legacyFlag = prefs.masterMuted || prefs.sfxMuted ? '1' : '0';
    storage.setItem(LEGACY_SFX_MUTE_KEY, legacyFlag);
  } catch {
    // Ignora errori di storage
  }
}

export function getAudioPrefs(): AudioPrefs {
  return readFromStorage();
}

export function setAudioPrefs(patch: Partial<AudioPrefs>): AudioPrefs {
  const current = readFromStorage();
  const next = sanitizePrefs(patch, current);
  cachedPrefs = next;
  writeToStorage(next);
  const snapshot = { ...next };
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // Un listener difettoso non deve bloccare gli altri
    }
  });
  return snapshot;
}

export function subscribeAudioPrefs(listener: (prefs: AudioPrefs) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function toggleMasterMute(): AudioPrefs {
  const current = getAudioPrefs();
  return setAudioPrefs({ masterMuted: !current.masterMuted });
}
