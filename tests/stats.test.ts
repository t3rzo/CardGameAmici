import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { crc32, genStatsLegacy } from '../lib/game/stats';
import { RARITY_RANGES } from '../lib/rarity';

test('crc32 coincide con il vettore standard e con PHP', () => {
  assert.equal(crc32('123456789'), 0xcbf43926);
  assert.equal(crc32('Michele Castaldo'), 292788156);
});

// Valori calcolati a parte con zlib.crc32 applicando le formule di config/cards.php.
test('genStatsLegacy riproduce le statistiche del vecchio codice PHP', () => {
  assert.deepEqual(genStatsLegacy('Michele Castaldo', 'comune'), { forza: 19, velocità: 24, tecnica: 11, mentalità: 20 });
  assert.deepEqual(genStatsLegacy('Umberto Cesarini', 'mitico'), { forza: 93, velocità: 83, tecnica: 90, mentalità: 84 });
  assert.deepEqual(genStatsLegacy('Il Trio Tarallo', 'segreto'), { forza: 95, velocità: 97, tecnica: 95, mentalità: 95 });
});

test('ogni carta ha statistiche dentro l\'intervallo della sua rarità', () => {
  for (const card of CARDS) {
    const [min, max] = RARITY_RANGES[card.rarity];
    for (const value of Object.values(card.stats)) {
      assert.ok(value >= min && value <= max, `${card.name}: ${value} fuori da ${min}-${max}`);
    }
  }
});

test('i nomi delle carte sono unici', () => {
  assert.equal(new Set(CARDS.map((c) => c.name)).size, CARDS.length);
});
