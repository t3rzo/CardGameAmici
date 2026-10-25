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
  resolveBattleZone,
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

test('Colpo Critico: forza il critico anche con RNG sfavorevole, senza raddoppiare il bonus naturale', () => {
  assert.deepEqual(calcDamage(100, 0, () => .99, true), { dmg: 150, isCrit: true });
  assert.deepEqual(calcDamage(100, 0, () => .05, true), { dmg: 150, isCrit: true });
  assert.deepEqual(calcDamage(100, 0, () => .99, false), { dmg: 100, isCrit: false });
});

test('Colpo Critico: stessa formula, arrotondamento finale e minimo del critico naturale', () => {
  for (const [attack, defense] of [[19, 5], [69, 8], [1, 100]]) {
    assert.deepEqual(calcDamage(attack, defense, () => .99, true), calcDamage(attack, defense, () => 0));
  }
  assert.equal(calcDamage(69, 8, () => .99, true).dmg, 96);
});

test('playerBattleStats: statistiche canoniche, vita moltiplicata, riserva se la carta manca', () => {
  const card = findCard('Michele Castaldo');
  assert.ok(card);
  assert.deepEqual(playerBattleStats(card), { attack: 19, health: 100, defense: 11, speed: 24 });
  assert.deepEqual(playerBattleStats(undefined), { attack: 20, health: 100, defense: 15, speed: 15 });
});

test('pickEnemy: usa il pool della zona, altrimenti tutti i nemici; livello minimo della zona', () => {
  const foresta = ZONES[0];
  const inForesta = pickEnemy(foresta, () => 0);
  assert.equal(inForesta.nome, 'Mario Postongino');
  assert.equal(pickEnemy(foresta, () => .999).nome, 'Matteo Iazzetta');
  assert.ok(inForesta.lvl >= foresta.livelloMin);
  const unknownPool = { ...foresta, enemyPool: ['Nemico inesistente'], livelloMin: 20 };
  const fallback = pickEnemy(unknownPool, () => 0);
  assert.deepEqual(fallback, { ...ENEMIES[0], lvl: 20 });
});

test('B7: tutti i pool corrispondono al catalogo; la Torre sceglie solo i propri nemici senza alterarli', () => {
  for (const zone of ZONES) {
    for (const name of zone.enemyPool) {
      assert.ok(ENEMIES.some((enemy) => enemy.nome === name), `${zone.id}: ${name}`);
    }
  }
  const torre = ZONES.find((zone) => zone.id === 'torre');
  assert.ok(torre);
  assert.deepEqual(torre.enemyPool, ['Bruno il Pinguino', 'Umberto il Dio']);
  const bruno = ENEMIES.find((enemy) => enemy.nome === 'Bruno il Pinguino');
  const umberto = ENEMIES.find((enemy) => enemy.nome === 'Umberto il Dio');
  assert.ok(bruno);
  assert.ok(umberto);
  assert.deepEqual(pickEnemy(torre, () => 0), bruno);
  assert.deepEqual(pickEnemy(torre, () => 0.499), bruno);
  assert.deepEqual(pickEnemy(torre, () => 0.5), umberto);
  assert.deepEqual(pickEnemy(torre, () => 0.999), umberto);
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

test('B9: accesso alle zone ai livelli di confine', () => {
  for (const [id, level, expected] of [
    ['foresta', 1, true], ['città', 1, false],
    ['città', 4, false], ['città', 5, true],
    ['torre', 1, false], ['torre', 7, false], ['torre', 8, true],
  ] as const) {
    const access = resolveBattleZone(id, level);
    assert.equal(access.zone.id, id);
    assert.equal(access.zone, ZONES.find(zone => zone.id === id));
    assert.equal(access.allowed, expected, `${id}, livello${level}`);
  }
  for (const zone of ZONES) assert.equal(resolveBattleZone(zone.id, 8).allowed, true);
});

test('B9: ID assente o ignoto mantiene la Foresta canonica', () => {
  for (const id of [undefined, '', 'inesistente']) {
    const access = resolveBattleZone(id, 1);
    assert.equal(access.zone, ZONES[0]);
    assert.equal(access.allowed, true);
  }
});

test('B9: ID Città da URL e catalogo senza mutazioni', () => {
  const before = JSON.stringify(ZONES);
  const id = new URL('http://qa.invalid/battle?zone=citt%C3%A0').searchParams.get('zone') ?? undefined;
  assert.equal(resolveBattleZone(id, 4).allowed, false);
  assert.equal(resolveBattleZone(id, 5).zone.id, 'città');
  assert.equal(resolveBattleZone(id, 5).allowed, true);
  assert.equal(JSON.stringify(ZONES), before);
});
