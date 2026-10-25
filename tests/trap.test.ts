import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveTrap } from '../lib/game/trap';
import { resolveShieldedHit } from '../lib/game/shield';
import { SKILLS } from '../lib/data/skills';

const ratio = SKILLS.trappola.reflect!;

test('Trappola: riflette metà del colpo per difetto, senza assorbire danno', () => {
  assert.equal(ratio, .5);
  assert.equal(SKILLS.trappola.cd, 4);
  assert.deepEqual(resolveTrap(21, 100, 50, ratio), {
    playerHp: 79, enemyHp: 40, reflected: 10, trap: null, outcome: null,
  });
  assert.equal(resolveTrap(3, 100, 50, ratio).reflected, 1);
});

test('Trappola: consumo sul primo colpo; il successivo e la carica assente non riflettono', () => {
  const first = resolveTrap(20, 100, 50, ratio);
  const second = resolveTrap(20, first.playerHp, first.enemyHp, first.trap);
  assert.deepEqual(second, { playerHp: 60, enemyHp: 40, reflected: 0, trap: null, outcome: null });
  assert.deepEqual(resolveTrap(3, 100, 50, null), {
    playerHp: 97, enemyHp: 50, reflected: 0, trap: null, outcome: null,
  });
});

test('Trappola: usa il danno dopo Scudo e critico, senza un altro tiro casuale', () => {
  let rolls = 0;
  const hit = resolveShieldedHit(100, 100, { defenseBonus: .3, remainingTurns: 2 }, () => { rolls++; return .05; });
  assert.equal(hit.dmg, 33);
  assert.equal(hit.shield?.remainingTurns, 1);
  const response = resolveTrap(hit.dmg, 100, 100, ratio);
  assert.equal(response.reflected, 16);
  assert.equal(response.playerHp, 67);
  assert.equal(rolls, 1);
});

test('Trappola: il riflesso non è limitato agli HP residui del giocatore', () => {
  const response = resolveTrap(100, 10, 30, ratio);
  assert.equal(response.reflected, 50);
  assert.equal(response.playerHp, -90);
  assert.equal(response.enemyHp, -20);
  assert.equal(response.outcome, 'defeat');
});

test('Trappola: vittoria solo restando vivi, sconfitta prioritaria se entrambi arrivano a zero', () => {
  assert.equal(resolveTrap(20, 100, 10, ratio).outcome, 'victory');
  assert.equal(resolveTrap(20, 20, 10, ratio).outcome, 'defeat');
  assert.equal(resolveTrap(20, 10, 5, ratio).outcome, 'defeat');
  assert.equal(resolveTrap(20, 20, 100, ratio).outcome, 'defeat');
  assert.equal(resolveTrap(20, 100, 11, ratio).outcome, null);
  assert.equal(resolveTrap(20, 20, 10, null).outcome, 'defeat');
});
