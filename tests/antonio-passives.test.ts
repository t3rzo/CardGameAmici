import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAntonioPassives, antonioStats, consumePopolano, checkCanineActivation, completeCanineActivation, beginAntonioTurn, endAntonioTurn, applyCanineBleed, resolveCanineBleed, canineEnemyAttack, clearAntonioEffects } from '../lib/game/antonio-passives';
import { calcDamage } from '../lib/game/battle';
const fresh = () => createAntonioPassives('Antonio Marino')!;
const base = { attack: 100, defense: 20, health: 165, speed: 30, critChance: .1 };
const active = () => completeCanineActivation(checkCanineActivation(fresh(), 20, 300, 100, 80).state)!;

test('normal combat Popolano alternates attack bonus and stacks with canine without extra action',()=>{
 let state=fresh();
 for(const pct of [115,130,115]){
  assert.equal(antonioStats(base,state,true).attack,base.attack*pct/100);
  state=consumePopolano(state)!;
 }
 const canine=active();
 assert.equal(antonioStats(base,canine,true).attack,145);
 assert.equal(antonioStats(base,consumePopolano(canine),true).attack,160);
});

test('Antonio singolo soltanto, stato nuovo e funzioni innocue per altri personaggi', () => {
  for (const name of ['Antonio e Bruno', 'Michele e Antonio', 'Antonio e Cesarini', 'Antonio Marino ', 'Stepan e Cesarini']) assert.equal(createAntonioPassives(name), null);
  assert.equal(antonioStats(base, null, true), base);
  assert.equal(consumePopolano(null), null);
  assert.equal(checkCanineActivation(null, 1, 100, 100, 99).activated, false);
  assert.equal(completeCanineActivation(null), null);
  assert.equal(beginAntonioTurn(null).rapidity, false);
  assert.equal(endAntonioTurn(null), null);
  assert.equal(applyCanineBleed(null, 10, 100), null);
  assert.equal(resolveCanineBleed(null, 100, 100).damage, 0);
  assert.equal(clearAntonioEffects(null), null);
});

test('Popolano immediato +15/+30/+15 solo sulla skill, anteprima senza mutare lo stato', () => {
  let state = fresh();
  for (const attack of [115, 130, 115, 130]) {
    assert.equal(antonioStats(base, state, true).attack, attack);
    assert.equal(antonioStats(base, state).attack, 100);
    assert.equal(antonioStats(base, state, true).attack, attack);
    state = consumePopolano(state)!;
  }
  assert.deepEqual(state, fresh());
});

test('statistiche equipaggiate con decimali, bonus prima di difesa, critico e Furia', () => {
  const skillStats = antonioStats({ ...base, attack: 101 }, fresh(), true);
  assert.equal(skillStats.attack, 116.15); assert.equal(skillStats.defense, 20);
  assert.equal(skillStats.health, 165); assert.equal(skillStats.speed, 30); assert.equal(skillStats.critChance, .1);
  const first = calcDamage(antonioStats(base, fresh(), true).attack, 10, () => 1, true).dmg;
  assert.equal(first, 163); assert.equal(Math.floor(first * 1.5), 244);
  assert.equal(base.attack, 100);
});

test('soglia stretta sotto40%, equipaggiamento incluso, solo dopo danno e con entrambi vivi', () => {
  assert.equal(checkCanineActivation(fresh(), 40, 100, 100, 60).activated, false);
  assert.equal(checkCanineActivation(fresh(), 29, 100, 100, 0).activated, false);
  assert.equal(checkCanineActivation(fresh(), 49, 100, 165, 116).activated, true);
  for (const [hp, enemy] of [[0, 100], [-1, 100], [20, 0], [0, 0]]) assert.equal(checkCanineActivation(fresh(), hp, enemy, 100, 100).activated, false);
});

test('carica separata dai bonus: completamento non cura né avanza ciclo o turni', () => {
  const progressed = consumePopolano(fresh())!;
  const result = checkCanineActivation(progressed, 20, 100, 100, 80);
  assert.equal(result.activated, true); assert.equal(result.state!.reinforcements, 'charging');
  assert.equal(antonioStats(base, result.state).attack, 100);
  assert.equal(checkCanineActivation(result.state, 20, 100, 100, 2).activated, false);
  const ready = completeCanineActivation(result.state)!;
  assert.equal(ready.reinforcements, 'active'); assert.equal(ready.turnsRemaining, 2);
  assert.equal(ready.skillStep, 1); assert.equal(ready.bleedReady, true);
  assert.deepEqual(completeCanineActivation(ready), ready);
});

test('cumulo additivo +45/+60, normali+30 e nessun accumulo per ricalcolo', () => {
  const state = active();
  assert.equal(antonioStats(base, state).attack, 130);
  assert.equal(antonioStats(base, state, true).attack, 145);
  assert.equal(antonioStats(base, consumePopolano(state), true).attack, 160);
  assert.equal(antonioStats(base, state, true).attack, 145);
});

test('Rapidità solo primo turno, due turni pieni e chiusura idempotente fra due azioni', () => {
  const first = beginAntonioTurn(active());
  assert.equal(first.rapidity, true); assert.equal(first.state!.turnsRemaining, 2);
  assert.equal(antonioStats(base, first.state).attack, 130); // entrambe le azioni leggono questo stato
  const afterFirst = endAntonioTurn(first.state)!;
  assert.equal(afterFirst.turnsRemaining, 1); assert.equal(afterFirst.reinforcements, 'active');
  assert.deepEqual(endAntonioTurn(afterFirst), afterFirst);
  const second = beginAntonioTurn(afterFirst);
  assert.equal(second.rapidity, false);
  const done = endAntonioTurn(second.state)!;
  assert.equal(done.turnsRemaining, 0); assert.equal(done.reinforcements, 'spent');
  assert.equal(done.bleedReady, false); assert.equal(antonioStats(base, done).attack, 100);
  assert.equal(checkCanineActivation(done, 10, 100, 100, 5).activated, false);
});

test('attivazione durante turno già iniziato: nessuno dei due turni successivi viene perso', () => {
  const begun = beginAntonioTurn(fresh());
  const charged = checkCanineActivation(begun.state, 20, 100, 100, 80).state;
  const state = endAntonioTurn(completeCanineActivation(charged))!;
  assert.equal(state.turnsRemaining, 2); assert.equal(beginAntonioTurn(state).rapidity, true);
});

test('primo colpo nei Rinforzi applica tre turni di sangue; nessun rinnovo', () => {
  const before = active(); const state = applyCanineBleed(before, 20, 300)!;
  assert.equal(state.bleedReady, false); assert.equal(state.bleedTurns, 3);
  assert.deepEqual(applyCanineBleed(state, 20, 300), state);
  assert.equal(before.bleedTurns, 0);
  assert.equal(applyCanineBleed(fresh(), 20, 300)!.bleedTurns, 0);
  assert.equal(applyCanineBleed(before, 20, 0)!.bleedTurns, 0);
});

test('sangue: ATK-10% temporaneo e non cumulativo, tick5% massimo15, tre turni nemici', () => {
  let state = applyCanineBleed(active(), 20, 400)!; let hp = 400;
  for (const left of [2, 1, 0]) {
    assert.equal(canineEnemyAttack(101, state), 90.9);
    const tick = resolveCanineBleed(state, hp, 400);
    assert.equal(tick.damage, 15); state = tick.state!; hp = tick.enemyHp;
    assert.equal(state.bleedTurns, left);
  }
  assert.equal(hp, 355); assert.equal(canineEnemyAttack(101, state), 101);
  assert.equal(resolveCanineBleed(state, hp, 400).damage, 0);
});

test('sangue floor incluso zero: il turno viene consumato anche senza danno', () => {
  const state = applyCanineBleed(active(), 20, 100)!;
  assert.equal(resolveCanineBleed(state, 200, 200).damage, 10);
  assert.equal(resolveCanineBleed(state, 199, 199).damage, 9);
  const zero = resolveCanineBleed(state, 19, 19);
  assert.equal(zero.damage, 0); assert.equal(zero.state!.bleedTurns, 2);
  assert.equal(resolveCanineBleed(state, 0, 200).damage, 0);
});

test('sangue continua dopo fine forma; il ciclo Popolano viene conservato', () => {
  let state = consumePopolano(applyCanineBleed(active(), 20, 300))!;
  state = endAntonioTurn(beginAntonioTurn(state).state)!;
  state = endAntonioTurn(beginAntonioTurn(state).state)!;
  assert.equal(state.reinforcements, 'spent'); assert.equal(state.bleedTurns, 3);
  assert.equal(antonioStats(base, state, true).attack, 130);
  assert.equal(canineEnemyAttack(100, state), 90);
  assert.equal(resolveCanineBleed(state, 100, 300).damage, 15);
});

test('cleanup elimina forma/sangue, ripristina statistiche e nuovo scontro indipendente', () => {
  const state = clearAntonioEffects(applyCanineBleed(active(), 20, 300))!;
  assert.equal(state.reinforcements, 'spent'); assert.equal(state.bleedTurns, 0);
  assert.equal(state.bleedReady, false); assert.equal(state.rapidityPending, false);
  assert.equal(antonioStats(base, state).attack, 100); assert.equal(canineEnemyAttack(100, state), 100);
  assert.equal(fresh().reinforcements, 'ready'); assert.equal(fresh().skillStep, 0);
});
