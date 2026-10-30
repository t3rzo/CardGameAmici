import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../lib/data/enemies';
import { STAT_KEYS } from '../lib/game/stats';

// Il bilanciamento cambia le statistiche, non identità, livelli o ricompense.
const REWARDS: Record<string, [lvl: number, xp: number, ffMin: number, ffMax: number]> = {
  'Stepan Il Parthenopeo': [12, 110, 18, 35],
  'Pinguino (Posa Akainu)': [16, 110, 18, 35],
  'Mario Postongino': [3, 20, 5, 12],
  'Matteo Iazzetta': [5, 35, 8, 16],
  'Cesarini Shadow': [8, 55, 12, 22],
  'Bruno il Pinguino': [10, 80, 15, 28],
  'Stepan il Guerriero': [12, 110, 18, 35],
  'Umberto il Dio': [15, 160, 25, 45],
};

test('ogni nemico ha le quattro statistiche canoniche come numeri finiti', () => {
  for (const e of ENEMIES) {
    assert.deepEqual(Object.keys(e.stats).sort(), [...STAT_KEYS].sort(), e.nome);
    for (const k of STAT_KEYS) assert.ok(Number.isFinite(e.stats[k]) && e.stats[k] > 0, `${e.nome}.${k}`);
  }
});

test('il bilanciamento conserva identita livelli e ricompense dei nemici', () => {
  assert.deepEqual(ENEMIES.map((e) => e.nome).sort(), Object.keys(REWARDS).sort());
  for (const e of ENEMIES) {
    assert.deepEqual([e.lvl, e.xpDrop, e.ffMin, e.ffMax], REWARDS[e.nome], e.nome);
  }
});

test('nome, livello e ricompense restano al loro posto', () => {
  for (const e of ENEMIES) {
    assert.ok(e.lvl > 0 && e.xpDrop > 0, e.nome);
    assert.ok(e.ffMin > 0 && e.ffMax >= e.ffMin, e.nome);
    assert.match(e.img, /\.(png|jpe?g)$/, e.nome);
  }
});
