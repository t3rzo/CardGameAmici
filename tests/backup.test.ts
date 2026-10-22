import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGameStore } from '../lib/game/store';
import { newGameSave, parseSave } from '../lib/save';
import { getBrowserStorage, loadGameSave, SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';
import { seedLegacy } from './fixtures';

const NOW = 1_800_000_000_000;
const clock = () => NOW;
const contents = (storage: FakeStorage) => [...storage.data.entries()];

test('backup: copia esatta del canonico, campi sconosciuti inclusi, senza scritture o notifiche', () => {
  const storage = new FakeStorage();
  const original = { ...newGameSave(NOW), futureField: { text: 'è una copia 💾' } };
  const raw = JSON.stringify(original, null, 2);
  storage.setItem(SAVE_KEY, raw);
  seedLegacy(storage);
  storage.setItem('cardGame.backup.123', '{vecchio backup');
  const store = createGameStore(storage, { clock });
  const before = contents(storage);
  const state = store.getState();
  store.subscribe(() => assert.fail('Una copia non modifica il salvataggio'));
  storage.failSet = () => { assert.fail('Non deve scrivere alcuna chiave'); };

  assert.deepEqual(store.exportBackup(), { ok: true, raw });
  assert.deepEqual(store.exportBackup(), { ok: true, raw });
  assert.deepEqual(JSON.parse(raw), original);
  assert.equal(parseSave(raw, NOW).status, 'ok');
  assert.deepEqual(contents(storage), before);
  assert.equal(store.getState(), state);
});

test('backup: include l’ultima pescata salvata, costo e carta insieme', () => {
  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock });
  const summon = store.summon(1, () => 0);
  assert.equal(summon.ok, true);
  const before = contents(storage);
  const backup = store.exportBackup();
  assert.ok(backup.ok);
  const saved = JSON.parse(backup.raw);
  assert.equal(saved.currency.fragments, 50);
  assert.equal(Object.keys(saved.collection).length, 1);
  assert.deepEqual(saved.collection, store.getState().collection);
  assert.equal(saved.updatedAt, NOW);
  assert.deepEqual(contents(storage), before);
});

test('backup: errore di scrittura, esporta il dato su disco senza includere progressi solo in memoria', () => {
  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock });
  const raw = storage.getItem(SAVE_KEY)!;
  storage.failSet = () => true;
  store.earn(25);
  assert.equal(store.getState().currency, 125);
  assert.equal(store.getState().saving, false);
  assert.deepEqual(store.exportBackup(), { ok: true, raw });
  assert.equal(JSON.parse(raw).currency.fragments, 100);
  assert.equal(store.getState().currency, 125);
});

for (const legacy of [false, true]) {
  test(`backup: primo salvataggio fallito, nessuna esportazione dei valori temporanei (legacy=${legacy})`, () => {
    const storage = new FakeStorage();
    if (legacy) seedLegacy(storage);
    storage.failSet = () => true;
    const store = createGameStore(storage, { clock });
    const before = contents(storage);
    assert.deepEqual(store.exportBackup(), { ok: false, reason: 'invalid' });
    assert.deepEqual(contents(storage), before);
  });
}

test('backup: getter negato e permesso ripristinato, nessuna esportazione del salvataggio temporaneo', () => {
  const storage = new FakeStorage();
  storage.setItem(SAVE_KEY, JSON.stringify(newGameSave(NOW)));
  let denied = true;
  const source = { get localStorage() {
    if (denied) throw new DOMException('Accesso negato', 'SecurityError');
    return storage;
  } };
  const store = createGameStore(getBrowserStorage(source), { clock });
  store.earn(7);
  denied = false;
  const before = contents(storage);
  assert.deepEqual(store.exportBackup(), { ok: false, reason: 'unavailable' });
  assert.deepEqual(contents(storage), before);
  assert.ok(createGameStore(getBrowserStorage(source), { clock }).exportBackup().ok);
});

test('backup: errore di lettura dopo l’avvio, rifiuto senza scritture e nuovo tentativo consentito', () => {
  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock });
  const before = contents(storage);
  storage.failGet = true;
  assert.deepEqual(store.exportBackup(), { ok: false, reason: 'unavailable' });
  storage.failGet = false;
  assert.ok(store.exportBackup().ok);
  assert.deepEqual(contents(storage), before);
});

for (const replacement of [null, '{rotto', JSON.stringify({ ...newGameSave(NOW), currency: { fragments: 999 } })]) {
  test(`backup: modifica esterna o cancellazione rilevata prima del download (${replacement?.slice(0, 20)})`, () => {
    const storage = new FakeStorage();
    const store = createGameStore(storage, { clock });
    const raw = storage.getItem(SAVE_KEY)!;
    if (replacement === null) storage.data.delete(SAVE_KEY);
    else storage.setItem(SAVE_KEY, replacement);
    const before = contents(storage);
    let notified = 0;
    store.subscribe(() => notified++);
    assert.deepEqual(store.exportBackup(), { ok: false, reason: 'conflict' });
    assert.equal(store.getState().saving, false);
    assert.match(store.getState().saveWarning!, /altra scheda/);
    assert.equal(notified, 1);
    store.earn(7);
    assert.deepEqual(contents(storage), before);
    storage.setItem(SAVE_KEY, raw);
    assert.deepEqual(store.exportBackup(), { ok: false, reason: 'conflict' }, 'conflitto permanente fino al caricamento');
  });
}

test('backup: versione futura e dati corrotti non vengono sostituiti con valori predefiniti esportati', () => {
  for (const raw of ['{"version":2,"important":"keep"}', '{rotto']) {
    const storage = new FakeStorage();
    storage.setItem(SAVE_KEY, raw);
    const store = createGameStore(storage, { clock });
    const before = contents(storage);
    assert.equal(store.exportBackup().ok, false);
    assert.deepEqual(contents(storage), before);
  }
});

test('backup: sessione senza salvataggio non crea un file dai predefiniti', () => {
  const storage = new FakeStorage();
  const session = loadGameSave(storage, clock);
  assert.deepEqual(session.exportBackup(), { ok: false, reason: 'invalid' });
  assert.equal(storage.data.size, 0);
});

test('backup: esportazione dopo migrazione riuscita senza toccare le chiavi legacy', () => {
  const storage = new FakeStorage();
  seedLegacy(storage);
  const store = createGameStore(storage, { clock });
  const before = contents(storage);
  const backup = store.exportBackup();
  assert.ok(backup.ok);
  assert.equal(backup.raw, storage.getItem(SAVE_KEY));
  assert.equal(JSON.parse(backup.raw).currency.fragments, 320);
  assert.deepEqual(contents(storage), before);
});
