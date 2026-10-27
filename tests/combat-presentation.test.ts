import assert from 'node:assert/strict';
import { test } from 'node:test';
import { damageRange, skillPreview, actionReady, formatCombatStat } from '../components/redesign/combat-presentation';
import { calcDamage } from '../lib/game/battle';
import { SKILLS } from '../lib/data/skills';

const player = { attack: 19, defense: 11, speed: 24, health: 100 };
const enemy = { attack: 15, defense: 5, speed: 10, health: 60 };

test('statistiche trasformate: decimali leggibili e anteprima del terzo colpo uguale al danno reale', () => {
  assert.equal(formatCombatStat(17.290000000000003), '17,29');
  assert.equal(formatCombatStat(100), '100');
  const range = damageRange(49.8, enemy.defense, 1.5, false, 133);
  assert.equal(range.min, Math.floor(Math.floor(calcDamage(49.8, enemy.defense, () => 1).dmg * 1.5) * 133 / 100));
  const preview = skillPreview(SKILLS.potere_furia, { ...player, attack: 49.8 }, enemy, 100, false, 133);
  assert.equal(preview.value, `${range.min}–${range.max}`);
});

test('stima: stessi arrotondamenti dell’attacco e dell’abilità reali, anche al danno minimo', () => {
  for (const [attack, defense] of [[19, 5], [1, 100], [69, 8]]) {
    for (const multiplier of [1, 1.5]) {
      const range = damageRange(attack, defense, multiplier);
      assert.equal(range.min, Math.floor(calcDamage(attack, defense, () => .99).dmg * multiplier));
      assert.equal(range.max, Math.floor(calcDamage(attack, defense, () => .05).dmg * multiplier));
    }
  }
});

test('cura: mostra solo gli HP davvero recuperabili, anche a vita piena o quasi piena', () => {
  assert.equal(skillPreview(SKILLS.rigenerazione, player, enemy, 100).value, '+0');
  assert.equal(skillPreview(SKILLS.rigenerazione, player, enemy, 97).value, '+3');
  assert.equal(skillPreview(SKILLS.rigenerazione, player, enemy, 40).value, '+20');
});

test('le sei abilità hanno una preview attiva; assenza di abilità ancora esplicita', () => {
  for (const skill of Object.values(SKILLS)) {
    assert.notEqual(skillPreview(skill, player, enemy, 100).kind, 'pending');
  }
  assert.equal(skillPreview(SKILLS.potere_furia, player, enemy, 100).kind, 'attack');
  assert.equal(skillPreview(null, player, enemy, 100).kind, 'none');
});

test('Trappola: riflesso singolo del 50%, prossima risposta e ricarica4', () => {
  const preview = skillPreview(SKILLS.trappola, player, enemy, 100);
  assert.equal(preview.kind, 'reflect');
  assert.equal(preview.value, '50%');
  assert.match(preview.detail, /prossima risposta nemica/);
  assert.match(preview.detail, /danno finale/);
  assert.match(preview.detail, /per difetto/);
  assert.match(preview.detail, /entrambi.*zero.*sconfitta/);
  assert.match(preview.detail, /Ricarica: 4 turni/);
});

test('Rapidità: due azioni manuali nel prossimo turno, risposta dopo la seconda e ricarica5', () => {
  const preview = skillPreview(SKILLS.velocita_istantanea, player, enemy, 100);
  assert.equal(preview.kind, 'rapidity');
  assert.equal(preview.value, '2 azioni');
  assert.match(preview.detail, /prossimo turno/);
  assert.match(preview.detail, /dopo la seconda/);
  assert.match(preview.detail, /fuga chiude il turno/);
  assert.match(preview.detail, /Ricarica: 5 turni/);
});

test('Colpo Critico: preview attiva, carica sul prossimo attacco e ricarica esistente', () => {
  const preview = skillPreview(SKILLS.colpo_critico, player, enemy, 100);
  assert.equal(preview.kind, 'critical');
  assert.match(preview.detail, /prossimo attacco/);
  assert.match(preview.detail, /Ricarica: 4 turni/);
});

test('Colpo Critico: stima certa per attacco base e Furia finché la carica è attiva', () => {
  assert.deepEqual(damageRange(69, 8, 1, true), { min: 96, max: 96 });
  assert.deepEqual(damageRange(1, 100, 1, true), { min: 3, max: 3 });
  assert.equal(skillPreview(SKILLS.potere_furia, player, enemy, 100, true).value, '36–36');
  assert.match(skillPreview(SKILLS.potere_furia, player, enemy, 100, true).detail, /garantito/);
});

test('le azioni non riaprono nella finestra tra HP a zero e comparsa dell’esito', () => {
  assert.equal(actionReady(true, false, 100, 60), true);
  for (const args of [[false,false,100,60], [true,true,100,60], [true,false,0,60], [true,false,100,0], [true,false,100,-10]] as const) {
    assert.equal(actionReady(args[0], args[1], args[2], args[3]), false);
  }
});

test('Scudo: presenta bonus, due risposte protette e ricarica senza promettere altri effetti', () => {
  const preview = skillPreview(SKILLS.scudo_duramento, player, enemy, 100);
  assert.equal(preview.kind, 'shield');
  assert.equal(preview.value, '+30%');
  assert.match(preview.detail, /2 risposte nemiche/);
  assert.match(preview.detail, /Ricarica: 4 turni/);
});
