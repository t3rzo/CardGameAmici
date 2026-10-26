import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGameStore } from '../lib/game/store';
import { newGameSave, parseSave } from '../lib/save';
import { SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';

const NOON = Date.parse('2026-10-26T11:00:00Z');
function fixture(now = NOON) {
  const storage = new FakeStorage();
  const initial = newGameSave(now);
  initial.currency.fragments = 2000;
  storage.setItem(SAVE_KEY, JSON.stringify(initial));
  const notices: string[] = [];
  let time = now;
  const open = () => createGameStore(storage, { clock: () => time, notify: m => notices.push(m) });
  return { storage, notices, store: open(), open, setTime: (n: number) => { time = n; } };
}
const status = (store: ReturnType<typeof createGameStore>, id: string) => store.getState().dailyTasks.tasks.find(t => t.id === id)!;
const pull = (store: ReturnType<typeof createGameStore>, n = 1) => { for (let i = 0; i < n; i++) assert.equal(store.summon(1, () => 0).ok, true); };

test('B11: tre evocazioni riuscite registrano il completamento e notificano senza accreditare il premio', () => {
  const { store, notices } = fixture();
  pull(store, 3);
  assert.ok(store.getState().dailyTasks, 'il pannello deve ricevere i progressi canonici');
  assert.equal(status(store, 'pull_3_gacha').completed, true);
  assert.equal(status(store, 'pull_3_gacha').claimed, false);
  assert.equal(store.getState().currency, 1850);
  assert.equal(notices.length, 1);
  assert.match(notices[0], /completat/i);
  assert.match(notices[0], /Riscuoti/);
});

test('B11: ×10 e duplicati completano evocazioni e raccolta, con una sola notifica raggruppata', () => {
  const { store, notices } = fixture();
  assert.equal(store.summon(10, () => 0).ok, true);
  assert.equal(Object.keys(store.getState().collection).length, 2, 'la ×10 deterministica contiene duplicati');
  for (const id of ['pull_3_gacha', 'collect_5_cards']) assert.equal(status(store, id).completed, true);
  assert.equal(store.getState().dailyTasks.claimable, 2);
  assert.equal(store.getState().currency, 1500);
  assert.equal(notices.length, 1);
  assert.match(notices[0], /Tira 3|evocazioni/i);
  assert.match(notices[0], /Raccogli 5/);
  pull(store);
  assert.equal(notices.length, 1, 'nessuna nuova notifica per una missione già completa');
});

test('B11: riscossione atomica unica, doppio clic e riavvio non duplicano Fragment', () => {
  const { store, storage, open } = fixture();
  pull(store, 3);
  const before = store.getState().currency;
  let writes = 0;
  storage.failSet = () => { writes++; return false; };
  assert.equal(store.claimDailyTask('pull_3_gacha', '2026-10-26'), true);
  assert.equal(store.getState().currency, before + 80);
  assert.equal(writes, 1, 'premio e flag sono salvati insieme');
  assert.equal(store.claimDailyTask('pull_3_gacha', '2026-10-26'), false);
  assert.equal(writes, 1);
  const reloaded = open();
  assert.equal(status(reloaded, 'pull_3_gacha').claimed, true);
  assert.equal(reloaded.claimDailyTask('pull_3_gacha', '2026-10-26'), false);
  assert.equal(reloaded.getState().currency, 1930);
});

test('B11: vittorie una/tre avanzano senza dover riscuotere prima e persistono fra sessioni', () => {
  const { store, open, notices } = fixture();
  assert.equal(store.recordBattleWin(), true);
  assert.equal(status(store, 'win_1_battle').completed, true);
  assert.equal(status(store, 'win_3_battle').progress, 1);
  const reloaded = open();
  reloaded.recordBattleWin();
  reloaded.recordBattleWin();
  assert.equal(status(reloaded, 'win_3_battle').completed, true);
  assert.equal(notices.length, 2);
  assert.equal(reloaded.claimDailyTask('win_3_battle', '2026-10-26'), true);
  assert.equal(reloaded.claimDailyTask('win_1_battle', '2026-10-26'), true);
  assert.equal(reloaded.getState().currency, 2170);
});

test('B11: richieste incomplete, sconosciute o relative a ieri non scrivono né premiano', () => {
  const { store, storage } = fixture();
  const before = storage.getItem(SAVE_KEY);
  for (const id of ['pull_3_gacha', 'win_3_battle', '__proto__', 'constructor', 'inesistente']) assert.equal(store.claimDailyTask(id, '2026-10-26'), false);
  assert.equal(storage.getItem(SAVE_KEY), before);
  pull(store, 3);
  assert.equal(store.claimDailyTask('pull_3_gacha', '2026-10-25'), false);
  assert.equal(store.getState().currency, 1850);
});

test('B11: quota esaurita durante Riscuoti conserva premio e flag per un successivo tentativo', () => {
  const { store, storage, open } = fixture();
  pull(store, 3);
  const before = storage.getItem(SAVE_KEY);
  storage.failSet = () => true;
  assert.equal(store.claimDailyTask('pull_3_gacha', '2026-10-26'), false);
  assert.equal(store.getState().currency, 1850);
  assert.equal(status(store, 'pull_3_gacha').claimed, false);
  assert.equal(storage.getItem(SAVE_KEY), before);
  storage.failSet = () => false;
  assert.equal(store.claimDailyTask('pull_3_gacha', '2026-10-26'), true);
  assert.equal(open().getState().currency, 1930);
});

test('B11: conflitto fra schede e storage non disponibile impediscono riscossioni e progressi', () => {
  const { store, storage } = fixture();
  pull(store, 3);
  const other = JSON.parse(storage.getItem(SAVE_KEY)!);
  other.currency.fragments = 123;
  storage.setItem(SAVE_KEY, JSON.stringify(other));
  const before = storage.getItem(SAVE_KEY);
  assert.equal(store.claimDailyTask('pull_3_gacha', '2026-10-26'), false);
  assert.equal(store.recordBattleWin(), false);
  assert.equal(storage.getItem(SAVE_KEY), before);
  const unavailable = createGameStore(null, { clock: () => NOON });
  assert.equal(unavailable.recordBattleWin(), false);
  assert.equal(unavailable.claimDailyTask('win_1_battle', '2026-10-26'), false);
});

test('B11: evocazioni fallite per fondi/quota non avanzano e non notificano completamenti', () => {
  const { store, storage, notices } = fixture();
  pull(store, 2);
  storage.failSet = () => true;
  assert.equal(store.summon(1, () => 0).ok, false);
  assert.equal(status(store, 'pull_3_gacha').progress, 2);
  assert.equal(notices.some(m => /completat/i.test(m)), false);
  storage.failSet = () => false;
  store.spend(1900);
  assert.equal(store.summon(1, () => 0).ok, false);
  assert.equal(status(store, 'pull_3_gacha').progress, 2);
});

test('B11: cambio giorno italiano azzera solo la vista corrente, conserva storia e blocca il claim scaduto', () => {
  const f = fixture(Date.parse('2026-10-26T22:59:59Z'));
  pull(f.store, 3);
  assert.equal(f.store.getState().dailyTasks.day, '2026-10-26');
  const saved = f.storage.getItem(SAVE_KEY);
  f.setTime(Date.parse('2026-10-26T23:00:00Z'));
  let updates = 0;
  f.store.subscribe(() => updates++);
  f.store.refreshDailyTasks();
  assert.equal(updates, 1);
  assert.equal(f.store.getState().dailyTasks.day, '2026-10-27');
  assert.equal(status(f.store, 'pull_3_gacha').progress, 0);
  assert.equal(f.store.claimDailyTask('pull_3_gacha', '2026-10-26'), false);
  assert.equal(f.storage.getItem(SAVE_KEY), saved, 'il reset visivo non scrive né elimina la storia');
  f.store.refreshDailyTasks();
  assert.equal(updates, 1);
  pull(f.store, 3);
  assert.equal(f.store.claimDailyTask('pull_3_gacha', '2026-10-27'), true);
  assert.ok(JSON.parse(f.storage.getItem(SAVE_KEY)!).dailyProgress['2026-10-26']);
});

test('B11: giorno Europe/Rome rispetta mezzanotte estiva e passaggio ora legale/solare', () => {
  for (const [time, day] of [
    ['2026-07-01T21:59:59Z', '2026-07-01'], ['2026-07-01T22:00:00Z', '2026-07-02'],
    ['2026-10-25T00:30:00Z', '2026-10-25'], ['2026-10-25T01:30:00Z', '2026-10-25'],
    ['2026-03-29T00:30:00Z', '2026-03-29'], ['2026-03-29T01:30:00Z', '2026-03-29'],
  ]) assert.equal(fixture(Date.parse(time)).store.getState().dailyTasks.day, day);
});

test('B11: flag canonici preesistenti sono premi già riscossi, chiavi legacy e dati sconosciuti restano', () => {
  const f = fixture();
  const raw = JSON.parse(f.storage.getItem(SAVE_KEY)!);
  raw.dailyTasks = { '2026-10-26': { win_1_battle: true, unknown: true } };
  raw.futureData = { keep: 42 };
  f.storage.setItem(SAVE_KEY, JSON.stringify(raw));
  f.storage.setItem('dailyTasks', '{"legacy":"preserve"}');
  const store = f.open();
  assert.equal(status(store, 'win_1_battle').claimed, true);
  assert.equal(store.claimDailyTask('win_1_battle', '2026-10-26'), false);
  store.recordBattleWin();
  const after = JSON.parse(f.storage.getItem(SAVE_KEY)!);
  assert.deepEqual(after.futureData, { keep: 42 });
  assert.equal(after.dailyTasks['2026-10-26'].unknown, true);
  assert.equal(f.storage.getItem('dailyTasks'), '{"legacy":"preserve"}');
});

test('B11: backup e import conservano contatori e riscossione, senza nuove notifiche di completamento', () => {
  const a = fixture();
  pull(a.store, 3);
  a.store.claimDailyTask('pull_3_gacha', '2026-10-26');
  const backup = a.storage.getItem(SAVE_KEY)!;
  const b = fixture();
  assert.equal(b.store.importBackup(backup).ok, true);
  assert.equal(status(b.store, 'pull_3_gacha').claimed, true);
  assert.equal(status(b.store, 'collect_5_cards').progress, 3);
  assert.equal(b.store.claimDailyTask('pull_3_gacha', '2026-10-26'), false);
  assert.equal(b.store.getState().currency, 1930);
  assert.equal(b.notices.length, 0);
});

test('B11: parsing progressi opzionali ripara valori corrotti, preserva date valide e vecchi salvataggi', () => {
  const raw = newGameSave(NOON) as unknown as Record<string, unknown>;
  raw.dailyProgress = { '2026-10-26': { wins: -1, pulls: 2, cards: '5' }, bad: { wins: 99 }, '2026-10-25': { wins: 1, pulls: 1, cards: 1 } };
  const parsed = parseSave(JSON.stringify(raw), NOON);
  assert.equal(parsed.status, 'ok');
  if (parsed.status !== 'ok') return;
  assert.deepEqual(parsed.save.dailyProgress, { '2026-10-26': { wins: 0, pulls: 2, cards: 0 }, '2026-10-25': { wins: 1, pulls: 1, cards: 1 } });
  assert.ok(parsed.issues.length >= 3);
  const old = parseSave(JSON.stringify(newGameSave(NOON)), NOON);
  assert.equal(old.status, 'ok');
  if (old.status === 'ok') assert.deepEqual(old.issues, []);
});
