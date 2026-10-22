import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_BACKUP_BYTES, validateBackup } from '../lib/backup';
import { createGameStore } from '../lib/game/store';
import { newGameSave } from '../lib/save';
import { getBrowserStorage, IMPORT_RECOVERY_KEY, SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';
import { seedLegacy } from './fixtures';

const NOW = 1_800_000_000_000;
const clock = () => NOW;
const incoming = { ...newGameSave(NOW - 1000), currency: { fragments: 700 }, future: { text: 'Dati conservati 💾' } };
const raw = JSON.stringify(incoming, null, 2);
const contents = (storage: FakeStorage) => [...storage.data.entries()];
class TrackedStorage extends FakeStorage {
  writes: string[] = [];
  override setItem(key: string, value: string) {
    this.writes.push(key);
    super.setItem(key, value);
  }
}
function open(storage = new TrackedStorage()) {
  const store = createGameStore(storage, { clock });
  storage.writes = [];
  return { storage, store };
}

test('import: schema completo, ordine delle chiavi e campi futuri di primo livello preservati', () => {
  assert.deepEqual(validateBackup(raw), { ok: true, save: incoming });
  const reversed = Object.fromEntries(Object.entries(incoming).reverse());
  assert.ok(validateBackup(JSON.stringify(reversed)).ok);
});

for (const invalid of ['', '{rotto', 'null', '[]', '42', '{"version":1}', raw + ' extra']) {
  test(`import: JSON incompleto o non valido rifiutato (${invalid.slice(0, 22)}) senza scritture`, () => {
    const { store, storage } = open();
    const before = contents(storage);
    const snapshot = store.getState();
    assert.equal(store.importBackup(invalid).ok, false);
    assert.deepEqual(contents(storage), before);
    assert.deepEqual(storage.writes, []);
    assert.equal(store.getState(), snapshot);
  });
}

test('import: sezioni e campi mancanti non ricevono default silenziosi', () => {
  for (const key of Object.keys(newGameSave(NOW))) {
    if (key === 'version') continue;
    const partial = { ...newGameSave(NOW) } as Record<string, unknown>;
    delete partial[key];
    assert.equal(validateBackup(JSON.stringify(partial)).ok, false, key);
  }
  assert.equal(validateBackup(JSON.stringify({ ...incoming, player: { level: 1 } })).ok, false);
});

test('import: valori riparati o scartati dal parser sono rifiutati', () => {
  for (const patch of [
    { currency: { fragments: -1 } },
    { currency: { fragments: Number.MAX_SAFE_INTEGER + 1 } },
    { inventory: { potions: 0, items: [5] } },
    { equipment: { 'Carta sconosciuta': { head: 'Elmo' } } },
    { collection: { 'Carta sconosciuta': { level: 1 } } },
    { dailyTasks: { '2026-10-22': { win: false } } },
    { flags: { welcomeBonusGranted: 'yes' } },
    { settings: { theme: 'neon' } },
    { player: { level: 1, xp: 0, dropped: true } },
  ]) assert.equal(validateBackup(JSON.stringify({ ...incoming, ...patch })).ok, false);
});

test('import: versione futura e limite di dimensione in byte UTF-8', () => {
  assert.deepEqual(validateBackup('{"version":2}'), { ok: false, reason: 'unsupported' });
  assert.deepEqual(validateBackup(' '.repeat(MAX_BACKUP_BYTES + 1)), { ok: false, reason: 'too-large' });
  const unicode = JSON.stringify({ ...incoming, future: '💾'.repeat(MAX_BACKUP_BYTES / 3) });
  assert.ok(unicode.length < MAX_BACKUP_BYTES);
  assert.deepEqual(validateBackup(unicode), { ok: false, reason: 'too-large' });
});

test('import: copia verificata prima della sostituzione, nessun bonus, reload e successive scritture coerenti', () => {
  const { store, storage } = open();
  const previous = storage.getItem(SAVE_KEY)!;
  let notified = 0;
  store.subscribe(() => notified++);
  const imported = store.importBackup(raw);
  assert.ok(imported.ok);
  assert.deepEqual(storage.writes, [imported.recoveryKey, IMPORT_RECOVERY_KEY, SAVE_KEY]);
  assert.equal(storage.getItem(imported.recoveryKey), previous);
  assert.equal(storage.getItem(SAVE_KEY), raw);
  assert.equal(store.getState().currency, 700);
  assert.equal(notified, 1);
  assert.deepEqual(store.exportBackup(), { ok: true, raw });
  const refreshed = createGameStore(storage, { clock });
  assert.deepEqual(refreshed.getState(), store.getState());
  assert.deepEqual(refreshed.exportRecovery(), { ok: true, raw: previous });
  store.earn(1);
  assert.equal(store.getState().currency, 701);
  assert.equal(store.getState().saving, true);
  assert.equal(storage.getItem(imported.recoveryKey), previous);
});

test('import: ripristino dalla copia precedente e più importazioni nello stesso millisecondo senza sovrascrivere copie', () => {
  const { store, storage } = open();
  const previous = storage.getItem(SAVE_KEY)!;
  const first = store.importBackup(raw);
  assert.ok(first.ok);
  const recovery = createGameStore(storage, { clock }).exportRecovery();
  assert.ok(recovery.ok);
  const second = store.importBackup(recovery.raw);
  assert.ok(second.ok);
  assert.notEqual(first.recoveryKey, second.recoveryKey);
  assert.equal(storage.getItem(first.recoveryKey), previous);
  assert.equal(storage.getItem(second.recoveryKey), raw);
  assert.equal(storage.getItem(SAVE_KEY), previous);
  assert.equal(store.getState().currency, 100);
});

for (const failure of ['copy', 'pointer', 'canonical'] as const) {
  test(`import: errore nella scrittura ${failure}, dati correnti e stato in memoria invariati`, () => {
    const { store, storage } = open();
    const before = storage.getItem(SAVE_KEY);
    const state = store.getState();
    storage.failSet = (key) => failure === 'copy' ? key.includes('.beforeImport.') : key === (failure === 'pointer' ? IMPORT_RECOVERY_KEY : SAVE_KEY);
    const result = store.importBackup(raw);
    assert.deepEqual(result, { ok: false, reason: failure === 'canonical' ? 'write-failed' : 'recovery-failed' });
    assert.equal(storage.getItem(SAVE_KEY), before);
    assert.equal(store.getState(), state);
    if (failure !== 'canonical') assert.ok(!storage.writes.includes(SAVE_KEY));
    else assert.deepEqual(store.exportRecovery(), { ok: true, raw: before });
    storage.failSet = () => false;
    assert.ok(store.importBackup(raw).ok, 'errore ritentabile');
  });
}

test('import: verifica della copia fallita, nessuna sostituzione del canonico', () => {
  class LostCopyStorage extends TrackedStorage {
    override setItem(key: string, value: string) {
      if (key.includes('.beforeImport.')) return;
      super.setItem(key, value);
    }
  }
  const { store, storage } = open(new LostCopyStorage());
  const before = contents(storage);
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'recovery-failed' });
  assert.deepEqual(contents(storage), before);
  assert.deepEqual(storage.writes, []);
});

test('import: puntatore non conservato, nessuna sostituzione e copia intatta', () => {
  class LostPointerStorage extends TrackedStorage {
    override setItem(key: string, value: string) {
      if (key === IMPORT_RECOVERY_KEY) return;
      super.setItem(key, value);
    }
  }
  const { store, storage } = open(new LostPointerStorage());
  const before = storage.getItem(SAVE_KEY);
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'recovery-failed' });
  assert.equal(storage.getItem(SAVE_KEY), before);
  assert.equal(storage.writes.length, 1);
  assert.equal(storage.getItem(storage.writes[0]), before);
});

test('import: errore di lettura della verifica, niente sostituzione e copia conservata', () => {
  class UnreadableCopy extends TrackedStorage {
    override getItem(key: string) {
      if (key.includes('.beforeImport.') && this.data.has(key)) throw new Error('Lettura negata');
      return super.getItem(key);
    }
  }
  const { store, storage } = open(new UnreadableCopy());
  const previous = storage.getItem(SAVE_KEY);
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'recovery-failed' });
  assert.equal(storage.getItem(SAVE_KEY), previous);
  assert.equal(storage.writes.length, 1);
  assert.equal(storage.data.get(storage.writes[0]), previous);
});

test('import: conflitto esterno rilevato prima della copia, nessun dato sovrascritto', () => {
  const { store, storage } = open();
  const external = JSON.stringify({ ...incoming, currency: { fragments: 999 } });
  storage.setItem(SAVE_KEY, external);
  storage.writes = [];
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'conflict' });
  assert.deepEqual(storage.writes, []);
  assert.equal(storage.getItem(SAVE_KEY), external);
  assert.equal(store.getState().saving, false);
  store.earn(7);
  assert.equal(storage.getItem(SAVE_KEY), external);
});

test('import: modifica esterna durante la copia, secondo controllo impedisce la sovrascrittura', () => {
  class RacingStorage extends TrackedStorage {
    override setItem(key: string, value: string) {
      super.setItem(key, value);
      if (key === IMPORT_RECOVERY_KEY) this.data.set(SAVE_KEY, 'modifica esterna');
    }
  }
  const { store, storage } = open(new RacingStorage());
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'conflict' });
  assert.equal(storage.getItem(SAVE_KEY), 'modifica esterna');
  assert.ok(!storage.writes.includes(SAVE_KEY));
  assert.equal(store.getState().saving, false);
});

test('import: getter negato, storage illeggibile o sola lettura, nessuna sostituzione', () => {
  const { storage } = open();
  const previous = contents(storage);
  const denied = { get localStorage(): Storage { throw new DOMException('Negato', 'SecurityError'); } };
  const temporary = createGameStore(getBrowserStorage(denied), { clock });
  assert.deepEqual(temporary.importBackup(raw), { ok: false, reason: 'unavailable' });
  const store = createGameStore(storage, { clock });
  storage.failGet = true;
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'unavailable' });
  storage.failGet = false;
  assert.deepEqual(contents(storage), previous);
});

test('import: dati correnti non reimportabili e versioni future vengono conservati', () => {
  for (const current of ['{"version":1}', '{rotto', '{"version":2}']) {
    const storage = new TrackedStorage();
    storage.setItem(SAVE_KEY, current);
    const { store } = open(storage);
    const before = contents(storage);
    assert.equal(store.importBackup(raw).ok, false);
    assert.deepEqual(contents(storage), before);
    assert.deepEqual(storage.writes, []);
  }
});

test('import: progressi solo in memoria dopo scrittura fallita non vengono persi', () => {
  const { store, storage } = open();
  storage.failSet = () => true;
  store.earn(7);
  storage.failSet = () => false;
  storage.writes = [];
  assert.deepEqual(store.importBackup(raw), { ok: false, reason: 'unsaved-changes' });
  assert.equal(store.getState().currency, 107);
  assert.deepEqual(storage.writes, []);
});

test('import: legacy e copie esistenti intatti, nessun bonus aggiunto dal backup', () => {
  const storage = new TrackedStorage();
  seedLegacy(storage);
  const { store } = open(storage);
  const legacy = contents(storage).filter(([key]) => key !== SAVE_KEY);
  const noBonus = JSON.stringify({ ...incoming, flags: { welcomeBonusGranted: false } });
  assert.ok(store.importBackup(noBonus).ok);
  assert.equal(store.getState().currency, 700);
  assert.equal(createGameStore(storage, { clock }).getState().currency, 700);
  for (const [key, value] of legacy) assert.equal(storage.getItem(key), value);
});

test('recupero: puntatore mancante, arbitrario, copia corrotta e storage negato non producono file', () => {
  const { store, storage } = open();
  assert.deepEqual(store.exportRecovery(), { ok: false, reason: 'invalid' });
  storage.setItem(IMPORT_RECOVERY_KEY, SAVE_KEY);
  assert.deepEqual(store.exportRecovery(), { ok: false, reason: 'invalid' });
  storage.setItem(IMPORT_RECOVERY_KEY, 'cardGame.beforeImport.123.0');
  storage.setItem('cardGame.beforeImport.123.0', '{rotto');
  assert.deepEqual(store.exportRecovery(), { ok: false, reason: 'invalid' });
  storage.setItem('cardGame.beforeImport.123.0', '{"version":1}');
  assert.deepEqual(store.exportRecovery(), { ok: false, reason: 'invalid' }, 'copia incompleta non reimportabile');
  storage.failGet = true;
  assert.deepEqual(store.exportRecovery(), { ok: false, reason: 'unavailable' });
});
