import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { playGlitchSound } from '../lib/fx';

function deferred() {
  let resolve = () => {};
  const promise = new Promise<void>((done) => { resolve = done; });
  return { promise, resolve };
}
const flush = () => new Promise<void>((done) => setImmediate(done));

function audioEnvironment(t: TestContext, initial: 'running' | 'suspended' | 'interrupted' = 'running') {
  const contexts: FakeContext[] = [];
  const config = { constructorFails: false, nodesFail: false };
  class FakeContext {
    state: 'running' | 'suspended' | 'interrupted' | 'closed' = initial;
    currentTime = 12;
    destination = {};
    resumeCalls = 0;
    tones: Array<{ type: string; frequencies: Array<[number, number]>; starts: number[]; stops: number[] }> = [];
    gains: Array<{ gain: { value: number }; connect: (target: unknown) => void }> = [];
    resumeImpl = () => { this.state = 'running'; return Promise.resolve(); };
    constructor() {
      if (config.constructorFails) throw new Error('Audio non disponibile');
      contexts.push(this);
    }
    resume() { this.resumeCalls++; return this.resumeImpl(); }
    createOscillator() {
      if (config.nodesFail) throw new Error('Creazione nodo fallita');
      const tone = { type: '', frequencies: [] as Array<[number, number]>, starts: [] as number[], stops: [] as number[] };
      this.tones.push(tone);
      return Object.assign(tone, {
        frequency: { setValueAtTime: (value: number, time: number) => tone.frequencies.push([value, time]) },
        connect: (_target: unknown) => {},
        start: (time: number) => tone.starts.push(time),
        stop: (time: number) => tone.stops.push(time),
      });
    }
    createGain() {
      const gain = { gain: { value: 0 }, connect: (_target: unknown) => {} };
      this.gains.push(gain);
      return gain;
    }
  }
  const activation: { isActive: boolean } = { isActive: true };
  const browser: { AudioContext?: typeof FakeContext; webkitAudioContext?: typeof FakeContext; navigator: { userActivation?: typeof activation } } = {
    AudioContext: FakeContext, navigator: { userActivation: activation },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: browser });
  t.after(() => {
    for (const ctx of contexts) ctx.state = 'closed';
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  return { contexts, browser, config, activation, FakeContext };
}

test('A2: contesto già attivo riutilizzato senza resume, timbri e durata degli effetti conservati', (t) => {
  const env = audioEnvironment(t);
  playGlitchSound();
  playGlitchSound();
  playGlitchSound();
  playGlitchSound();
  playGlitchSound();
  assert.equal(env.contexts.length, 1);
  const ctx = env.contexts[0];
  assert.equal(ctx.resumeCalls, 0);
  assert.deepEqual(ctx.tones.map((tone) => tone.type), ['sawtooth', 'sawtooth', 'sawtooth', 'sawtooth', 'sawtooth']);
  assert.deepEqual(ctx.tones[0].frequencies.map(([value]) => value), [400, 1200, 300, 900, 150, 800]);
  assert.deepEqual(ctx.tones.map((tone) => tone.starts), [[12], [12], [12], [12], [12]]);
  assert.deepEqual(ctx.tones.map((tone) => tone.stops), [[12.3], [12.3], [12.3], [12.3], [12.3]]);
  assert.deepEqual(ctx.gains.map((gain) => gain.gain.value), [0.2, 0.2, 0.2, 0.2, 0.2]);
});

test('A2: primo glitch da timer sospeso, primo attacco da gesto riprende lo stesso contesto senza suoni arretrati', async (t) => {
  const env = audioEnvironment(t, 'suspended');
  env.activation.isActive = false;
  playGlitchSound();
  const ctx = env.contexts[0];
  assert.equal(ctx.resumeCalls, 0);
  assert.equal(ctx.tones.length, 0);
  env.activation.isActive = true;
  assert.equal(playGlitchSound(), undefined, 'il gioco non aspetta il dispositivo audio');
  assert.equal(ctx.resumeCalls, 1, 'resume viene invocato durante il gesto');
  assert.equal(ctx.tones.length, 0, 'nessuna programmazione prima della risoluzione');
  await flush();
  assert.equal(env.contexts.length, 1);
  assert.equal(ctx.tones.length, 1);
  assert.deepEqual(ctx.tones[0].frequencies.map(([value]) => value), [400, 1200, 300, 900, 150, 800]);
});

test('A2: suono programmato con il tempo corrente dopo una ripresa asincrona', async (t) => {
  const env = audioEnvironment(t);
  playGlitchSound();
  const ctx = env.contexts[0];
  ctx.state = 'suspended';
  const pending = deferred();
  ctx.resumeImpl = () => pending.promise;
  playGlitchSound();
  assert.equal(ctx.tones.length, 1);
  ctx.currentTime = 20;
  ctx.state = 'running';
  pending.resolve();
  await flush();
  assert.deepEqual(ctx.tones[1].starts, [20]);
  assert.deepEqual(ctx.tones[1].stops, [20.3]);
  ctx.state = 'suspended';
  ctx.resumeImpl = () => { ctx.state = 'running'; return Promise.resolve(); };
  playGlitchSound();
  await flush();
  assert.equal(ctx.resumeCalls, 2, 'anche una sospensione successiva viene recuperata');
});

test('A2: stato interrupted ripreso prima di emettere il suono', async (t) => {
  const env = audioEnvironment(t, 'interrupted');
  playGlitchSound();
  await flush();
  assert.equal(env.contexts[0].resumeCalls, 1);
  assert.equal(env.contexts[0].tones.length, 1);
});

test('A2: resume rifiutato gestito senza errori non intercettati, tentativo successivo consentito', async (t) => {
  const env = audioEnvironment(t, 'suspended');
  env.activation.isActive = false;
  playGlitchSound();
  const ctx = env.contexts[0];
  env.activation.isActive = true;
  ctx.resumeImpl = () => Promise.reject(new Error('Ripresa negata'));
  assert.doesNotThrow(() => playGlitchSound());
  await flush();
  assert.equal(ctx.tones.length, 0);
  ctx.resumeImpl = () => { ctx.state = 'running'; return Promise.resolve(); };
  playGlitchSound();
  await flush();
  assert.equal(ctx.resumeCalls, 2);
  assert.equal(ctx.tones.length, 1);
});

test('A2: resume risolto ma contesto ancora sospeso, nessun nodo accodato', async (t) => {
  const env = audioEnvironment(t, 'suspended');
  env.activation.isActive = false;
  playGlitchSound();
  env.activation.isActive = true;
  env.contexts[0].resumeImpl = () => Promise.resolve();
  playGlitchSound();
  await flush();
  assert.equal(env.contexts[0].tones.length, 0);
});

test('A2: più richieste durante la ripresa non riproducono vecchi effetti in ritardo', async (t) => {
  const env = audioEnvironment(t, 'suspended');
  env.activation.isActive = false;
  playGlitchSound();
  const ctx = env.contexts[0];
  env.activation.isActive = true;
  const pending = deferred();
  ctx.resumeImpl = () => pending.promise;
  playGlitchSound();
  playGlitchSound();
  ctx.state = 'running';
  pending.resolve();
  await flush();
  assert.equal(ctx.tones.length, 1);
  assert.deepEqual(ctx.tones[0].frequencies.map(([value]) => value), [400, 1200, 300, 900, 150, 800]);
});

test('A2: contesto chiuso ricreato, callback del contesto precedente ignorata', async (t) => {
  const env = audioEnvironment(t, 'suspended');
  env.activation.isActive = false;
  playGlitchSound();
  const old = env.contexts[0];
  const pending = deferred();
  old.resumeImpl = () => pending.promise;
  env.activation.isActive = true;
  playGlitchSound();
  old.state = 'closed';
  playGlitchSound();
  pending.resolve();
  await flush();
  assert.equal(env.contexts.length, 2);
  assert.equal(old.tones.length, 0);
  assert.equal(env.contexts[1].tones.length, 1);
});

test('A2: costruttore e nodi falliti non bloccano il gioco e restano ritentabili', (t) => {
  const env = audioEnvironment(t);
  env.config.constructorFails = true;
  assert.doesNotThrow(() => playGlitchSound());
  env.config.constructorFails = false;
  env.config.nodesFail = true;
  assert.doesNotThrow(() => playGlitchSound());
  env.config.nodesFail = false;
  playGlitchSound();
  assert.equal(env.contexts[0].tones.length, 1);
});

test('A2: API assente tollerata e costruttore webkit supportato', (t) => {
  const env = audioEnvironment(t);
  env.browser.AudioContext = undefined;
  assert.doesNotThrow(() => playGlitchSound());
  assert.equal(env.contexts.length, 0);
  env.browser.webkitAudioContext = env.FakeContext;
  playGlitchSound();
  assert.equal(env.contexts[0].tones.length, 1);
});

test('A2: browser senza userActivation può riprendere il contesto dal gesto', async (t) => {
  const env = audioEnvironment(t, 'suspended');
  env.browser.navigator.userActivation = undefined;
  playGlitchSound();
  await flush();
  assert.equal(env.contexts[0].resumeCalls, 1);
  assert.equal(env.contexts[0].tones.length, 1);
});
