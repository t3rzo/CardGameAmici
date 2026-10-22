import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { genStats, sumStats } from '../lib/game/stats';

test('le statistiche di ogni carta sono quelle canoniche, derivate da nome e rarità', () => {
  for (const card of CARDS) {
    assert.deepEqual(card.stats, genStats(card.name, card.rarity), card.name);
    assert.deepEqual(Object.keys(card.stats).sort(), ['attack', 'defense', 'health', 'speed'], card.name);
  }
});

test('sumStats somma le quattro statistiche', () => {
  assert.equal(sumStats({ attack: 1, health: 2, defense: 3, speed: 4 }), 10);
  assert.equal(sumStats({ attack: 0, health: 0, defense: 0, speed: 0 }), 0);
});
