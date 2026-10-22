import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  WELCOME_BONUS,
  defaultSave,
  newGameSave,
  parseSave,
  serializeSave,
  type GameSaveV1,
} from '../lib/save';
import { SAVE_KEY, getBrowserStorage, loadGameSave, loadOrMigrate } from '../lib/storage';
import { FakeStorage } from './fakeStorage';

const NOW = 1_800_000_000_000;

function fullSave(): GameSaveV1 {
  return {
    version: 1,
    updatedAt: 123,
    player: { level: 4, xp: 250 },
    currency: { fragments: 320 },
    collection: {
      'Michele Castaldo': { collectedAt: 1000, level: 3, xp: 40 },
      'Carta Rimossa': { collectedAt: 2000, level: 1, xp: 0 },
    },
    equipment: { 'Michele Castaldo': { weapon: 'Pugnale da Cucina', armor: 'Maglia di Lana' } },
    inventory: { potions: 2, items: ['Anello del Ritardo', 'Anello del Ritardo'] },
    dailyTasks: { '2026-10-14': { win_1_battle: true } },
    flags: { welcomeBonusGranted: true },
    settings: { theme: 'dark' },
  };
}

test('salvataggio assente: valori predefiniti, nessun bonus assegnato da solo', () => {
  const r = parseSave(null, NOW);
  assert.equal(r.status, 'missing');
  assert.deepEqual(r.status === 'missing' && r.save, defaultSave(NOW));
  assert.equal(defaultSave(NOW).currency.fragments, 0);
});

test('nuova partita: bonus e flag nella stessa scrittura', () => {
  const s = newGameSave(NOW);
  assert.equal(s.currency.fragments, WELCOME_BONUS);
  assert.equal(s.flags.welcomeBonusGranted, true);
});

test('salvataggio valido: andata e ritorno senza perdere nulla', () => {
  const original = fullSave();
  const r = parseSave(serializeSave(original, NOW), NOW);
  assert.equal(r.status, 'ok');
  if (r.status !== 'ok') return;
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.save, { ...original, updatedAt: NOW });
});

test('serializeSave aggiorna updatedAt', () => {
  const parsed = JSON.parse(serializeSave(fullSave(), NOW));
  assert.equal(parsed.updatedAt, NOW);
});

test('salvataggio incompleto: i campi presenti restano, gli altri vanno a default senza segnalazioni', () => {
  const r = parseSave(JSON.stringify({ version: 1, player: { level: 7 }, currency: { fragments: 90 } }), NOW);
  assert.equal(r.status, 'ok');
  if (r.status !== 'ok') return;
  assert.equal(r.save.player.level, 7);
  assert.equal(r.save.player.xp, 0);
  assert.equal(r.save.currency.fragments, 90);
  assert.deepEqual(r.save.collection, {});
  assert.equal(r.save.settings.theme, 'default');
  assert.deepEqual(r.issues, []);
});

test('riparazione per singolo campo: il valore non valido non trascina quelli validi', () => {
  const raw = JSON.stringify({
    version: 1,
    player: { level: 0, xp: 50 },
    currency: { fragments: -5 },
    inventory: { potions: 2.5, items: ['Anello del Ritardo', 42, null] },
    flags: { welcomeBonusGranted: 'yes' },
    settings: { theme: 'neon' },
    collection: {
      'Michele Castaldo': { collectedAt: 1000, level: 3, xp: 40 },
      'Marco Manna': { collectedAt: 'ieri', level: 'alto', xp: -1 },
      'Antonio Marino': 'rotto',
      'Carta Sconosciuta': { collectedAt: 5, level: 2, xp: 9 },
    },
    equipment: {
      'Michele Castaldo': { weapon: 'Pugnale da Cucina', armor: 7, accessory: '' },
      'Marco Manna': 'rotto',
    },
    dailyTasks: {
      '2026-10-14': { win_1_battle: true, pull_3_gacha: false, altro: 'si' },
      'martedì': { win_1_battle: true },
    },
  });
  const r = parseSave(raw, NOW);
  assert.equal(r.status, 'ok');
  if (r.status !== 'ok') return;
  const s = r.save;
  assert.deepEqual(s.player, { level: 1, xp: 50 });
  assert.equal(s.currency.fragments, 0);
  assert.deepEqual(s.inventory, { potions: 0, items: ['Anello del Ritardo'] });
  assert.equal(s.flags.welcomeBonusGranted, false);
  assert.equal(s.settings.theme, 'default');
  assert.deepEqual(s.collection['Michele Castaldo'], { collectedAt: 1000, level: 3, xp: 40 });
  assert.deepEqual(s.collection['Marco Manna'], { collectedAt: NOW, level: 1, xp: 0 });
  assert.deepEqual(s.collection['Antonio Marino'], { collectedAt: NOW, level: 1, xp: 0 });
  assert.deepEqual(s.collection['Carta Sconosciuta'], { collectedAt: 5, level: 2, xp: 9 });
  assert.deepEqual(s.equipment['Michele Castaldo'], { weapon: 'Pugnale da Cucina' });
  assert.deepEqual(s.equipment['Marco Manna'], {});
  assert.deepEqual(s.dailyTasks, { '2026-10-14': { win_1_battle: true } });
  assert.ok(r.issues.length >= 10, `attese molte segnalazioni, trovate ${r.issues.length}`);
});

test('campi sconosciuti di primo livello sopravvivono', () => {
  const r = parseSave(JSON.stringify({ ...fullSave(), futuro: { a: 1 } }), NOW);
  assert.equal(r.status, 'ok');
  if (r.status === 'ok') assert.deepEqual((r.save as unknown as Record<string, unknown>).futuro, { a: 1 });
});

test('sezioni che non sono oggetti: default e segnalazione, il resto si salva', () => {
  const r = parseSave(JSON.stringify({ version: 1, player: 'x', collection: [], currency: { fragments: 12 } }), NOW);
  assert.equal(r.status, 'ok');
  if (r.status !== 'ok') return;
  assert.deepEqual(r.save.player, { level: 1, xp: 0 });
  assert.deepEqual(r.save.collection, {});
  assert.equal(r.save.currency.fragments, 12);
  assert.ok(r.issues.length >= 2);
});

test('chiave __proto__ nei dati non altera i prototipi', () => {
  const r = parseSave('{"version":1,"collection":{"__proto__":{"polluted":true}}}', NOW);
  assert.equal(r.status, 'ok');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  if (r.status === 'ok') assert.equal(Object.getPrototypeOf(r.save.collection), Object.prototype);
});

test('JSON malformato o non oggetto: corrotto, il testo originale è conservato', () => {
  for (const raw of ['{"version":1,', 'non json', '123', 'null', '[]', '"testo"']) {
    const r = parseSave(raw, NOW);
    assert.equal(r.status, 'corrupt', raw);
    if (r.status === 'corrupt') assert.equal(r.raw, raw);
  }
});

test('versione assente o diversa da 1: non supportata, mai riparata a caso', () => {
  for (const body of [{ version: 2, player: { level: 9 } }, { player: { level: 9 } }, { version: '1' }]) {
    const r = parseSave(JSON.stringify(body), NOW);
    assert.equal(r.status, 'unsupported', JSON.stringify(body));
  }
});

// --- strato di lettura/scrittura -------------------------------------------------

test('getter accessibile: restituisce lo storage senza leggere o scrivere chiavi', () => {
  const storage = new FakeStorage();
  storage.failGet = true;
  storage.failSet = () => { assert.fail('Non deve scrivere'); };
  assert.equal(getBrowserStorage({ localStorage: storage }), storage);
  assert.equal(storage.data.size, 0);
});

test('getter localStorage con SecurityError: accesso negato distinto da partita mancante', () => {
  let accesses = 0;
  const source = {
    get localStorage(): Storage {
      accesses++;
      throw new DOMException('Accesso negato', 'SecurityError');
    },
  };
  const storage = getBrowserStorage(source);
  assert.equal(storage, null);
  assert.equal(accesses, 1);
  const loaded = loadOrMigrate(storage, () => NOW);
  assert.equal(loaded.origin, 'read-only');
  assert.equal(loaded.session.status, 'unavailable');
  assert.equal(loaded.session.writable, false);
  assert.equal(loaded.written, false);
  assert.equal(loaded.report, undefined, 'nessuna migrazione');
  assert.equal(loaded.session.save.currency.fragments, 0);
  assert.equal(loaded.session.save.flags.welcomeBonusGranted, false);
  assert.equal(loaded.session.persist(newGameSave(NOW)), false);
  assert.equal(accesses, 1, 'nessun nuovo tentativo implicito di accesso');
});

test('getter con errore diverso da SecurityError: fallback sicuro senza eccezioni non gestite', () => {
  const source = { get localStorage(): Storage { throw new Error('Storage indisponibile'); } };
  const session = loadGameSave(getBrowserStorage(source), () => NOW);
  assert.equal(session.status, 'unavailable');
  assert.equal(session.writable, false);
  assert.equal(session.persist(defaultSave(NOW)), false);
  assert.equal(session.hasConflict(), false);
});

test('loadGameSave: assente, poi persist scrive e rilegge lo stesso stato', () => {
  const store = new FakeStorage();
  const s1 = loadGameSave(store, () => NOW);
  assert.equal(s1.status, 'missing');
  assert.equal(s1.writable, true);
  assert.equal(store.data.size, 0, 'la lettura non deve scrivere nulla');

  const next = newGameSave(NOW);
  assert.equal(s1.persist(next), true);
  const s2 = loadGameSave(store, () => NOW + 1);
  assert.equal(s2.status, 'ok');
  assert.deepEqual(s2.save, { ...next, updatedAt: NOW });
});

test('loadGameSave: salvataggio corrotto, copia di sicurezza identica e poi scrittura consentita', () => {
  const store = new FakeStorage();
  const raw = '{"version":1,"currency":{"fragments":500}';
  store.setItem(SAVE_KEY, raw);
  const s = loadGameSave(store, () => NOW);
  assert.equal(s.status, 'corrupt');
  assert.equal(s.writable, true);
  assert.equal(store.data.get(`${SAVE_KEY}.backup.${NOW}`), raw);
  assert.equal(store.data.get(SAVE_KEY), raw, 'prima di persist il contenuto originale è intatto');
  assert.equal(s.persist(s.save), true);
  assert.equal(store.data.get(`${SAVE_KEY}.backup.${NOW}`), raw, 'la copia resta dopo la scrittura');
});

test('loadGameSave: se la copia di sicurezza fallisce non si sovrascrive nulla', () => {
  const store = new FakeStorage();
  const raw = 'rotto';
  store.setItem(SAVE_KEY, raw);
  store.failSet = (k) => k.includes('.backup.');
  const s = loadGameSave(store, () => NOW);
  assert.equal(s.status, 'corrupt');
  assert.equal(s.writable, false);
  assert.equal(s.persist(newGameSave(NOW)), false);
  assert.equal(store.data.get(SAVE_KEY), raw);
});

test('loadGameSave: versione non supportata, sola lettura e dati intatti', () => {
  const store = new FakeStorage();
  const raw = JSON.stringify({ version: 2, player: { level: 30 } });
  store.setItem(SAVE_KEY, raw);
  const s = loadGameSave(store, () => NOW);
  assert.equal(s.status, 'unsupported');
  assert.equal(s.writable, false);
  assert.equal(s.persist(defaultSave(NOW)), false);
  assert.equal(store.data.get(SAVE_KEY), raw);
});

test('loadGameSave: storage illeggibile, sola lettura', () => {
  const store = new FakeStorage();
  store.failGet = true;
  const s = loadGameSave(store, () => NOW);
  assert.equal(s.status, 'unavailable');
  assert.equal(s.writable, false);
});

test('persist: errore di scrittura (quota) restituisce false senza lanciare', () => {
  const store = new FakeStorage();
  const s = loadGameSave(store, () => NOW);
  store.failSet = () => true;
  assert.equal(s.persist(newGameSave(NOW)), false);
});

test('persist: una sessione obsoleta non sovrascrive, anche con lo stesso timestamp', () => {
  const storage = new FakeStorage();
  storage.setItem(SAVE_KEY, serializeSave(newGameSave(NOW), NOW));
  const first = loadGameSave(storage, () => NOW);
  const stale = loadGameSave(storage, () => NOW);
  const next = { ...first.save, currency: { fragments: 50 } };
  assert.equal(first.persist(next), true);
  const raw = storage.getItem(SAVE_KEY);
  assert.equal(stale.persist(newGameSave(NOW)), false);
  assert.equal(stale.hasConflict(), true);
  assert.equal(storage.getItem(SAVE_KEY), raw);
  assert.equal(stale.persist(next), false, 'nessun tentativo successivo può sbloccare la sessione');
  assert.equal(first.persist({ ...next, currency: { fragments: 40 } }), true, 'il proprietario segue le sue scritture');
  assert.equal(first.hasConflict(), false);
});

test('persist: due avvii senza salvataggio non si sovrascrivono', () => {
  const storage = new FakeStorage();
  const first = loadGameSave(storage, () => NOW);
  const second = loadGameSave(storage, () => NOW);
  assert.equal(first.persist(newGameSave(NOW)), true);
  const raw = storage.getItem(SAVE_KEY);
  assert.equal(second.persist(defaultSave(NOW)), false);
  assert.equal(second.hasConflict(), true);
  assert.equal(storage.getItem(SAVE_KEY), raw);
});

for (const external of [null, '{rotto', '{"version":2}']) {
  test(`persist: modifica esterna ${external} conservata senza sovrascrittura`, () => {
    const storage = new FakeStorage();
    storage.setItem(SAVE_KEY, serializeSave(newGameSave(NOW), NOW));
    const session = loadGameSave(storage, () => NOW);
    if (external === null) storage.data.delete(SAVE_KEY);
    else storage.setItem(SAVE_KEY, external);
    assert.equal(session.persist(session.save), false);
    assert.equal(session.hasConflict(), true);
    assert.equal(storage.getItem(SAVE_KEY), external);
  });
}

test('persist: errore di lettura prima della scrittura non altera i dati ed è ritentabile', () => {
  const storage = new FakeStorage();
  const session = loadGameSave(storage, () => NOW);
  storage.failGet = true;
  assert.equal(session.persist(newGameSave(NOW)), false);
  assert.equal(session.hasConflict(), false);
  assert.equal(storage.data.size, 0);
  storage.failGet = false;
  assert.equal(session.persist(newGameSave(NOW)), true);
});

test('loadGameSave: un salvataggio parzialmente rotto conserva i dati validi e li riporta nelle issues', () => {
  const store = new FakeStorage();
  store.setItem(SAVE_KEY, JSON.stringify({ version: 1, currency: { fragments: 'molti' }, player: { level: 6, xp: 10 } }));
  const s = loadGameSave(store, () => NOW);
  assert.equal(s.status, 'ok');
  assert.equal(s.save.player.level, 6);
  assert.equal(s.save.currency.fragments, 0);
  assert.equal(s.issues.length, 1);
});
