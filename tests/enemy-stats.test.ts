import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../lib/data/enemies';
import { STAT_KEYS } from '../lib/game/stats';

// Valori del porting precedente (e del vecchio enemies.php): il passaggio ai nomi canonici non deve cambiarli.
const EXPECTED: Record<string, [attack: number, health: number, defense: number, speed: number]> = {
  'Mario Postongino': [15, 60, 5, 10],
  'Matteo Iazzetta': [22, 90, 8, 14],
  'Cesarini Shadow': [30, 140, 12, 16],
  'Bruno il Pinguino': [35, 200, 18, 8],
  'Stepan il Guerriero': [45, 280, 20, 22],
  'Umberto il Dio': [55, 400, 30, 25],
};

test('ogni nemico ha le quattro statistiche canoniche come numeri finiti', () => {
  for (const e of ENEMIES) {
    assert.deepEqual(Object.keys(e.stats).sort(), [...STAT_KEYS].sort(), e.nome);
    for (const k of STAT_KEYS) assert.ok(Number.isFinite(e.stats[k]) && e.stats[k] > 0, `${e.nome}.${k}`);
  }
});

test('i valori dei nemici non sono cambiati', () => {
  assert.deepEqual(ENEMIES.map((e) => e.nome).sort(), Object.keys(EXPECTED).sort());
  for (const e of ENEMIES) {
    const [attack, health, defense, speed] = EXPECTED[e.nome];
    assert.deepEqual(e.stats, { attack, health, defense, speed }, e.nome);
  }
});

test('nome, livello e ricompense restano al loro posto', () => {
  for (const e of ENEMIES) {
    assert.ok(e.lvl > 0 && e.xpDrop > 0, e.nome);
    assert.ok(e.ffMin > 0 && e.ffMax >= e.ffMin, e.nome);
    assert.match(e.img, /\.(png|jpe?g)$/, e.nome);
  }
});
