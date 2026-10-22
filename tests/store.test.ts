import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCard } from '../lib/data/cards';
import { EQUIPMENT } from '../lib/data/equipment';
import { createGameStore } from '../lib/game/store';
import { SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';
import { seedLegacy, snapshot } from './fixtures';

const NOW = 1_800_000_000_000;
const clock = () => NOW;

function open(storage: FakeStorage) {
  const notices: string[] = [];
  const store = createGameStore(storage, { clock, notify: (m) => notices.push(m) });
  return { store, notices };
}
const card = (name: string) => {
  const c = findCard(name);
  assert.ok(c, name);
  return c;
};
const stored = (s: FakeStorage) => JSON.parse(s.data.get(SAVE_KEY) ?? 'null');

test('prima apertura: 100 Fragment, salvataggio creato, avviso di benvenuto una sola volta', () => {
  const storage = new FakeStorage();
  const { store, notices } = open(storage);
  const s = store.getState();
  assert.equal(s.currency, 100);
  assert.deepEqual([s.save.level, s.save.xp], [1, 0]);
  assert.deepEqual(s.collection, {});
  assert.equal(s.saving, true);
  assert.equal(notices.length, 1);
  assert.match(notices[0], /100 Fragment/);
  assert.equal(stored(storage).currency.fragments, 100);
  assert.equal(stored(storage).flags.welcomeBonusGranted, true);
  assert.deepEqual([...storage.data.keys()], [SAVE_KEY], 'nessuna chiave legacy creata');

  const again = open(storage);
  assert.deepEqual(again.store.getState(), s);
  assert.deepEqual(again.notices, []);
});

test('dati della versione precedente: stessi dati nelle viste, chiavi vecchie intatte, scrive solo il nuovo salvataggio', () => {
  const storage = new FakeStorage();
  seedLegacy(storage);
  const legacyBefore = snapshot(storage);
  const { store, notices } = open(storage);
  const s = store.getState();

  assert.equal(s.currency, 320);
  assert.deepEqual([s.save.level, s.save.xp], [4, 250]);
  assert.deepEqual(Object.keys(s.collection).sort(), ['Marco Manna', 'Michele Castaldo']);
  assert.equal(s.collection['Michele Castaldo'].level, 3);
  assert.deepEqual(Object.keys(s.collection['Michele Castaldo']).sort(), ['collectedAt', 'level', 'xp'], 'solo dati salvati: niente rarità né statistiche');
  assert.equal(s.collection['Marco Manna'].level, 1);
  assert.equal(s.save.equipped['Michele Castaldo'].weapon?.nome, 'Pugnale da Cucina');
  assert.equal(s.save.equipped['Michele Castaldo'].armor?.nome, 'Maglia di Lana');
  assert.equal(s.items.potions, 2);
  assert.deepEqual(s.items.inventory?.map((i) => i.nome), ['Pugnale da Cucina', 'Pugnale da Cucina', 'Anello del Ritardo']);
  assert.match(notices.join('|'), /importati/);
  assert.equal(notices.length, 1, 'nessun bonus di benvenuto per chi ha già dati');

  store.addCards([card('Ugo Verola')]);
  store.spend(50);
  store.earn(7);
  assert.equal(snapshot(storage), legacyBefore, 'le chiavi vecchie non vengono mai scritte');
});

test('le modifiche arrivano su disco e al riavvio ci sono ancora', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  assert.equal(store.addCards([card('Ugo Verola'), card('Marco Manna')]), 2);
  assert.equal(store.spend(50), true);
  assert.equal(store.toggleCard(card('Marco Manna')), false);
  store.updateSave((s) => ({ ...s, level: 3, xp: 12 }));
  store.updateItems((i) => ({ ...i, potions: (i.potions ?? 0) + 2 }));

  const r = open(storage).store.getState();
  assert.equal(r.currency, 50);
  assert.deepEqual(Object.keys(r.collection), ['Ugo Verola']);
  assert.deepEqual([r.save.level, r.save.xp], [3, 12]);
  assert.equal(r.items.potions, 2);
});

test('equipaggiare un oggetto: salvato come nome, visibile al riavvio', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  const fucile = EQUIPMENT.find((i) => i.nome === 'Fucile da Caccia');
  assert.ok(fucile);
  store.updateSave((s) => ({ ...s, equipped: { ...s.equipped, 'Marco Manna': { weapon: fucile } } }));
  assert.equal(stored(storage).equipment['Marco Manna'].weapon, 'Fucile da Caccia');
  assert.equal(open(storage).store.getState().save.equipped['Marco Manna'].weapon?.nome, 'Fucile da Caccia');
});

test('spesa non possibile: nessun cambiamento, nessuna scrittura, nessun avviso agli ascoltatori', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  const before = storage.data.get(SAVE_KEY);
  let calls = 0;
  store.subscribe(() => calls++);
  assert.equal(store.spend(101), false);
  assert.equal(store.addCards([]), 0);
  assert.equal(storage.data.get(SAVE_KEY), before);
  assert.equal(calls, 0);
  assert.equal(store.spend(100), true);
  assert.equal(store.getState().currency, 0);
  assert.equal(calls, 1);
});

test('importo non valido: errore e stato intatto', () => {
  const { store } = open(new FakeStorage());
  assert.throws(() => store.earn(-5), RangeError);
  assert.throws(() => store.spend(2.5), RangeError);
  assert.equal(store.getState().currency, 100);
});

test('ascoltatori: ricevono lo stato nuovo e si possono togliere', () => {
  const { store } = open(new FakeStorage());
  const seen: number[] = [];
  const off = store.subscribe((s) => seen.push(s.currency));
  store.earn(10);
  store.earn(5);
  off();
  store.earn(1);
  assert.deepEqual(seen, [110, 115]);
});

test('la data di raccolta viene dall\'orologio iniettato', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  store.addCards([card('Marco Manna')]);
  assert.equal(stored(storage).collection['Marco Manna'].collectedAt, NOW);
});

test('salvataggio illeggibile: copia conservata, si riparte da zero, avviso, poi si salva normalmente', () => {
  const storage = new FakeStorage();
  storage.setItem(SAVE_KEY, '{rotto');
  seedLegacy(storage);
  const { store, notices } = open(storage);
  assert.equal(storage.data.get(`${SAVE_KEY}.backup.${NOW}`), '{rotto');
  assert.equal(store.getState().currency, 0, 'i dati vecchi non vengono usati');
  assert.match(notices.join('|'), /illeggibile/);
  assert.equal(store.getState().saving, true);
  store.earn(5);
  assert.equal(stored(storage).currency.fragments, 5);
  assert.equal(storage.data.get(`${SAVE_KEY}.backup.${NOW}`), '{rotto');
});

test('versione non supportata: il gioco funziona ma non scrive nulla e lo dice', () => {
  const storage = new FakeStorage();
  const raw = JSON.stringify({ version: 2, currency: { fragments: 999 } });
  storage.setItem(SAVE_KEY, raw);
  const before = snapshot(storage, '');
  const { store, notices } = open(storage);
  assert.equal(store.getState().saving, false);
  assert.match(notices.join('|'), /non scrivibile/);
  store.earn(10);
  assert.equal(store.getState().currency, 10, 'funziona in memoria');
  assert.equal(snapshot(storage, ''), before, 'disco intatto');
});

test('storage illeggibile: sola lettura e avviso', () => {
  const storage = new FakeStorage();
  storage.failGet = true;
  const { store, notices } = open(storage);
  assert.equal(store.getState().saving, false);
  assert.equal(notices.length, 1);
  store.earn(1);
  assert.equal(storage.data.size, 0);
});

test('errore di scrittura: un solo avviso, poi si riprende quando torna possibile', () => {
  const storage = new FakeStorage();
  const { store, notices } = open(storage);
  notices.length = 0;
  storage.failSet = (k) => k === SAVE_KEY;
  store.earn(1);
  store.earn(1);
  assert.equal(store.getState().saving, false);
  assert.equal(notices.filter((m) => /Impossibile salvare/.test(m)).length, 1);
  storage.failSet = () => false;
  store.earn(1);
  assert.equal(store.getState().saving, true);
  assert.equal(stored(storage).currency.fragments, 103);
  assert.equal(open(storage).store.getState().currency, 103);
});

test('primo salvataggio che fallisce: gioco in memoria, avviso, e al riavvio si riprova senza duplicare il bonus', () => {
  const storage = new FakeStorage();
  storage.failSet = () => true;
  const first = open(storage);
  assert.equal(first.store.getState().currency, 100);
  assert.equal(first.store.getState().saving, false);
  assert.match(first.notices.join('|'), /Impossibile salvare/);
  assert.equal(storage.data.size, 0);
  storage.failSet = () => false;
  const second = open(storage);
  assert.equal(second.store.getState().currency, 100);
  assert.equal(open(storage).store.getState().currency, 100);
});
