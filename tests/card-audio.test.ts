import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCardAudio, type CardAudioState } from '../lib/card-audio';

class Media extends EventTarget {
  paused = true;
  muted = false;
  currentTime = 17;
  plays = 0;
  pauses = 0;
  loads = 0;
  removed = false;
  next: () => Promise<void> | void = () => {
    this.paused = false;
    this.dispatchEvent(new Event('playing'));
    return Promise.resolve();
  };
  play() { ++this.plays; return this.next(); }
  pause() { ++this.pauses; this.paused = true; this.dispatchEvent(new Event('pause')); }
  load() { ++this.loads; }
  removeAttribute(name: string) { if (name === 'src') this.removed = true; }
}

const flush = async () => { await Promise.resolve(); await Promise.resolve(); };
function setup() {
  const media = new Media();
  const states: CardAudioState[] = [];
  const controller = createCardAudio('/sound.mp3', (state) => states.push(state), (src) => {
    assert.equal(src, '/sound.mp3');
    return media;
  });
  return { media, states, controller };
}

test('autoplay rifiutato: stato esplicito e recupero sullo stesso elemento al clic', async () => {
  const { media, states, controller } = setup();
  const success = media.next;
  media.next = () => Promise.reject(new DOMException('autoplay', 'NotAllowedError'));
  controller.play();
  await flush();
  assert.deepEqual(states, ['loading', 'blocked']);
  media.next = success;
  controller.play();
  assert.equal(media.plays, 2, 'play deve avvenire sincronicamente nel gesto, senza timer');
  await flush();
  assert.deepEqual(states, ['loading', 'blocked', 'loading', 'playing']);
  controller.play();
  assert.equal(media.plays, 2, 'non sovrappone una seconda riproduzione');
  controller.dispose();
});

test('clic ripetuti mentre il tentativo è in sospeso avviano una sola richiesta', async () => {
  const { media, controller, states } = setup();
  let resolve!: () => void;
  media.next = () => new Promise<void>((done) => { resolve = done; });
  controller.play();
  controller.play();
  assert.equal(media.plays, 1);
  media.paused = false;
  resolve();
  await flush();
  assert.deepEqual(states, ['loading', 'playing']);
  controller.dispose();
});

test('uscita dalla carta: pausa, rilascio della risorsa e nessun aggiornamento tardivo', async () => {
  const { media, controller, states } = setup();
  let reject!: (error: Error) => void;
  media.next = () => new Promise<void>((_, fail) => { reject = fail; });
  controller.play();
  controller.dispose();
  controller.dispose();
  reject(new DOMException('autoplay', 'NotAllowedError'));
  media.dispatchEvent(new Event('playing'));
  media.dispatchEvent(new Event('error'));
  await flush();
  assert.deepEqual(states, ['loading']);
  assert.equal(media.pauses, 1);
  assert.equal(media.loads, 1);
  assert.equal(media.removed, true);
  controller.play();
  assert.equal(media.plays, 1);
});

test('fine del brano: riascolto disponibile senza creare altro audio', async () => {
  const { media, controller, states } = setup();
  controller.play();
  await flush();
  media.paused = true;
  media.dispatchEvent(new Event('ended'));
  controller.play();
  await flush();
  assert.deepEqual(states, ['loading', 'playing', 'ended', 'loading', 'playing']);
  assert.equal(media.plays, 2);
  controller.dispose();
});

test('file non supportato: distinto dal blocco autoplay e nuovo caricamento al retry', async () => {
  const { media, controller, states } = setup();
  media.next = () => Promise.reject(new DOMException('missing file', 'NotSupportedError'));
  controller.play();
  await flush();
  assert.deepEqual(states, ['loading', 'error']);
  controller.play();
  assert.equal(media.loads, 1);
  await flush();
  assert.equal(states.at(-1), 'error');
  controller.dispose();
});

test('errori sincroni di play e del caricamento non sfuggono al controller', () => {
  const { media, controller, states } = setup();
  media.next = () => { throw new Error('play failed'); };
  assert.doesNotThrow(() => controller.play());
  media.load = () => { throw new Error('load failed'); };
  assert.doesNotThrow(() => controller.play());
  assert.deepEqual(states, ['loading', 'error', 'loading', 'error']);
  assert.doesNotThrow(() => controller.dispose());
});

test('pausa esterna: un vecchio rifiuto non sovrascrive un tentativo più recente', async () => {
  const { media, controller, states } = setup();
  let reject!: (error: Error) => void;
  const success = media.next;
  media.next = () => new Promise<void>((_, fail) => { reject = fail; });
  controller.play();
  media.pause();
  media.next = success;
  controller.play();
  reject(new DOMException('old request', 'NotAllowedError'));
  await flush();
  assert.deepEqual(states, ['loading', 'idle', 'loading', 'playing']);
  controller.dispose();
});

test('evento media error e AbortError hanno stati coerenti, senza false riproduzioni', async () => {
  const { media, controller, states } = setup();
  media.next = () => Promise.reject(new DOMException('interrupted', 'AbortError'));
  controller.play();
  await flush();
  assert.equal(states.at(-1), 'idle');
  media.dispatchEvent(new Event('error'));
  assert.equal(states.at(-1), 'error');
  controller.dispose();
});

for (const terminal of ['error', 'blocked', 'ended'] as const) {
  test(`pause tardivo dopo ${terminal}: conserva lo stato e permette un nuovo tentativo`, async () => {
    const { media, controller, states } = setup();
    const success = media.next;
    if (terminal === 'blocked') media.next = () => Promise.reject(new DOMException('autoplay', 'NotAllowedError'));
    controller.play();
    await flush();
    if (terminal !== 'blocked') media.dispatchEvent(new Event(terminal));
    assert.equal(states.at(-1), terminal);
    media.pause();
    assert.equal(states.at(-1), terminal, 'pause non deve cancellare il motivo del retry');
    media.next = success;
    controller.play();
    await flush();
    assert.equal(states.at(-1), 'playing');
    assert.equal(media.plays, 2);
    assert.equal(media.loads, terminal === 'error' ? 1 : 0);
    controller.dispose();
  });
}

test('A6: pausa e ripresa mantengono posizione e singolo media senza ricaricarlo', async () => {
  const { media, controller, states } = setup();
  controller.play();
  await flush();
  controller.pause();
  assert.equal(media.paused, true);
  assert.equal(states.at(-1), 'paused');
  assert.equal(media.currentTime, 17);
  assert.equal(media.loads, 0);
  controller.play();
  await flush();
  assert.equal(media.paused, false);
  assert.equal(media.plays, 2);
  assert.equal(media.loads, 0);
  assert.equal(media.currentTime, 17);
  controller.dispose();
});

test('A6: annullare un avvio pendente impedisce risposte ed eventi playing tardivi', async () => {
  const { media, controller, states } = setup();
  const success = media.next;
  let resolve!: () => void;
  media.next = () => new Promise<void>(done => { resolve = done; });
  controller.play();
  controller.pause();
  media.paused = false;
  media.dispatchEvent(new Event('playing'));
  resolve();
  await flush();
  assert.deepEqual(states, ['loading', 'paused']);
  assert.equal(media.paused, true);
  media.next = success;
  controller.play();
  await flush();
  assert.equal(states.at(-1), 'playing');
  controller.dispose();
});

test('A6: mute non avvia il brano, resta durante pausa/ripresa e viene ignorato dopo dispose', async () => {
  const { media, controller, states } = setup();
  controller.setMuted(true);
  assert.equal(media.muted, true);
  assert.equal(media.plays, 0);
  assert.deepEqual(states, []);
  controller.play();
  await flush();
  controller.pause();
  controller.play();
  await flush();
  assert.equal(media.muted, true);
  controller.setMuted(false);
  assert.equal(media.muted, false);
  assert.equal(media.plays, 2);
  controller.dispose();
  const pauses = media.pauses;
  controller.setMuted(true);
  controller.pause();
  controller.play();
  assert.equal(media.muted, false);
  assert.equal(media.pauses, pauses);
  assert.equal(media.plays, 2);
});

for (const reason of ['NotAllowedError', 'NotSupportedError']) {
  test(`A6: pausa/mute dopo ${reason} non cancellano il motivo della riprova`, async () => {
    const { media, controller, states } = setup();
    media.next = () => Promise.reject(new DOMException('failed', reason));
    controller.play();
    await flush();
    const expected = reason === 'NotAllowedError' ? 'blocked' : 'error';
    controller.pause();
    controller.setMuted(true);
    assert.equal(states.at(-1), expected);
    assert.equal(media.pauses, 0);
    assert.equal(media.plays, 1);
    controller.dispose();
  });
}
