import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMichelePassives, passiveStats, resolveMicheleAttack, resolveMicheleResponse, completeMicheleTransformation } from '../lib/game/michele-passives';
import { resolveShieldedHit, shieldDefense } from '../lib/game/shield';
import { calcDamage } from '../lib/game/battle';

const fresh = () => createMichelePassives('Michele Castaldo')!;
const stats = { attack: 100, defense: 100, health: 150, speed: 15, critChance: .1 };

test('esclusività: altre carte, duo e nomi simili non hanno passive; ogni scontro riparte', () => {
  for (const name of ['Michele e Antonio', 'Michele Castaldo ', 'Bruno Silvati']) assert.equal(createMichelePassives(name), null);
  assert.deepEqual(fresh(), { attacks: 0, founderUsed: false, form: 'base' });
  assert.deepEqual(resolveMicheleAttack(null, 37), { state: null, damage: 37, empowered: false });
  assert.deepEqual(passiveStats(stats, null), stats);
});

test('Il Terzo: solo chiamate offensive avanzano; il terzo danno finale ha +33% per difetto e reset', () => {
  let state = fresh();
  for (const count of [1, 2]) {
    const result = resolveMicheleAttack(state, 30);
    assert.equal(result.damage, 30); assert.equal(result.empowered, false);
    state = result.state!; assert.equal(state.attacks, count);
  }
  const third = resolveMicheleAttack(state, 30);
  assert.equal(third.damage, 39); assert.equal(third.empowered, true); assert.equal(third.state!.attacks, 0);
  assert.equal(resolveMicheleAttack(third.state, 30).damage, 30);
  assert.equal(fresh().attacks, 0);
});

test('Il Terzo: cumulo con Furia e critico usa il danno finale senza nuovi tiri', () => {
  const state = { ...fresh(), attacks: 2 };
  let rolls = 0;
  const crit = calcDamage(100, 0, () => { rolls++; return 0; });
  assert.equal(resolveMicheleAttack(state, Math.floor(crit.dmg * 1.5)).damage, 299);
  assert.equal(rolls, 1);
  assert.equal(resolveMicheleAttack(state, 100).damage, 133);
});

test('soglia stretta sul massimo effettivo e cura 63% per difetto dopo completamento', () => {
  assert.equal(resolveMicheleResponse(fresh(), 1, 34, 100, 100, null).state!.form, 'base');
  const below = resolveMicheleResponse(fresh(), 1, 50, 100, 150, null);
  assert.equal(below.playerHp, 49); assert.equal(below.state!.form, 'charging');
  const completed = completeMicheleTransformation(below.state, below.playerHp, 150);
  assert.equal(completed.playerHp, 143); assert.equal(completed.healed, 94);
  assert.equal(completed.state!.form, 'ssj3');
  const again = completeMicheleTransformation(completed.state, 10, 150);
  assert.equal(again.playerHp, 10); assert.equal(again.healed, 0);
  assert.equal(resolveMicheleResponse(completed.state, 1, 10, 100, 150, null).state!.form, 'ssj3');
});

test('Fondatore prima della trasformazione: letale lascia 1HP; la cura non ripristina la carica', () => {
  const response = resolveMicheleResponse(fresh(), 900, 100, 1000, 100, null);
  assert.equal(response.playerHp, 1); assert.equal(response.founderActivated, true);
  assert.equal(response.outcome, null); assert.equal(response.state!.founderUsed, true);
  assert.equal(response.state!.form, 'charging');
  const completed = completeMicheleTransformation(response.state, 1, 100);
  assert.equal(completed.playerHp, 64); assert.equal(completed.state!.founderUsed, true);
  const second = resolveMicheleResponse(completed.state, 100, 64, 1000, 100, null);
  assert.equal(second.outcome, 'defeat'); assert.equal(second.founderActivated, false);
});

test('Fondatore rimane disponibile dopo una trasformazione non letale', () => {
  const charge = resolveMicheleResponse(fresh(), 70, 100, 1000, 100, null);
  const form = completeMicheleTransformation(charge.state, charge.playerHp, 100);
  assert.equal(form.playerHp, 93);
  const survive = resolveMicheleResponse(form.state, 150, form.playerHp, 1000, 100, null);
  assert.equal(survive.playerHp, 1); assert.equal(survive.founderActivated, true);
  assert.equal(survive.state!.form, 'ssj3');
});

test('esiti prima della trasformazione: Trappola conserva riflesso e Fondatore può salvare la doppia morte', () => {
  const win = resolveMicheleResponse(fresh(), 80, 100, 30, 100, .5);
  assert.equal(win.outcome, 'victory'); assert.equal(win.reflected, 40); assert.equal(win.state!.form, 'base');
  const saved = resolveMicheleResponse(fresh(), 100, 10, 30, 100, .5);
  assert.equal(saved.playerHp, 1); assert.equal(saved.reflected, 50);
  assert.equal(saved.outcome, 'victory'); assert.equal(saved.state!.form, 'base');
  const lost = resolveMicheleResponse({ ...fresh(), founderUsed: true }, 100, 10, 30, 100, .5);
  assert.equal(lost.outcome, 'defeat'); assert.equal(lost.state!.form, 'base');
  assert.equal(resolveMicheleResponse(null, 100, 10, 30, 100, .5).outcome, 'defeat');
});

test('forma, contatore e statistiche: snapshot immutato, nessun arrotondamento intermedio, Scudo moltiplicativo', () => {
  const state = { ...fresh(), attacks: 2 };
  const charged = resolveMicheleResponse(state, 70, 100, 1000, 100, null);
  assert.deepEqual(passiveStats(stats, charged.state), stats, 'bonus solo a sequenza completata');
  const completed = completeMicheleTransformation(charged.state, charged.playerHp, 100);
  assert.equal(completed.state!.attacks, 2);
  const boosted = passiveStats(stats, completed.state);
  assert.equal(boosted.attack, 166); assert.equal(boosted.defense, 133);
  assert.equal(boosted.health, 150); assert.equal(boosted.speed, 15); assert.equal(boosted.critChance, .1);
  assert.equal(stats.attack, 100);
  assert.equal(shieldDefense(boosted.defense, { defenseBonus: .3, remainingTurns: 2 }), 172.9);
  assert.equal(passiveStats({ ...stats, attack: 21, defense: 17 }, completed.state).attack, 34.86);
  const shield = resolveShieldedHit(200, boosted.defense, { defenseBonus: .3, remainingTurns: 2 }, () => 1);
  assert.equal(shield.dmg, 96);
  assert.equal(resolveMicheleAttack(completed.state, calcDamage(boosted.attack, 0, () => 1).dmg).damage, 220);
});

test('cura limitata al massimo, nessuna cura o trasformazione senza una carica valida o con HP a zero', () => {
  const charging = { ...fresh(), form: 'charging' as const };
  assert.equal(completeMicheleTransformation(charging, 90, 100).playerHp, 100);
  assert.equal(completeMicheleTransformation(charging, 0, 100).healed, 0);
  assert.equal(completeMicheleTransformation(null, 25, 100).playerHp, 25);
  assert.equal(completeMicheleTransformation(fresh(), 25, 100).healed, 0);
});
