import assert from 'node:assert/strict';
import { test } from 'node:test';
import { simulateDuel, seededRng } from '../scripts/balance-report';

const player = { attack: 20, health: 100, defense: 0, speed: 20, critChance: 0 };
const enemy = { attack: 10, health: 40, defense: 0, speed: 0 };

test('simulatore: alternanza, iniziativa e attacco base corrispondono a due colpi e una risposta', () => {
  const result = simulateDuel(player, enemy, [], () => .99);
  assert.equal(result.win, true);
  assert.equal(result.actions, 3);
  assert.equal(result.playerActions, 2);
  assert.equal(result.hpRatio, .9);
  assert.equal(result.timedOut, false);
});
test('simulatore: Furia usa il danno reale e il critico senza doppia moltiplicazione', () => {
  const result = simulateDuel({ ...player, critChance: .4 }, { ...enemy, health: 45 }, ['potere_furia'], () => .2);
  assert.equal(result.win, true);
  assert.equal(result.actions, 1);
  assert.equal(result.skillUses.potere_furia, 1);
  assert.equal(result.hpRatio, 1);
});
test('simulatore: cura non sprecata a vita piena, Scudo e Trappola durano solo le risposte previste', () => {
  assert.equal(simulateDuel(player, { ...enemy, health: 20 }, ['rigenerazione'], () => .99).skillUses.rigenerazione ?? 0, 0);
  const shield = simulateDuel(player, { ...enemy, health: 100 }, ['scudo_duramento'], () => .99);
  assert.equal(shield.win, true);
  assert.ok(shield.skillUses.scudo_duramento > 0);
  const simultaneous = simulateDuel({ ...player, health: 10 }, { ...enemy, health: 5 }, ['trappola'], () => .99);
  assert.equal(simultaneous.win, false, 'Trappola con entrambi a zero resta sconfitta');
});
test('simulatore: RNG ripetibile e limite di sicurezza sui duelli senza esito', () => {
  const a = seededRng(123), b = seededRng(123);
  assert.deepEqual(Array.from({length:10},a), Array.from({length:10},b));
  const result = simulateDuel({ ...player, attack: 1, health: 100000 }, { ...enemy, attack: 1, health: 100000 }, [], () => .99);
  assert.equal(result.timedOut, true);
});
