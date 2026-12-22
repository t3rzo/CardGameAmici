import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getAudioPrefs,
  setAudioPrefs,
  subscribeAudioPrefs,
  toggleMasterMute,
  type AudioPrefs,
} from '../lib/audio/audio-prefs';
import { createMusicEngine } from '../lib/audio/music-engine';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

interface MockGainRecord {
  value: number;
  targets: Array<{ target: number; time: number; tc?: number }>;
  ramps: Array<{ value: number; time: number }>;
  cancelCount: number;
}

function createMockMusicContext() {
  const gains: MockGainRecord[] = [];
  const oscCalls: Array<{ type: OscillatorType; startHz: number; time: number }> = [];
  const noiseCalls: Array<{ time: number }> = [];
  let compressorCreated = 0;
  let closed = 0;
  let currentTime = 5;

  const makeParam = (rec?: MockGainRecord) => ({
    get value() {
      return rec ? rec.value : 0;
    },
    set value(v: number) {
      if (rec) rec.value = v;
    },
    setValueAtTime(v: number, time = 0) {
      if (rec) {
        rec.value = v;
        rec.targets.push({ target: v, time });
      }
    },
    linearRampToValueAtTime(v: number, time = 0) {
      if (rec) {
        rec.value = v;
        rec.ramps.push({ value: v, time });
      }
    },
    exponentialRampToValueAtTime(v: number, time = 0) {
      if (rec) {
        rec.value = v;
        rec.ramps.push({ value: v, time });
      }
    },
    setTargetAtTime(v: number, time = 0, tc = 0) {
      if (rec) {
        rec.value = v;
        rec.targets.push({ target: v, time, tc });
      }
    },
    cancelScheduledValues() {
      if (rec) rec.cancelCount++;
    },
  });

  const ctx = {
    state: 'running' as AudioContextState,
    get currentTime() {
      return currentTime;
    },
    sampleRate: 44100,
    destination: {},
    createGain() {
      const rec: MockGainRecord = { value: 1, targets: [], ramps: [], cancelCount: 0 };
      gains.push(rec);
      const gain = makeParam(rec);
      return {
        gain,
        connect() {},
        disconnect() {},
      };
    },
    createDynamicsCompressor() {
      compressorCreated++;
      return {
        threshold: makeParam(),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam(),
        release: makeParam(),
        connect() {},
        disconnect() {},
      };
    },
    createBiquadFilter() {
      return {
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(),
        Q: makeParam(),
        connect() {},
        disconnect() {},
      };
    },
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      return {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start(time = 0) {
          noiseCalls.push({ time });
        },
        stop() {},
      };
    },
    createOscillator() {
      const entry = { type: 'sine' as OscillatorType, startHz: 0, time: 0 };
      const freq = {
        value: 0,
        setValueAtTime(v: number) {
          if (!entry.startHz) entry.startHz = v;
        },
        exponentialRampToValueAtTime() {},
      };
      return {
        get type() {
          return entry.type;
        },
        set type(v: OscillatorType) {
          entry.type = v;
        },
        frequency: freq,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start(time = 0) {
          entry.time = time;
          oscCalls.push(entry);
        },
        stop() {},
      };
    },
    resume() {
      return Promise.resolve();
    },
    close() {
      closed++;
      return Promise.resolve();
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    gains,
    oscCalls,
    noiseCalls,
    setCurrentTime: (t: number) => {
      currentTime = t;
    },
    getCompressorCount: () => compressorCreated,
    getClosed: () => closed,
  };
}

test('audio-prefs: defaults, persistenza localStorage, clamping, sottoscrizioni e mirror legacy', () => {
  const prevStorage = (globalThis as { localStorage?: Storage }).localStorage;
  const storage = createMemoryStorage();
  (globalThis as { localStorage?: Storage }).localStorage = storage;

  try {
    const initial = getAudioPrefs();
    assert.deepEqual(initial, {
      masterMuted: false,
      musicMuted: false,
      sfxMuted: false,
      musicVolume: 0.42,
      sfxVolume: 0.86,
    });

    const received: AudioPrefs[] = [];
    const unsub = subscribeAudioPrefs((p) => received.push(p));

    const updated = setAudioPrefs({ musicVolume: 1.8, sfxVolume: -0.4, musicMuted: true });
    assert.equal(updated.musicVolume, 1, 'musicVolume deve essere clampato a 1');
    assert.equal(updated.sfxVolume, 0, 'sfxVolume deve essere clampato a 0');
    assert.equal(updated.musicMuted, true);
    assert.equal(storage.getItem('cga-global-sfx-muted-v1'), '0');
    assert.equal(received.length, 1);

    const toggled = toggleMasterMute();
    assert.equal(toggled.masterMuted, true);
    assert.equal(storage.getItem('cga-global-sfx-muted-v1'), '1', 'masterMuted deve riflettersi sul flag legacy');

    const persistedRaw = storage.getItem('cga-audio-prefs-v1');
    assert.ok(persistedRaw, 'Le preferenze devono essere salvate sotto cga-audio-prefs-v1');
    assert.equal(JSON.parse(persistedRaw!).masterMuted, true);

    toggleMasterMute();
    assert.equal(storage.getItem('cga-global-sfx-muted-v1'), '0');

    setAudioPrefs({ sfxMuted: true });
    assert.equal(storage.getItem('cga-global-sfx-muted-v1'), '1');

    unsub();
    const countBefore = received.length;
    setAudioPrefs({ musicVolume: 0.42, sfxVolume: 0.86, sfxMuted: false, musicMuted: false, masterMuted: false });
    assert.equal(received.length, countBefore, 'Dopo unsubscribe non deve piu ricevere eventi');
  } finally {
    if (prevStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage = prevStorage;
    }
  }
});

test('music-engine: hub-jazz, battle-tension con intensita, crossfade, ducking e yield traccia esterna', () => {
  const mock = createMockMusicContext();
  const engine = createMusicEngine({
    createContext: () => mock.ctx,
    hasUserActivation: () => true,
    initialVolume: 0.5,
  });

  engine.unlock();
  assert.equal(mock.getCompressorCount(), 1, 'Deve usare limiter master');

  // Bus indices creati in ensureContext: 0=jazzBus, 1=battleBus, 2=duckBus, 3=musicBus
  const jazzBus = mock.gains[0];
  const battleBus = mock.gains[1];
  const duckBus = mock.gains[2];
  const musicBus = mock.gains[3];
  assert.ok(jazzBus && battleBus && duckBus && musicBus, 'Deve creare il grafo bus completo');

  // Attiva hub-jazz
  engine.setTheme('hub-jazz');
  const stateJazz = engine.getState();
  assert.equal(stateJazz.theme, 'hub-jazz');
  assert.equal(stateJazz.playing, true);
  assert.equal(jazzBus.value, 1, 'jazzBus deve salire a 1 su hub-jazz');
  assert.equal(battleBus.value, 0, 'battleBus deve restare a 0 su hub-jazz');
  assert.ok(mock.oscCalls.length >= 4, 'hub-jazz deve schedulare accordi Rhodes e basso walking');
  assert.ok(mock.noiseCalls.length >= 1, 'hub-jazz deve schedulare batteria spazzolata / ride');

  // Ducking NON deve sovrascrivere il volume utente su musicBus
  const userBusGainBeforeDuck = musicBus.value;
  engine.duck(-10, 350);
  assert.equal(musicBus.value, userBusGainBeforeDuck, 'Il ducking non deve mai alterare il musicBus utente');
  assert.ok(duckBus.ramps.length >= 2, 'duckBus deve applicare rampa di attacco e rilascio');
  const dippedRamp = duckBus.ramps[0];
  assert.ok(dippedRamp.value < 0.4, 'duck(-10dB) deve attenuare duckBus');
  assert.equal(duckBus.ramps[duckBus.ramps.length - 1].value, 1, 'duckBus deve tornare a 1 dopo il rilascio');

  // Passaggio fluido a battle-tension (crossfade)
  engine.setTheme('battle-tension', 0);
  assert.equal(jazzBus.value, 0, 'jazzBus deve fare fade-out verso 0');
  assert.equal(battleBus.value, 1, 'battleBus deve fare fade-in verso 1');
  assert.equal(engine.getState().intensity, 0);

  // Escalation intensita 0 -> 1 -> 2 su finestra di 1 battuta:
  // intensita 2 deve produrre piu voci ritmiche/armoniche di intensita 0
  engine.setTheme('battle-tension', 0);
  const int0OscStart = mock.oscCalls.length;
  const int0NoiseStart = mock.noiseCalls.length;
  for (let t = 5.15; t <= 6.8; t += 0.12) {
    mock.setCurrentTime(t);
    engine.setTheme('battle-tension', 0);
  }
  const int0Total = (mock.oscCalls.length - int0OscStart) + (mock.noiseCalls.length - int0NoiseStart);

  engine.setIntensity(2);
  assert.equal(engine.getState().intensity, 2);
  const int2OscStart = mock.oscCalls.length;
  const int2NoiseStart = mock.noiseCalls.length;
  for (let t = 7.0; t <= 8.65; t += 0.12) {
    mock.setCurrentTime(t);
    engine.setTheme('battle-tension', 2);
  }
  const int2Osc = mock.oscCalls.length - int2OscStart;
  const int2Noise = mock.noiseCalls.length - int2NoiseStart;
  const int2Total = int2Osc + int2Noise;
  assert.ok(int2Osc > 0 && int2Noise > 0, 'Intensita 2 deve generare bass/pad/lead e percussioni in sedicesimi');
  assert.ok(int2Total > int0Total, `Intensita 2 (${int2Total}) deve avere piu strati di intensita 0 (${int0Total})`);

  // External track yield (es. voce MP3 carta)
  engine.setExternalTrackActive(true);
  assert.equal(jazzBus.value, 0);
  assert.equal(battleBus.value, 0, 'Con traccia esterna attiva, la musica deve azzerarsi');
  assert.equal(engine.getState().playing, false);

  engine.setExternalTrackActive(false);
  assert.equal(battleBus.value, 1, 'Al termine della traccia esterna, la musica deve riprendere');
  assert.equal(engine.getState().playing, true);

  // Mute / Volume
  engine.setMuted(true);
  assert.equal(musicBus.value, 0);
  assert.equal(engine.getState().playing, false);

  engine.setMuted(false);
  engine.setVolume(0.75);
  assert.ok(musicBus.value > 0);
  assert.equal(engine.getState().volume, 0.75);

  engine.dispose();
  assert.equal(mock.getClosed(), 1);
});

test('music-engine: visibilitychange sospende e riprende senza catch-up burst', () => {
  const listeners = new Map<string, Set<() => void>>();
  let hidden = false;
  const fakeDoc = {
    get hidden() {
      return hidden;
    },
    addEventListener(type: string, fn: () => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) {
      listeners.get(type)?.delete(fn);
    },
  };

  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = fakeDoc;

  try {
    const mock = createMockMusicContext();
    const engine = createMusicEngine({
      createContext: () => mock.ctx,
      hasUserActivation: () => true,
      initialVolume: 0.5,
    });
    engine.unlock();
    engine.setTheme('hub-jazz');
    assert.equal(engine.getState().playing, true);

    // Tab nascosto per 60 secondi
    hidden = true;
    listeners.get('visibilitychange')?.forEach((fn) => fn());
    assert.equal(engine.getState().playing, false);

    mock.setCurrentTime(65);
    const oscBeforeResume = mock.oscCalls.length;
    hidden = false;
    listeners.get('visibilitychange')?.forEach((fn) => fn());
    const spawnedOnResume = mock.oscCalls.length - oscBeforeResume;
    assert.ok(spawnedOnResume < 25, `Nessun catch-up burst al rientro (spawned=${spawnedOnResume})`);

    // Verifica che nei battiti successivi la riproduzione continui regolarmente
    mock.setCurrentTime(65.5);
    engine.setVolume(0.5);
    const spawnedAfterBeat = mock.oscCalls.length - oscBeforeResume;
    assert.ok(spawnedAfterBeat > 0, 'Dopo il rientro deve riprendere a schedulare note sul tempo corrente');

    engine.dispose();
    assert.equal(listeners.get('visibilitychange')?.size ?? 0, 0, 'dispose deve rimuovere il listener visibilitychange');
  } finally {
    if (prevDoc === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  }
});

test('music-engine: degradazione sicura senza AudioContext o con errori del browser', () => {
  const engine = createMusicEngine({
    createContext: () => {
      throw new Error('AudioContext non disponibile');
    },
  });

  assert.doesNotThrow(() => {
    engine.unlock();
    engine.setTheme('hub-jazz');
    engine.setTheme('battle-tension', 2);
    engine.setIntensity(1);
    engine.duck(-10, 300);
    engine.setExternalTrackActive(true);
    engine.setExternalTrackActive(false);
    engine.setMuted(true);
    engine.setVolume(0.5);
    assert.equal(engine.getState().playing, false);
    engine.dispose();
  });
});
