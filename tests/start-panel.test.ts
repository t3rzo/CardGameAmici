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
  sliderToBusGain,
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
  const shapers: Array<{ curve: Float32Array | null; oversample: OverSampleType }> = [];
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
    createWaveShaper() {
      const node = {
        curve: null as Float32Array | null,
        oversample: 'none' as OverSampleType,
        connect() {},
        disconnect() {},
      };
      shapers.push(node);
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
    shapers,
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
  buildShowcaseDeck: () => Array<{ name: string; rarity: string; image: string; accent: string }>;
  RIFFLE_INTERVAL_MS: number;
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
        export { default as StartPanel, summarizeSaveForStartPanel, buildShowcaseDeck, RIFFLE_INTERVAL_MS, START_SPARKS } from './components/redesign/StartPanel';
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

test('start-thud: impatto prolungato a 3 fasi (~2.0s), WaveShaper per speaker laptop/mobile e 3 riflessioni', async () => {
  // Durata totale nella finestra cinematica 1.8s - 2.1s
  assert.ok(START_THUD_CONFIG.totalDurationSec >= 1.8 && START_THUD_CONFIG.totalDurationSec <= 2.1);
  assert.equal(START_THUD_CONFIG.whooshStartCutoffHz, 1400);
  assert.equal(START_THUD_CONFIG.whooshEndCutoffHz, 180);
  assert.equal(START_THUD_CONFIG.subStartHz, 110);
  assert.equal(START_THUD_CONFIG.subEndHz, 34);
  assert.equal(START_THUD_CONFIG.subTailHz, 24);
  assert.equal(sliderToBusGain(0.5), 0.25);
  assert.equal(sliderToBusGain(0), 0);
  assert.equal(sliderToBusGain(NaN), 0);

  const mock = makeMockAudioContext('running');
  const storage = new FakeStorage();
  let clock = 1000;
  const engine = createStartThudEngine({
    createContext: () => mock.ctx,
    storage,
    now: () => clock,
    hasUserActivation: () => true,
  });

  assert.equal(storage.getItem(START_AUDIO_PREF_KEY), null);

  const played = await engine.playThud({ includeWhoosh: true });
  assert.equal(played, true);
  assert.equal(mock.counts().compressors, 1);
  // 3 oscillatori: sub sine + warm triangle body + chest punch
  assert.equal(mock.oscillators.length, 3);
  // 2 sorgenti rumore: whoosh discendente + crack d'impatto
  assert.equal(mock.bufferSources.length, 2);
  // WaveShaper attivo per armoniche calde udibili su laptop/phone
  assert.equal(mock.shapers.length, 1);
  assert.ok(mock.shapers[0].curve && mock.shapers[0].curve.length === 256);
  // 3 riflessioni da sala lunga
  assert.equal(mock.delays.length, 3);

  // Verifica timing sub-bass dopo i 280ms di whoosh e durata coda >= 1.7s
  const sub = mock.oscillators[0];
  assert.equal(sub.type, 'sine');
  assert.equal(sub.frequency.setCalls[0][0], 110);
  assert.ok(Math.abs(sub.frequency.setCalls[0][1] - 10.28) < 0.001);
  assert.equal(sub.frequency.expCalls[0][0], 34);
  assert.ok(sub.stops[0] - sub.starts[0] >= 1.7);
  assert.equal(engine.isTailPlaying(), true);

  // Leggera variazione di intonazione (+/-2.4%) sui replay
  await engine.playThud({ fromGesture: true, includeWhoosh: true });
  assert.notEqual(mock.oscillators[3].frequency.setCalls[0][0], 110);

  engine.dispose({ forceClose: true });
  assert.equal(mock.counts().closes, 1);
});

test('start-thud: guardia autoplay senza gesto segna pendingIntroThud e playPlayImpact mantiene viva la coda su SPA nav', async () => {
  let created = 0;
  let clock = 5000;
  const mock = makeMockAudioContext('suspended');
  const engine = createStartThudEngine({
    createContext: () => {
      created++;
      return mock.ctx;
    },
    storage: null,
    now: () => clock,
    hasUserActivation: () => false,
  });

  assert.equal(hasBrowserUserActivation({ userActivation: { hasBeenActive: false } }), false);
  assert.equal(hasBrowserUserActivation({ userActivation: { hasBeenActive: true } }), true);
  assert.equal(hasBrowserUserActivation(null), true);

  // Caricamento freddo senza gesto: non crea AudioContext (zero warning Chrome) e marca pendingIntroThud.
  const autoPlayed = await engine.playThud();
  assert.equal(autoPlayed, false);
  assert.equal(created, 0);
  assert.equal(engine.getState().status, 'blocked');
  assert.equal(engine.getState().pendingIntroThud, true);

  // Clic diretto su PLAY: sblocca audio, lancia THUD + accordo conferma e NON chiude ctx durante il tail!
  const playImpactOk = await engine.playPlayImpact();
  assert.equal(playImpactOk, true);
  assert.equal(created, 1);
  assert.equal(engine.getState().status, 'ready');
  assert.equal(engine.getState().pendingIntroThud, false);
  assert.equal(engine.isTailPlaying(), true);

  // Unmount durante la navigazione verso /hub: ctx NON deve chiudersi subito!
  engine.dispose();
  assert.equal(mock.counts().closes, 0, 'La coda THUD non deve essere tagliata su unmount SPA');

  // Pulizia deterministica finale per non lasciare timer aperti nel processo di test.
  clock += 5000;
  const immediateEngine = createStartThudEngine({
    createContext: () => makeMockAudioContext('running').ctx,
    storage: null,
    now: () => clock,
    hasUserActivation: () => true,
  });
  immediateEngine.dispose({ forceClose: true });
});

test('start-thud: micro-SFX hover con cooldown, mute persistito e sicurezza senza AudioContext', async () => {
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
  assert.equal(engine.playHover(), false);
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
  engine.dispose({ forceClose: true });

  const headless = createStartThudEngine({
    createContext: () => {
      throw new Error('Web Audio non supportato');
    },
    storage: null,
  });
  assert.equal(await headless.unlock(), false);
  assert.equal(await headless.playThud({ fromGesture: true }), false);
  assert.equal(await headless.playPlayImpact(), false);
  assert.equal(headless.getState().status, 'unavailable');
  assert.doesNotThrow(() => headless.dispose({ forceClose: true }));
});

test('StartPanel: vetrina carte a sfogliata rapida (nessun cerchio emblema), riepilogo salvataggio e SSR pulito', () => {
  const deck = uiBundle.buildShowcaseDeck();
  assert.equal(deck.length, 25);
  assert.ok(uiBundle.RIFFLE_INTERVAL_MS >= 220 && uiBundle.RIFFLE_INTERVAL_MS <= 300);
  assert.equal(deck[0].rarity, 'segreto');

  const fresh = uiBundle.summarizeSaveForStartPanel({
    level: 1,
    ownedCount: 0,
    catalogCount: 25,
    fragments: 100,
  });
  assert.equal(fresh.isNewAdventure, true);
  assert.equal(fresh.statusLabel, 'Nuova avventura');
  assert.equal(fresh.playCue, 'Entra nel gioco');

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

  const fakeStorage = new FakeStorage();
  const store = createGameStore(fakeStorage, { clock: () => Date.parse('2026-12-04T10:00:00Z') });
  const rawBefore = fakeStorage.getItem('cardGame');
  uiBundle.setGame({ ...store.getState(), ...store, ready: true });

  const html = renderToStaticMarkup(createElement(uiBundle.StartPanel, { onEnter: () => undefined }));
  assert.equal(fakeStorage.getItem('cardGame'), rawBefore);
  assert.match(html, />AMICI<\/h1>/);
  assert.match(html, />PLAY</);
  assert.match(html, /class="sp-deck-showcase"/);
  assert.match(html, /data-slot="0"/);
  assert.match(html, /data-slot="3"/);
  assert.equal(html.includes('sp-emblem'), false, 'La vecchia icona circolare sp-emblem deve essere rimossa');
  assert.match(html, /Riproduci intro/);
  assert.match(html, />THUD</);
  assert.match(html, /passive automatiche/);
  assert.match(html, /solo passive/);
  assert.equal(/\bpartita\b/i.test(html), false, 'Il pannello iniziale deve usare "salvataggio", mai "partita"');
});

test('PresentationGate: regole ingresso /, ?skipIntro=1, sessione attiva e route premium (/gacha inclusa)', () => {
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/', search: '', sessionEntered: false }),
    { view: 'start-panel', markSession: false, redirectTo: null },
  );
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/', search: '?skipIntro=1', sessionEntered: false }),
    { view: 'app', markSession: true, redirectTo: '/hub' },
  );
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/hub', search: '?skipIntro=1', sessionEntered: false }),
    { view: 'app', markSession: true, redirectTo: null },
  );
  assert.deepEqual(
    uiBundle.resolveEntryGateDecision({ pathname: '/collection', search: '', sessionEntered: false }),
    { view: 'start-panel', markSession: false, redirectTo: null },
  );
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
