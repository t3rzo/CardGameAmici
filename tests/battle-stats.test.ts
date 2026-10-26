import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { HP_MULTIPLIER, playerBattleStats } from '../lib/game/battle';

test('senza equipaggiamento il combattimento usa la carta corrente e critico base', () => {
  for (const card of CARDS) {
    const s = card.stats;
    assert.deepEqual(
      playerBattleStats(card),
      { attack: s.attack, health: s.health * HP_MULTIPLIER, defense: s.defense, speed: s.speed, critChance: .1 },
      card.name,
    );
  }
});

test('il moltiplicatore della vita è 5 e vale per ogni carta', () => {
  assert.equal(HP_MULTIPLIER, 5);
  for (const card of CARDS) assert.equal(playerBattleStats(card).health, card.stats.health * 5, card.name);
});
