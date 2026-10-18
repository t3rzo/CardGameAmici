import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { HP_MULTIPLIER, playerBattleStats } from '../lib/game/battle';
import { genStatsLegacy } from '../lib/game/stats';

// Formula del combattimento di prima, ricalcolata dal generatore storico: forza, mentalità×5, tecnica, velocità.
test('le statistiche di combattimento di ogni carta coincidono con quelle di prima', () => {
  for (const card of CARDS) {
    const old = genStatsLegacy(card.name, card.rarity);
    assert.deepEqual(
      playerBattleStats(card),
      { attack: old.forza, health: old.mentalità * HP_MULTIPLIER, defense: old.tecnica, speed: old.velocità },
      card.name,
    );
  }
});

test('la vita di combattimento è sempre positiva e il moltiplicatore è 5', () => {
  assert.equal(HP_MULTIPLIER, 5);
  for (const card of CARDS) assert.ok(playerBattleStats(card).health >= card.stats.health * 5, card.name);
});
