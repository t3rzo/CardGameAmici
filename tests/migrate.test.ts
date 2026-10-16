import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEGACY_KEYS, migrateLegacy, type LegacyRaw } from '../lib/migrate';
import { WELCOME_BONUS, newGameSave, parseSave, serializeSave } from '../lib/save';
import { SAVE_KEY, loadOrMigrate } from '../lib/storage';
import { FakeStorage } from './fakeStorage';

const NOW = 1_800_000_000_000;
const clock = () => NOW;

const PUGNALE = { nome: 'Pugnale da Cucina', slot: 'weapon', rarity: 'comune', desc: 'x', icon: '🔪', attacco: 5, velocità: 2 };
const MAGLIA = { nome: 'Maglia di Lana', slot: 'armor', rarity: 'comune', desc: 'x', icon: '🧥', vita: 10, difesa: 3 };

/** Dati legacy così come li scrivono GameProvider e le vecchie pagine PHP. */
function seedLegacy(store: FakeStorage) {
  store.setItem('gachaCurrency', '320');
  store.setItem('welcomeBonus', 'true');
  store.setItem('cardGameSave', JSON.stringify({ level: 4, xp: 250, equipped: { 'Michele Castaldo': { weapon: PUGNALE, armor: MAGLIA } } }));
  store.setItem(
    'cardGameCollection',
    JSON.stringify({
      'Michele Castaldo': { rarity: 'comune', collectedAt: 1000, stats: {}, stats_rpg: {}, level: 3, xp: 40, equipped: {} },
      // voce scritta dal vecchio search.php: niente level/xp/stats_rpg
      'Marco Manna': { rarity: 'raro', collectedAt: 2000, stats: { forza: 50 } },
    }),
  );
  store.setItem('equippedItems', JSON.stringify({ potions: 2, inventory: [PUGNALE, PUGNALE, 'Anello del Ritardo'] }));
}

const snapshot = (store: FakeStorage, exclude = SAVE_KEY) =>
  JSON.stringify([...store.data.entries()].filter(([k]) => k !== exclude).sort());

test('nessun dato precedente: nuova partita con bonus, scritta subito', () => {
  const store = new FakeStorage();
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'new-game');
  assert.equal(r.written, true);
  assert.equal(r.session.save.currency.fragments, WELCOME_BONUS);
  assert.equal(r.session.save.flags.welcomeBonusGranted, true);
  assert.deepEqual([...store.data.keys()], [SAVE_KEY], 'nessuna chiave legacy creata');
});

test('dati legacy completi: tutto recuperato nello schema canonico', () => {
  const store = new FakeStorage();
  seedLegacy(store);
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'migrated');
  assert.equal(r.written, true);
  const s = r.session.save;
  assert.deepEqual(s.player, { level: 4, xp: 250 });
  assert.equal(s.currency.fragments, 320);
  assert.equal(s.flags.welcomeBonusGranted, true);
  assert.deepEqual(s.collection['Michele Castaldo'], { collectedAt: 1000, level: 3, xp: 40 });
  assert.deepEqual(s.collection['Marco Manna'], { collectedAt: 2000, level: 1, xp: 0 });
  assert.deepEqual(s.equipment['Michele Castaldo'], { weapon: 'Pugnale da Cucina', armor: 'Maglia di Lana' });
  assert.deepEqual(s.inventory, { potions: 2, items: ['Pugnale da Cucina', 'Pugnale da Cucina', 'Anello del Ritardo'] });
  assert.deepEqual(r.report, { migrated: ['gachaCurrency', 'welcomeBonus', 'cardGameSave', 'cardGameCollection', 'equippedItems'], skipped: [] });
});

test('il risultato migrato è un salvataggio canonico valido, senza riparazioni', () => {
  const store = new FakeStorage();
  seedLegacy(store);
  loadOrMigrate(store, clock);
  const parsed = parseSave(store.data.get(SAVE_KEY) ?? null, NOW);
  assert.equal(parsed.status, 'ok');
  if (parsed.status === 'ok') assert.deepEqual(parsed.issues, []);
});

test('le chiavi legacy restano intatte come copia di sicurezza', () => {
  const store = new FakeStorage();
  seedLegacy(store);
  const before = snapshot(store);
  loadOrMigrate(store, clock);
  assert.equal(snapshot(store), before);
});

test('migrazione ripetuta: nessun duplicato di valuta, carte o bonus', () => {
  const store = new FakeStorage();
  seedLegacy(store);
  const first = loadOrMigrate(store, clock);
  const second = loadOrMigrate(store, () => NOW + 5000);
  const third = loadOrMigrate(store, () => NOW + 9000);
  assert.equal(second.origin, 'existing');
  assert.equal(third.origin, 'existing');
  assert.equal(second.written, false);
  assert.equal(second.session.save.currency.fragments, 320);
  assert.deepEqual(second.session.save.collection, first.session.save.collection);
  assert.deepEqual(third.session.save.inventory, first.session.save.inventory);
});

test('scrittura fallita alla prima prova: i dati legacy restano e il secondo tentativo dà lo stesso risultato', () => {
  const store = new FakeStorage();
  seedLegacy(store);
  const before = snapshot(store);
  store.failSet = (k) => k === SAVE_KEY;
  const first = loadOrMigrate(store, clock);
  assert.equal(first.origin, 'migrated');
  assert.equal(first.written, false);
  assert.equal(store.data.has(SAVE_KEY), false);
  assert.equal(snapshot(store), before);

  store.failSet = () => false;
  const second = loadOrMigrate(store, clock);
  assert.equal(second.origin, 'migrated');
  assert.equal(second.written, true);
  assert.deepEqual(second.session.save, first.session.save);
  assert.equal(loadOrMigrate(store, clock).origin, 'existing');
});

test('conflitto: se esiste un salvataggio canonico valido, i dati legacy vengono ignorati', () => {
  const store = new FakeStorage();
  const canonical = newGameSave(NOW);
  canonical.currency.fragments = 7;
  store.setItem(SAVE_KEY, serializeSave(canonical, NOW));
  seedLegacy(store);
  const before = snapshot(store);
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'existing');
  assert.equal(r.session.save.currency.fragments, 7);
  assert.deepEqual(r.session.save.collection, {});
  assert.equal(snapshot(store), before);
});

test('dati legacy parziali o rotti: ogni chiave si migra per conto suo', () => {
  const store = new FakeStorage();
  store.setItem('gachaCurrency', 'molti');
  store.setItem('cardGameSave', JSON.stringify({ level: 6, xp: 'tanto' }));
  store.setItem('cardGameCollection', '{rotto');
  store.setItem('equippedItems', JSON.stringify({ potions: -3, inventory: [PUGNALE, 42, null] }));
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'migrated');
  const s = r.session.save;
  assert.equal(s.currency.fragments, 0);
  assert.deepEqual(s.player, { level: 6, xp: 0 });
  assert.deepEqual(s.collection, {});
  assert.deepEqual(s.inventory, { potions: 0, items: ['Pugnale da Cucina'] });
  assert.equal(r.report?.skipped.length, 5);
  assert.deepEqual(r.report?.migrated, ['cardGameSave', 'equippedItems']);
});

test('valori numerici limite: zero e negativi', () => {
  const zero = migrateLegacy({ ...emptyRaw(), gachaCurrency: '0' }, NOW);
  assert.equal(zero.kind === 'migrated' && zero.save.currency.fragments, 0);
  for (const bad of ['-5', '', '  ', '1.5', '0x10', '12abc']) {
    const r = migrateLegacy({ ...emptyRaw(), gachaCurrency: bad }, NOW);
    assert.equal(r.kind === 'migrated' && r.report.skipped.length, 1, `"${bad}"`);
  }
  const padded = migrateLegacy({ ...emptyRaw(), gachaCurrency: ' 150 ' }, NOW);
  assert.equal(padded.kind === 'migrated' && padded.save.currency.fragments, 150);
});

test('bonus di benvenuto: mai assegnato a chi ha già dati, mai due volte', () => {
  const onlyFlag = new FakeStorage();
  onlyFlag.setItem('welcomeBonus', 'true');
  const a = loadOrMigrate(onlyFlag, clock);
  assert.equal(a.session.save.currency.fragments, 0);
  assert.equal(a.session.save.flags.welcomeBonusGranted, true);

  const dataNoFlag = new FakeStorage();
  dataNoFlag.setItem('gachaCurrency', '150');
  const b = loadOrMigrate(dataNoFlag, clock);
  assert.equal(b.origin, 'migrated');
  assert.equal(b.session.save.currency.fragments, 150, 'nessun bonus aggiunto');
  assert.equal(b.session.save.flags.welcomeBonusGranted, false);
});

test('dailyTask e dailyTasks legacy non contano come dati: parte una nuova partita', () => {
  const store = new FakeStorage();
  store.setItem('dailyTask', '{"date":"x"}');
  store.setItem('dailyTasks', '{}');
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'new-game');
  assert.equal(r.session.save.currency.fragments, WELCOME_BONUS);
});

test('salvataggio canonico corrotto: ripartenza da predefiniti, legacy non usati, copia conservata', () => {
  const store = new FakeStorage();
  store.setItem(SAVE_KEY, '{rotto');
  seedLegacy(store);
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'reset');
  assert.equal(r.session.save.currency.fragments, 0);
  assert.equal(store.data.get(`${SAVE_KEY}.backup.${NOW}`), '{rotto');
});

test('versione non supportata o storage illeggibile: sola lettura, nulla viene scritto', () => {
  const unsupported = new FakeStorage();
  unsupported.setItem(SAVE_KEY, JSON.stringify({ version: 2 }));
  seedLegacy(unsupported);
  const before = snapshot(unsupported, '');
  const r = loadOrMigrate(unsupported, clock);
  assert.equal(r.origin, 'read-only');
  assert.equal(r.session.persist(newGameSave(NOW)), false);
  assert.equal(snapshot(unsupported, ''), before);

  const broken = new FakeStorage();
  broken.failGet = true;
  assert.equal(loadOrMigrate(broken, clock).origin, 'read-only');
});

test('la lettura dei dati legacy che fallisce non crea una nuova partita per errore', () => {
  const store = new FakeStorage();
  let calls = 0;
  const original = store.getItem.bind(store);
  store.getItem = (k: string) => {
    calls++;
    if (calls > 1) throw new Error('storage non disponibile'); // la prima lettura (cardGame) riesce, le legacy no
    return original(k);
  };
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'read-only');
  assert.equal(r.written, false);
  assert.equal(store.data.size, 0);
});

test('chiave __proto__ nei dati legacy non altera i prototipi', () => {
  const store = new FakeStorage();
  store.setItem('cardGameCollection', '{"__proto__":{"polluted":true},"Marco Manna":{"collectedAt":5}}');
  store.setItem('cardGameSave', '{"equipped":{"__proto__":{"weapon":"X"}}}');
  const r = loadOrMigrate(store, clock);
  assert.equal(r.origin, 'migrated');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(({} as Record<string, unknown>).weapon, undefined);
  assert.deepEqual(r.session.save.collection['Marco Manna'], { collectedAt: 5, level: 1, xp: 0 });
});

test('migrateLegacy è pura: senza dati restituisce "none"', () => {
  assert.deepEqual(migrateLegacy(emptyRaw(), NOW), { kind: 'none' });
  assert.equal(LEGACY_KEYS.length, 5);
});

function emptyRaw(): LegacyRaw {
  return { gachaCurrency: null, welcomeBonus: null, cardGameSave: null, cardGameCollection: null, equippedItems: null };
}
