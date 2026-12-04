import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  START_AUDIO_PREF_KEY,
  START_THUD_CONFIG,
  createStartThudEngine,
  hasBrowserUserActivation,
} from '../lib/audio/start-thud';
import { createGameStore } from '../lib/game/store';
import { FakeStorage } from './fakeStorage';

interface MockParam {
  value: number;
  setCalls: Array<[number, number]>;
  linearCalls: Array<[number, number]>;
  expCalls: Array<[number, number]>;
  setValueAtTime(v: number, t: number): void;
  linearRampToValueAtTime(v: number, t: number): void;
  exponentialRampToValueAtTime(v: number, t: number): void;
}

function makeParam(initial = 0): MockParam {
  return {
    value: initial,
    setCalls: [],
    linearCalls: [],
    expCalls: [],
    setValueAtTime(v: number, t: number) {
      this.value = v;
      this.setCalls.push([v, t]);
    },
    linearRampToValueAtTime(v: number, t: number) {
      this.value = v;
      this.linearCalls.push([v, t]);
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      this.value = v;
      this.expCalls.push([v, t]);
    },
  };
}

function makeMockAudioContext(initialState: AudioContextState = 'running') {
  const oscillators: Array<{
    type: OscillatorType;
    frequency: MockParam;
    starts: number[];
    stops: number[];
    onended: (() => void) | null;
  }> = [];
  const gains: Array<{ gain: MockParam }> = [];
  const bufferSources: Array<{ starts: number[]; stops: number[]; onended: (() => void) | null }> = [];
  const filters: Array<{ type: BiquadFilterType; frequency: MockParam; Q: MockParam }> = [];
  const delays: Array<{ delayTime: MockParam }> = [];
  let compressors = 0;
  let resumes = 0;
  let closes = 0;

  const ctx = {
    state: initialState,
    currentTime: 10,
    sampleRate: 44100,
    destination: {},
    createGain() {
      const node = { gain: makeParam(1), connect() {}, disconnect() {} };
      gains.push(node);
      return node;
    },
    createOscillator() {
      const node = {
        type: 'sine' as OscillatorType,
        frequency: makeParam(440),
        starts: [] as number[],
        stops: [] as number[],
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start(t: number) {
          this.starts.push(t);
        },
        stop(t: number) {
          this.stops.push(t);
        },
      };
      oscillators.push(node);
      return node;
    },
    createBuffer(_channels: number, length: number, sampleRate: number) {
      const data = new Float32Array(length);
      return { length, sampleRate, getChannelData: () => data };
    },
    createBufferSource() {
      const node = {
        buffer: null as unknown,
        starts: [] as number[],
        stops: [] as number[],
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start(t: number) {
          this.starts.push(t);
        },
        stop(t: number) {
          this.stops.push(t);
        },
      };
      bufferSources.push(node);
      return node;
    },
    createBiquadFilter() {
      const node = {
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(350),
        Q: makeParam(1),
        connect() {},
        disconnect() {},
      };
      filters.push(node);
      return node;
    },
    createDelay() {
      const node = { delayTime: makeParam(0), connect() {}, disconnect() {} };
      delays.push(node);
      return node;
    },
    createDynamicsCompressor() {
      compressors++;
      return {
        threshold: makeParam(-24),
        knee: makeParam(30),
        ratio: makeParam(12),
        attack: makeParam(0.003),
        release: makeParam(0.25),
        connect() {},
        disconnect() {},
      };
    },
    resume() {
      resumes++;
      ctx.state = 'running';
      return Promise.resolve();
    },
    close() {
      closes++;
      ctx.state = 'closed';
      return Promise.resolve();
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    raw: ctx,
    oscillators,
    gains,
    bufferSources,
    filters,
    delays,
    counts: () => ({ compressors, resumes, closes }),
  };
}

let uiBundle: {
  StartPanel: ComponentType<{ onEnter: () => void }>;
  summarizeSaveForStartPanel: (input: {
    level: number;
    ownedCount: number;
    catalogCount: number;
    fragments: number;
  }) => {
    isNewAdventure: boolean;
    statusLabel: string;
    playCue: string;
    levelLabel: string;
    cardsLabel: string;
    fragmentsLabel: string;
  };
  START_SPARKS: readonly unknown[];
  resolveEntryGateDecision: (input: {
    pathname: string;
    search: string;
    sessionEntered: boolean;
  }) => { view: string; markSession: boolean; redirectTo: string | null };
  isPremiumRoute: (pathname: string) => boolean;
  hasSkipIntroParam: (search: string) => boolean;
  setGame: (game: unknown) => void;
};

before(async () => {
  const bundle = await build({
    stdin: {
      contents: `
        export { default as StartPanel, summarizeSaveForStartPanel, START_SPARKS } from './components/redesign/StartPanel';
        export { resolveEntryGateDecision, isPremiumRoute, hasSkipIntroParam } from './components/redesign/PresentationGate';
        export { setGame } from 'test-game';
      `,
      resolveDir: process.cwd(),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    packages: 'external',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    plugins: [
      {
        name: 'start-panel-test-boundary',
        setup(builder) {
          builder.onLoad({ filter: /[\\/]components[\\/]GameProvider\.tsx$/ }, () => ({
            contents: `export { useGame } from 'test-game';`,
            loader: 'ts',
          }));
          builder.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'router', namespace: 'router' }));
          builder.onLoad({ filter: /.*/, namespace: 'router' }, () => ({
            contents: `export function usePathname(){ return '/'; } export function useRouter(){ return { push(){}, replace(){} }; }`,
            loader: 'js',
          }));
          builder.onResolve({ filter: /^test-game$/ }, () => ({ path: 'game', namespace: 'fixture' }));
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({
            contents: `let current; export function setGame(g){ current = g; } export function useGame(){ return current; }`,
            loader: 'js',
          }));
        },
      },
    ],
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
    createRequire(import.meta.url),
    mod,
    mod.exports,
  );
  uiBundle = mod.exports as typeof uiBundle;
});

test('start-thud: configurazione e sintesi stratificata THUD (120Hz->30Hz, punch, rumore filtrato, coda sala)', async () => {
  assert.equal(START_THUD_CONFIG.subStartHz, 120);
  assert.equal(START_THUD_CONFIG.subEndHz, 30);
  assert.ok(START_THUD_CONFIG.subTailHz < START_THUD_CONFIG.subEndHz);

  const mock = makeMockAudioContext('running');
  const storage = new FakeStorage();
  const engine = createStartThudEngine({
    createContext: () => mock.ctx,
    storage,
    hasUserActivation: () => true,
  });

  // Nessuna scrittura su storage alla semplice inizializzazione.
  assert.equal(storage.getItem(START_AUDIO_PREF_KEY), null);

  const played = await engine.playThud({ delaySec: 0.25 });
  assert.equal(played, true);
  assert.equal(mock.counts().compressors, 1);
  assert.equal(mock.oscillators.length, 2);
  assert.equal(mock.bufferSources.length, 1);
  assert.equal(mock.delays.length, 2);

  // Verifica sweep sub-bass 120Hz -> 30Hz schedulato al tempo t0 + 0.25s
  const sub = mock.oscillators[0];
  assert.equal(sub.type, 'sine');
  assert.equal(sub.frequency.setCalls[0][0], 120);
  assert.equal(sub.frequency.setCalls[0][1], 10.25);
  assert.equal(sub.frequency.expCalls[0][0], 30);

  // Secondo THUD applica leggera variazione di pitch (+/-2.5%)
  await engine.playThud({ fromGesture: true });
  assert.notEqual(mock.oscillators[2].frequency.setCalls[0][0], 120);

  engine.dispose();
  assert.equal(mock.counts().closes, 1);
});

test('start-thud: guardia autoplay senza gesto non crea AudioContext e sblocca al gesto utente', async () => {
  let created = 0;
  const mock = makeMockAudioContext('suspended');
  const engine = createStartThudEngine({
    createContext: () => {
      created++;
      return mock.ctx;
    },
    storage: null,
    hasUserActivation: () => false,
  });

  assert.equal(hasBrowserUserActivation({ userActivation: { hasBeenActive: false } }), false);
  assert.equal(hasBrowserUserActivation({ userActivation: { hasBeenActive: true } }), true);
  assert.equal(hasBrowserUserActivation(null), true);

  // Tentativo automatico senza gesto utente: bloccato in modo pulito senza istanziare AudioContext.
  const autoPlayed = await engine.playThud();
  assert.equal(autoPlayed, false);
  assert.equal(created, 0);
  assert.equal(engine.getState().status, 'blocked');

  // Replay manuale dal gesto utente: crea, sblocca e riproduce il THUD.
  const gesturePlayed = await engine.playThud({ fromGesture: true });
  assert.equal(gesturePlayed, true);
  assert.equal(created, 1);
  assert.equal(engine.getState().status, 'ready');
  assert.equal(engine.getState().unlocked, true);

  engine.dispose();
});

test('start-thud: micro-SFX hover con cooldown, conferma PLAY, mute persistito e sicurezza senza AudioContext', async () => {
  const mock = makeMockAudioContext('running');
  const storage = new FakeStorage();
  let clock = 1000;
  const engine = createStartThudEngine({
    createContext: () => mock.ctx,
    storage,
    now: () => clock,
    hasUserActivation: () => true,
  });

  await engine.unlock();
  assert.equal(engine.playHover(), true);
  assert.equal(engine.playHover(), false); // entro cooldown
  clock += START_THUD_CONFIG.hoverCooldownMs + 5;
  assert.equal(engine.playHover(), true);

  const confirmed = await engine.playConfirm();
  assert.equal(confirmed, true);

  engine.setMuted(true);
  assert.equal(storage.getItem(START_AUDIO_PREF_KEY), '1');
  assert.equal(engine.getState().status, 'muted');
  assert.equal(await engine.playThud({ fromGesture: true }), false);
  assert.equal(engine.playHover(), false);

  engine.setMuted(false);
  engine.setVolume(NaN);
  assert.equal(engine.getState().volume, 0);
  engine.setVolume(2.5);
  assert.equal(engine.getState().volume, 1);
  engine.dispose();

  // Sicurezza totale in ambiente SSR / AudioContext che lancia errore
  const headless = createStartThudEngine({
    createContext: () => {
      throw new Error('Web Audio non supportato');
    },
    storage: null,
  });
  assert.equal(await headless.unlock(), false);
  assert.equal(await headless.playThud({ fromGesture: true }), false);
  assert.equal(await headless.playConfirm(), false);
  assert.equal(headless.getState().status, 'unavailable');
  assert.doesNotThrow(() => headless.dispose());
});

test('StartPanel: riepilogo salvataggio (Nuova avventura vs Salvataggio attivo) e render SSR privo di "partita"', () => {
  const fresh = uiBundle.summarizeSaveForStartPanel({
    level: 1,
    ownedCount: 0,
    catalogCount: 25,
    fragments: 100,
  });
  assert.equal(fresh.isNewAdventure, true);
  assert.equal(fresh.statusLabel, 'Nuova avventura');
  assert.equal(fresh.playCue, 'Entra nel gioco');
  assert.equal(fresh.levelLabel, 'Lv. 1');
  assert.equal(fresh.cardsLabel, '0/25');
  assert.equal(fresh.fragmentsLabel, '100 FF');

  const veteran = uiBundle.summarizeSaveForStartPanel({
    level: 18,
    ownedCount: 11,
    catalogCount: 25,
    fragments: 1450,
  });
  assert.equal(veteran.isNewAdventure, false);
  assert.equal(veteran.statusLabel, 'Salvataggio attivo');
  assert.equal(veteran.playCue, 'Continua');
  assert.equal(veteran.cardsLabel, '11/25');
  assert.equal(veteran.fragmentsLabel, '1450 FF');

  assert.ok(uiBundle.START_SPARKS.length >= 12);

  // Verifica render SSR su store reale senza alcuna scrittura su localStorage['cardGame'] durante il render
  const fakeStorage = new FakeStorage();
  const store = createGameStore(fakeStorage, { clock: () => Date.parse('2026-12-04T10:00:00Z') });
  const rawBefore = fakeStorage.getItem('cardGame');
  uiBundle.setGame({ ...store.getState(), ...store, ready: true });

  const html = renderToStaticMarkup(createElement(uiBundle.StartPanel, { onEnter: () => undefined }));
  assert.equal(fakeStorage.getItem('cardGame'), rawBefore);
  assert.match(html, />AMICI<\/h1>/);
  assert.match(html, />PLAY</);
  assert.match(html, /Riproduci intro/);
  assert.match(html, />THUD</);
  assert.match(html, /Arena 2D/);
  assert.match(html, /Sfida del Giorno/);
  assert.match(html, /Nuova avventura/);
  assert.match(html, /\/images\/battle-maps\/trono-boss\.png/);
  assert.equal(/\bpartita\b/i.test(html), false, 'Il pannello iniziale deve usare "salvataggio", mai "partita"');
});

test('PresentationGate: regole ingresso /, ?skipIntro=1, sessione attiva e route premium (/gacha inclusa)', () => {
  // Caricamento fresco su `/` mostra StartPanel senza redirect
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/', search: '', sessionEntered: false }),
    { view: 'start-panel', markSession: false, redirectTo: null },
  );

  // `/?skipIntro=1` entra subito su `/hub` e marca la sessione
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/', search: '?skipIntro=1', sessionEntered: false }),
    { view: 'app', markSession: true, redirectTo: '/hub' },
  );

  // `/hub?skipIntro=1` entra direttamente su `/hub` senza redirect
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/hub', search: '?skipIntro=1', sessionEntered: false }),
    { view: 'app', markSession: true, redirectTo: null },
  );

  // Caricamento freddo su rotta interna senza sessione presenta StartPanel (nessun redirect loop)
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/collection', search: '', sessionEntered: false }),
    { view: 'start-panel', markSession: false, redirectTo: null },
  );

  // Reload o navigazione SPA dopo PLAY preserva la rotta corrente
  for (const route of ['/hub', '/summon', '/gacha', '/collection', '/gallery', '/battle']) {
    assert.deepEqual(
      uiBundle.resolveEntryGateDecision({ pathname: route, search: '', sessionEntered: true }),
      { view: 'app', markSession: false, redirectTo: null },
    );
    assert.equal(uiBundle.isPremiumRoute(route), true, `${route} deve essere una rotta premium`);
  }

  assert.equal(uiBundle.hasSkipIntroParam('?foo=bar&skipIntro=1'), true);
  assert.equal(uiBundle.hasSkipIntroParam('?skipIntro=true'), true);
  assert.equal(uiBundle.hasSkipIntroParam('?skipIntro=0'), false);
});
