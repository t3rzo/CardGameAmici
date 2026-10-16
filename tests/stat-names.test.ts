import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { fromLegacy, fromRpg, genStatsLegacy, parseStats, STAT_KEYS, toLegacy, toRpg } from '../lib/game/stats';

test('mappatura canonica: forza→attack, mentalità→health, tecnica→defense, velocità→speed', () => {
  assert.deepEqual(fromLegacy({ forza: 1, mentalità: 2, tecnica: 3, velocità: 4 }), { attack: 1, health: 2, defense: 3, speed: 4 });
  assert.deepEqual(fromRpg({ attacco: 1, vita: 2, difesa: 3, velocità: 4 }), { attack: 1, health: 2, defense: 3, speed: 4 });
});

test('le conversioni sono una l\'inversa dell\'altra, per ogni carta', () => {
  for (const card of CARDS) {
    assert.deepEqual(fromLegacy(toLegacy(card.stats)), card.stats, card.name);
    assert.deepEqual(fromRpg(toRpg(card.stats)), card.stats, card.name);
    assert.deepEqual(toLegacy(card.stats), genStatsLegacy(card.name, card.rarity), `${card.name}: formato storico invariato`);
  }
});

test('parseStats legge tutti i formati noti', () => {
  const expected = { attack: 10, health: 20, defense: 30, speed: 40 };
  assert.deepEqual(parseStats({ forza: 10, mentalità: 20, tecnica: 30, velocità: 40 }), expected);
  assert.deepEqual(parseStats({ attacco: 10, vita: 20, difesa: 30, velocità: 40 }), expected);
  assert.deepEqual(parseStats({ attack: 10, health: 20, defense: 30, speed: 40 }), expected);
  assert.deepEqual(parseStats({ forza: 10, mentalita: 20, tecnica: 30, velocita: 40 }), expected, 'varianti senza accento (vecchio battle_view.php)');
});

test('parseStats: "à" in forma scomposta (NFD) equivale a quella normale', () => {
  const nfd = 'velocita\u0300';
  const nfc = 'velocità';
  assert.notEqual(nfd, nfc);
  assert.deepEqual(parseStats({ forza: 1, 'mentalita\u0300': 2, tecnica: 3, [nfd]: 4 }), { attack: 1, health: 2, defense: 3, speed: 4 });
});

test('parseStats: dati incompleti o non validi non vengono completati con valori inventati', () => {
  assert.equal(parseStats({ forza: 50 }), undefined);
  assert.equal(parseStats({ forza: 1, mentalità: 2, tecnica: 3 }), undefined);
  assert.equal(parseStats({ forza: 1, mentalità: 2, tecnica: 3, velocità: '4' }), undefined);
  assert.equal(parseStats({ forza: 1, mentalità: 2, tecnica: 3, velocità: NaN }), undefined);
  for (const bad of [null, undefined, 5, 'x', [], [1, 2, 3, 4]]) assert.equal(parseStats(bad), undefined);
});

test('parseStats: con 0 come valore valido non scatta nessun fallback', () => {
  assert.deepEqual(parseStats({ forza: 0, mentalità: 0, tecnica: 0, velocità: 0 }), { attack: 0, health: 0, defense: 0, speed: 0 });
});

test('i nemici espongono tutte le statistiche con valori numerici', () => {
  for (const e of ENEMIES) {
    const stats = parseStats(e);
    assert.ok(stats, e.nome);
    assert.deepEqual(STAT_KEYS.map((k) => Number.isFinite(stats[k])), [true, true, true, true]);
  }
});
