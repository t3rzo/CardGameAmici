import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMicheleBrunoPassives, recordDuoAction, duoStats, queueBreeze, consumeBreeze, clearDuoPassives } from '../lib/game/michele-bruno-passives';
import { shieldDefense, resolveShieldedHit } from '../lib/game/shield';
import { calcDamage } from '../lib/game/battle';
import { resolveMicheleResponse } from '../lib/game/michele-passives';

const fresh = () => createMicheleBrunoPassives('Michele e Bruno')!;
const stats = { attack: 31, defense: 17, health: 150, speed: 12, critChance: .1 };

test('duo esclusivo, nuovo stato a ogni scontro e funzioni innocue per gli altri', () => {
  for (const name of ['Michele Castaldo', 'Bruno Silvati', 'Michele e Antonio', 'Michele e Bruno ']) assert.equal(createMicheleBrunoPassives(name), null);
  assert.deepEqual(fresh(), { normalAttacks: 0, activeSkills: 0, completed: false, pendingHeal: null });
  assert.equal(recordDuoAction(null, 'attack'), null);
  assert.equal(queueBreeze(null, 40, 150), null);
  assert.equal(duoStats(stats, null), stats);
  assert.deepEqual(consumeBreeze(null, 70, 150, 100), { state: null, playerHp: 70, healed: 0 });
  assert.equal(clearDuoPassives(null), null);
});

test('Brezza: 40% di HP persi, limite 10% massimo effettivo e nessuna mutazione', () => {
  const state = fresh();
  assert.equal(queueBreeze(state, 40, 150)!.pendingHeal, 15);
  assert.equal(queueBreeze(state, 60, 150)!.pendingHeal, 15);
  assert.equal(queueBreeze(state, 100, 100)!.pendingHeal, 10);
  assert.equal(state.pendingHeal, null);
});

test('Brezza: arrotondamento per difetto, zero ammesso e tetto HP', () => {
  assert.equal(queueBreeze(fresh(), 7, 100)!.pendingHeal, 2);
  assert.equal(queueBreeze(fresh(), 2, 100)!.pendingHeal, 0);
  assert.equal(queueBreeze(fresh(), 40, 99)!.pendingHeal, 9);
  const healed = consumeBreeze(queueBreeze(fresh(), 40, 150), 147, 150, 100);
  assert.equal(healed.playerHp, 150); assert.equal(healed.healed, 3);
  assert.equal(healed.state!.pendingHeal, null);
});

test('Brezza: consumo una volta prima del turno, nessun recupero alla seconda azione Rapidità', () => {
  const first = consumeBreeze(queueBreeze(fresh(), 40, 150), 100, 150, 100);
  assert.equal(first.playerHp, 115);
  const second = consumeBreeze(first.state, first.playerHp, 150, 100);
  assert.equal(second.healed, 0); assert.equal(second.playerHp, 115);
  const nextHit = queueBreeze(second.state, 20, 150);
  assert.equal(consumeBreeze(nextHit, 90, 150, 100).playerHp, 98);
});

test('Brezza: morte e vittoria annullano cura, nessuna resurrezione', () => {
  const queued = queueBreeze(fresh(), 80, 150);
  for (const [hp, enemyHp] of [[0, 100], [-20, 100], [10, 0], [0, 0]]) {
    const result = consumeBreeze(queued, hp, 150, enemyHp);
    assert.equal(result.playerHp, hp); assert.equal(result.healed, 0);
    assert.equal(result.state!.pendingHeal, null);
  }
  assert.deepEqual(clearDuoPassives(queued), fresh());
});

test('Brezza: usa danno dopo Scudo; Trappola non aggiunge cura e vittoria riflessa la annulla', () => {
  const hit = resolveShieldedHit(60, 17, { defenseBonus: .3, remainingTurns: 2 }, () => 1);
  const response = resolveMicheleResponse(null, hit.dmg, 150, 100, 150, .5);
  const queued = queueBreeze(fresh(), 150 - response.playerHp, 150);
  assert.equal(queued!.pendingHeal, Math.floor(Math.min(hit.dmg * .4, 15)));
  assert.ok(response.reflected > 0);
  const win = resolveMicheleResponse(null, hit.dmg, 150, 1, 150, .5);
  assert.equal(win.outcome, 'victory');
  assert.equal(consumeBreeze(queued, win.playerHp, 150, win.enemyHp).healed, 0);
});

test('Compiti: solo tre attacchi normali, nessun progresso con skill o premio anticipato', () => {
  let state = recordDuoAction(fresh(), 'skill')!;
  state = recordDuoAction(state, 'skill')!;
  assert.equal(state.activeSkills, 0); assert.equal(state.normalAttacks, 0); assert.equal(state.completed, false);
  assert.equal(duoStats(stats, state), stats);
  state = recordDuoAction(state, 'attack')!;
  assert.equal(state.completed, false);
  state = recordDuoAction(state, 'attack')!;
  assert.equal(state.completed, false);
  assert.equal(duoStats(stats, state), stats);
  state = recordDuoAction(state, 'attack')!;
  assert.equal(state.normalAttacks, 3);
  assert.equal(state.completed, true);
  assert.equal(duoStats(stats, state).attack, 37.2);
});

test('Compiti: skill ignorate fra gli attacchi, conteggi saturi e bonus senza accumulo', () => {
  let state = recordDuoAction(fresh(), 'attack')!;
  state = recordDuoAction(state, 'skill')!;
  assert.equal(state.completed, false);
  state = recordDuoAction(state, 'attack')!;
  state = recordDuoAction(state, 'attack')!;
  const done = { ...state };
  for (let i = 0; i < 10; i++) state = recordDuoAction(recordDuoAction(state, 'skill'), 'attack')!;
  assert.deepEqual(state, done);
  assert.deepEqual(fresh(), clearDuoPassives(state));
});

test('Compiti: azione conclusiva usa ATT precedente, risposta già su DIF potenziata e Scudo moltiplicativo', () => {
  const before = recordDuoAction(recordDuoAction(fresh(), 'attack'), 'attack');
  const damage = calcDamage(duoStats(stats, before).attack, 10, () => 1).dmg;
  const after = recordDuoAction(before, 'attack');
  assert.equal(damage, calcDamage(stats.attack, 10, () => 1).dmg);
  assert.ok(calcDamage(duoStats(stats, after).attack, 10, () => 1).dmg > damage);
  const boosted = duoStats(stats, after);
  assert.equal(boosted.defense, 20.4);
  assert.ok(Math.abs(shieldDefense(boosted.defense, { defenseBonus: .3, remainingTurns: 2 }) - 26.52) < 1e-10);
  assert.equal(boosted.health, 150); assert.equal(boosted.speed, 12); assert.equal(boosted.critChance, .1);
  assert.equal(stats.attack, 31); assert.equal(stats.defense, 17);
});

test('le due passive mantengono stati indipendenti e non avanzano i compiti con la cura', () => {
  const progressed = recordDuoAction(recordDuoAction(fresh(), 'attack'), 'skill')!;
  const result = consumeBreeze(queueBreeze(progressed, 40, 150), 100, 150, 100);
  assert.equal(result.healed, 15); assert.equal(result.state!.normalAttacks, 1);
  assert.equal(result.state!.activeSkills, 0); assert.equal(result.state!.completed, false);
  assert.equal(progressed.pendingHeal, null);
});
