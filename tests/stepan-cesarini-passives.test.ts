import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStepanCesariniPassives, resolveStepanAttack, resolveRimpatriata } from '../lib/game/stepan-cesarini-passives';
import { calcDamage } from '../lib/game/battle';
import { resolveMicheleResponse } from '../lib/game/michele-passives';
import { resolveShieldedHit } from '../lib/game/shield';

const fresh = () => createStepanCesariniPassives('Stepan e Cesarini')!;

test('passive esclusive del duo, nuovo stato per incontro, nessuna mutazione', () => {
  for (const name of ['Stefano e Cesarini', 'Stepan il Guerriero', 'Umberto Cesarini', 'Michele e Cesarini', 'Michele Castaldo', 'Michele e Bruno']) assert.equal(createStepanCesariniPassives(name), null);
  const state = fresh();
  assert.deepEqual(state, { attacks: 0, reunionUsed: false });
  const attack = resolveStepanAttack(state, 100, 100, 1000);
  assert.deepEqual(state, fresh());
  assert.equal(attack.state!.attacks, 1);
  assert.equal(resolveStepanAttack(null, 100, 100, 1000).damage, 100);
  assert.equal(resolveStepanAttack(null, 100, 100, 1000).selfDamage, 0);
  assert.equal(resolveRimpatriata(null, 40, 100, 100, 60).healed, 0);
});

test('primi tre colpi +30%, il terzo compreso; quarto normale e nessuna confusione residua', () => {
  let state = fresh();
  for (const count of [1, 2, 3, 4]) {
    const hit = resolveStepanAttack(state, 85, 100, 1000);
    assert.equal(hit.damage, count <= 3 ? 110 : 85);
    assert.equal(hit.selfDamage, count <= 3 ? 16 : 0);
    assert.equal(hit.empowered, count <= 3);
    state = hit.state!;
    assert.equal(state.attacks, Math.min(count, 3));
  }
});

test('Furia e critico prima del moltiplicatore finale, senza arrotondamenti extra', () => {
  const crit = calcDamage(80, 20, () => 1, true).dmg; // 102
  const fury = Math.floor(crit * 1.5); // 153
  const hit = resolveStepanAttack(fresh(), fury, 100, 1000);
  assert.equal(hit.damage, 198);
  assert.equal(hit.selfDamage, 29);
  assert.equal(hit.playerHp, 71);
  assert.equal(hit.enemyHp, 802);
});

test('autodanno usa HP sottratti, limita overkill e arrotonda anche a zero', () => {
  const hit = resolveStepanAttack(fresh(), 100, 100, 10);
  assert.equal(hit.damage, 130); assert.equal(hit.enemyHp, -120);
  assert.equal(hit.selfDamage, 1); assert.equal(hit.playerHp, 99);
  assert.equal(resolveStepanAttack(fresh(), 100, 100, 6).selfDamage, 0);
});

test('Rimpatriata: soglia stretta, massimo dispari e cura per difetto', () => {
  assert.equal(resolveRimpatriata(fresh(), 50, 100, 100, 50).healed, 0);
  const result = resolveRimpatriata(fresh(), 50, 100, 101, 51);
  assert.equal(result.healed, 20); assert.equal(result.playerHp, 70);
  assert.equal(result.state!.reunionUsed, true); assert.equal(result.activated, true);
  assert.equal(resolveRimpatriata(fresh(), 49, 100, 100, 0).healed, 0);
});

test('massimo equipaggiato, consumo singolo anche con cura zero; nessuna resurrezione', () => {
  const equipped = resolveRimpatriata(fresh(), 100, 100, 260, 160);
  assert.equal(equipped.healed, 52); assert.equal(equipped.playerHp, 152);
  const again = resolveRimpatriata(equipped.state, 30, 100, 260, 122);
  assert.equal(again.healed, 0); assert.equal(again.activated, false);
  const zero = resolveRimpatriata(fresh(), 1, 100, 3, 2);
  assert.equal(zero.healed, 0); assert.equal(zero.activated, true);
  assert.equal(zero.state!.reunionUsed, true);
  for (const [hp, enemyHp, outcome] of [[0, 100, 'defeat'], [-5, 100, 'defeat'], [0, 0, 'defeat'], [30, 0, 'victory']] as const) {
    const result = resolveRimpatriata(fresh(), hp, enemyHp, 100, 100);
    assert.equal(result.outcome, outcome); assert.equal(result.healed, 0);
    assert.equal(result.state!.reunionUsed, false);
  }
});

test('esempio approvato: 60HP, colpo130, autodanno19, recupero20 → 61HP', () => {
  const hit = resolveStepanAttack(fresh(), 100, 60, 200);
  assert.equal(hit.playerHp, 41); assert.equal(hit.enemyHp, 70);
  const result = resolveRimpatriata(hit.state, hit.playerHp, hit.enemyHp, 100, hit.selfDamage);
  assert.equal(result.playerHp, 61); assert.equal(result.healed, 20);
  assert.equal(result.outcome, null); assert.equal(result.state!.attacks, 1);
});

test('colpo decisivo causa comunque autodanno; doppio KO è sconfitta prima della cura', () => {
  const hit = resolveStepanAttack(fresh(), 100, 19, 130);
  assert.equal(hit.playerHp, 0); assert.equal(hit.enemyHp, 0);
  const loss = resolveRimpatriata(hit.state, hit.playerHp, hit.enemyHp, 100, hit.selfDamage);
  assert.equal(loss.outcome, 'defeat'); assert.equal(loss.healed, 0);
  const win = resolveStepanAttack(fresh(), 100, 20, 130);
  const result = resolveRimpatriata(win.state, win.playerHp, win.enemyHp, 100, win.selfDamage);
  assert.equal(result.outcome, 'victory'); assert.equal(result.playerHp, 1); assert.equal(result.healed, 0);
});

test('danno riflesso può curare, ma soltanto dopo tutti i danni dell’azione', () => {
  const hit = resolveStepanAttack(fresh(), 100, 60, 200);
  const reflectedHp = hit.playerHp - 42;
  assert.equal(resolveRimpatriata(hit.state, reflectedHp, hit.enemyHp, 100, 61).outcome, 'defeat');
  const alive = resolveRimpatriata(hit.state, 35, hit.enemyHp, 100, 25);
  assert.equal(alive.playerHp, 55);
});

test('risposta nemica dopo Scudo e Trappola: cura a fine azione; vittoria riflessa prevale', () => {
  const damage = resolveShieldedHit(40, 10, { defenseBonus: .3, remainingTurns: 2 }, () => 1).dmg; // 32
  const response = resolveMicheleResponse(null, damage, 60, 100, 100, .5);
  const result = resolveRimpatriata(fresh(), response.playerHp, response.enemyHp, 100, damage);
  assert.equal(result.playerHp, 48); assert.equal(result.healed, 20);
  const win = resolveMicheleResponse(null, damage, 60, 1, 100, .5);
  assert.equal(resolveRimpatriata(fresh(), win.playerHp, win.enemyHp, 100, damage).healed, 0);
});

test('consumo e contatore indipendenti: Rapidità conta due colpi; un nuovo incontro riparte da zero', () => {
  const first = resolveStepanAttack(fresh(), 100, 60, 1000);
  const healed = resolveRimpatriata(first.state, first.playerHp, first.enemyHp, 100, first.selfDamage);
  const second = resolveStepanAttack(healed.state, 100, healed.playerHp, first.enemyHp);
  assert.equal(second.state!.attacks, 2); assert.equal(second.state!.reunionUsed, true);
  assert.deepEqual(fresh(), { attacks: 0, reunionUsed: false });
});
