import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, findCard } from '../lib/data/cards';
import { cardPoints, makeEntry } from '../lib/game/collection';
import { genStats, genStatsLegacy, sumStats } from '../lib/game/stats';

test('le statistiche di ogni carta sono quelle canoniche, derivate da nome e rarità', () => {
  for (const card of CARDS) {
    assert.deepEqual(card.stats, genStats(card.name, card.rarity), card.name);
    assert.deepEqual(Object.keys(card.stats).sort(), ['attack', 'defense', 'health', 'speed'], card.name);
  }
});

// Blocca il formato storico: finché lo schema v1 non è collegato (task 1.6), le voci di
// collezione devono restare identiche a quelle scritte prima, così i salvataggi esistenti si leggono ancora.
test('makeEntry scrive il formato storico invariato', () => {
  for (const card of CARDS) {
    const legacy = genStatsLegacy(card.name, card.rarity);
    assert.deepEqual(makeEntry(card, 1), {
      rarity: card.rarity,
      collectedAt: 1,
      stats: legacy,
      stats_rpg: { attacco: legacy.forza, vita: legacy.mentalità, difesa: legacy.tecnica, velocità: legacy.velocità },
      level: 1,
      xp: 0,
      equipped: {},
    });
  }
});

test('cardPoints: somma dalle definizioni, 0 per carte inesistenti', () => {
  const mike = findCard('Michele Castaldo');
  assert.ok(mike);
  assert.equal(cardPoints('Michele Castaldo'), 19 + 20 + 11 + 24);
  assert.equal(cardPoints('Michele Castaldo'), sumStats(mike.stats));
  assert.equal(cardPoints('Carta Che Non Esiste'), 0);
});

test('sumStats somma le quattro statistiche', () => {
  assert.equal(sumStats({ attack: 1, health: 2, defense: 3, speed: 4 }), 10);
  assert.equal(sumStats({ attack: 0, health: 0, defense: 0, speed: 0 }), 0);
});
