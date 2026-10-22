import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromLegacy } from '../lib/game/stats';

test('mappatura canonica: forza→attack, mentalità→health, tecnica→defense, velocità→speed', () => {
  assert.deepEqual(fromLegacy({ forza: 1, mentalità: 2, tecnica: 3, velocità: 4 }), { attack: 1, health: 2, defense: 3, speed: 4 });
});
