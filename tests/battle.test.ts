import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCard } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { ZONES } from '../lib/data/zones';
import {
  calcDamage,
  nextZone,
  pickEnemy,
  playerBattleStats,
  resolveDefeat,
  resolveVictory,
  xpToReach,
} from '../lib/game/battle';
import { DEFAULT_SAVE } from '../lib/types';

test('calcDamage: minimo 3, critico x1.5', () => {
  assert.deepEqual(calcDamage(1, 100, () => 0.99), { dmg: 3, isCrit: false });
  assert.deepEqual(calcDamage(100, 0, () => 0.99), { dmg: 100, isCrit: false });
  assert.deepEqual(calcDamage(100, 0, () => 0.05), { dmg: 150, isCrit: true });
});

test('playerBattleStats legge le statistiche con accento (nessun fallback silenzioso)', () => {
  const card = findCard('Michele Castaldo');
  assert.ok(card);
  assert.deepEqual(playerBattleStats(card), { attacco: 19, vita: 100, maxVita: 100, difesa: 11, velocità: 24 });
  assert.equal(playerBattleStats(undefined).vita, 100);
});

test('i nemici hanno velocità definita', () => {
  for (const e of ENEMIES) assert.ok(Number.isFinite(e.velocità), e.nome);
});

test('pickEnemy: usa il pool della zona, altrimenti tutti i nemici; livello minimo della zona', () => {
  const foresta = ZONES[0];
  const inForesta = pickEnemy(foresta);
  assert.ok(['Francesco Orciuoli', 'Matteo Iazzetta'].includes(inForesta.nome));
  assert.ok(inForesta.lvl >= foresta.livelloMin);
  const torre = ZONES[2];
  // il pool della torre non corrisponde a nessun nemico: fallback su tutti
  const inTorre = pickEnemy(torre);
  assert.ok(ENEMIES.some((e) => e.nome === inTorre.nome));
  assert.ok(inTorre.lvl >= torre.livelloMin);
});

test('resolveVictory: livello sale esattamente alla soglia e il resto di XP si conserva', () => {
  const enemy = ENEMIES[0]; // xpDrop 20
  const edge = resolveVictory({ ...DEFAULT_SAVE, xp: xpToReach(2) - 20 }, enemy, 1, () => 0.99);
  assert.equal(edge.levelUp, true);
  assert.equal(edge.save.level, 2);
  assert.equal(edge.save.xp, 0);
  const below = resolveVictory({ ...DEFAULT_SAVE, xp: xpToReach(2) - 21 }, enemy, 1, () => 0.99);
  assert.equal(below.levelUp, false);
  assert.equal(below.save.xp, xpToReach(2) - 1);
});

test('resolveVictory: ricompensa Fragment dentro l\'intervallo e drop deterministici', () => {
  const enemy = ENEMIES[0]; // ff 5..12
  assert.equal(resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0).ffGain, 5);
  assert.equal(resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0.999).ffGain, 12);
  assert.equal(resolveVictory(DEFAULT_SAVE, enemy, 2, () => 0).ffGain, 10);
  const lucky = resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0);
  assert.equal(lucky.potion, true);
  assert.ok(lucky.drop);
  const unlucky = resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0.99);
  assert.equal(unlucky.potion, false);
  assert.equal(unlucky.drop, undefined);
});

test('resolveDefeat: perde il 10% di XP senza scendere sotto zero', () => {
  assert.deepEqual(resolveDefeat({ ...DEFAULT_SAVE, xp: 95 }), { save: { ...DEFAULT_SAVE, xp: 86 }, lostXp: 9 });
  assert.equal(resolveDefeat(DEFAULT_SAVE).save.xp, 0);
});

test('nextZone: sblocco per livello', () => {
  assert.equal(nextZone(1, 'foresta'), null);
  assert.equal(nextZone(5, 'foresta')?.id, 'città');
  assert.equal(nextZone(8, 'città')?.id, 'torre');
  assert.equal(nextZone(8, 'torre'), null);
});
