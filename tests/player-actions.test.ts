import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolvePlayerAction } from '../lib/game/player-actions';

test('Rapidità: prima azione lascia il controllo al giocatore, seconda al nemico; turno normale invariato', () => {
  const first = resolvePlayerAction(2, 100);
  assert.deepEqual(first, { actionsRemaining: 1, next: 'player' });
  assert.deepEqual(resolvePlayerAction(first.actionsRemaining, 80), { actionsRemaining: 0, next: 'enemy' });
  assert.deepEqual(resolvePlayerAction(1, 60), { actionsRemaining: 0, next: 'enemy' });
});

test('Rapidità: vittoria al primo colpo annulla la seconda azione e la risposta nemica', () => {
  for (const enemyHp of [0, -10]) {
    assert.deepEqual(resolvePlayerAction(2, enemyHp), { actionsRemaining: 0, next: 'victory' });
    assert.deepEqual(resolvePlayerAction(1, enemyHp), { actionsRemaining: 0, next: 'victory' });
  }
});

test('Rapidità: fuga rinuncia al residuo, senza azioni negative', () => {
  for (const remaining of [2, 1, 0]) {
    assert.deepEqual(resolvePlayerAction(remaining, 100, true), { actionsRemaining: 0, next: 'enemy' });
  }
  assert.deepEqual(resolvePlayerAction(0, 100), { actionsRemaining: 0, next: 'enemy' });
});
