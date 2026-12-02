import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../lib/data/enemies';
import { EQUIPMENT } from '../lib/data/equipment';
import { ZONES } from '../lib/data/zones';
import { resolveVictory, xpToReach } from '../lib/game/battle';
import { encounterRewards, rollEquipmentDrop } from '../lib/game/battle-rewards';
import { DEFAULT_SAVE } from '../lib/types';

function sequence(...values: number[]) {
  let i = 0;
  return () => { assert.ok(i < values.length, 'estrazione RNG inattesa'); return values[i++]; };
}
const enemy = (name: string) => ENEMIES.find(e => e.nome === name)!;

for (const [index, xp, min, max, bonusXp, bonusFf] of [
  [0, 60, 18, 26, 25, 10], [1, 142, 38, 54, 60, 20], [2, 400, 96, 131, 180, 60],
] as const) {
  test(`bonus boss ${ZONES[index].id}: totali, dettaglio e XP accreditati una volta`, () => {
    const zone = ZONES[index];
    for (const [rng, ff] of [[0, min], [.999999999, max]]) {
      const r = resolveVictory(DEFAULT_SAVE, enemy(zone.boss!), zone, sequence(rng, .99, .99));
      assert.equal(r.xpGain, xp);
      assert.equal(r.ffGain, ff);
      assert.equal(r.bossXpBonus, bonusXp);
      assert.equal(r.bossFfBonus, bonusFf);
      assert.equal(r.baseXpGain + r.bossXpBonus, r.xpGain);
      assert.equal(r.baseFfGain + r.bossFfBonus, r.ffGain);
      assert.equal(r.isBoss, true);
      assert.equal(r.save.xp, xp === 400 ? 200 : xp);
      assert.equal(r.save.level, xp === 400 ? 2 : 1);
    }
  });
}

test('Matteo normale in Città: premi normali, nessun bonus boss', () => {
  const r = resolveVictory(DEFAULT_SAVE, enemy('Matteo Iazzetta'), ZONES[1], sequence(0, .99, .99));
  assert.equal(r.isBoss, false);
  assert.equal(r.xpGain, 52);
  assert.equal(r.ffGain, 12);
  assert.equal(r.bossXpBonus, 0);
  assert.equal(r.bossFfBonus, 0);
  assert.equal(r.equipmentDropChance, .18);
});

test('normali: XP e Fragment rimangono identici al calcolo precedente', () => {
  for (const [zone, name, xp, low, high] of [
    [ZONES[0], 'Mario Postongino', 20, 5, 12],
    [ZONES[1], 'Matteo Iazzetta', 52, 12, 25],
    [ZONES[2], 'Bruno il Pinguino', 160, 30, 57],
    [ZONES[2], 'Umberto il Dio', 320, 50, 91],
  ] as const) {
    for (const [value, ff] of [[0, low], [.999999999, high]]) {
      const r = resolveVictory(DEFAULT_SAVE, enemy(name), zone, sequence(value, .99, .99));
      assert.equal(r.xpGain, xp); assert.equal(r.ffGain, ff); assert.equal(r.isBoss, false);
    }
  }
});

test('XP bonus incluso esattamente alla soglia, senza mutare il salvataggio originale', () => {
  const save = { ...DEFAULT_SAVE, xp: xpToReach(2) - 60 };
  const before = structuredClone(save);
  const r = resolveVictory(save, enemy('Matteo Iazzetta'), ZONES[0], sequence(0, .99, .99));
  assert.equal(r.save.level, 2); assert.equal(r.save.xp, 0);
  assert.deepEqual(save, before);
});

test('zone ignote o boss contraffatto non ricevono privilegi boss', () => {
  for (const zone of [{ ...ZONES[0], id: 'ignota' }, { ...ZONES[0], boss: 'Mario Postongino' }, { ...ZONES[0], boss: undefined }]) {
    const r = resolveVictory(DEFAULT_SAVE, enemy(zone.boss ?? 'Matteo Iazzetta'), zone, sequence(0, .99, .99));
    assert.equal(r.isBoss, false); assert.equal(r.bossXpBonus, 0); assert.equal(r.bossFfBonus, 0);
    assert.equal(r.equipmentDropChance, .12);
  }
});

for (const [index, normal, normalChance, bossChance] of [
  [0, 'Mario Postongino', .12, .30], [1, 'Matteo Iazzetta', .18, .45], [2, 'Bruno il Pinguino', .25, .60],
] as const) {
  test(`drop ${ZONES[index].id}: soglia esatta normale e boss, pozione indipendente`, () => {
    const zone = ZONES[index];
    for (const [name, chance] of [[normal, normalChance], [zone.boss!, bossChance]] as const) {
      const r = resolveVictory(DEFAULT_SAVE, enemy(name), zone, sequence(0, 0, chance - .000001, 0, 0));
      assert.equal(r.equipmentDropChance, chance);
      assert.equal(r.potion, true); assert.ok(r.drop);
      const empty = resolveVictory(DEFAULT_SAVE, enemy(name), zone, sequence(0, .3, chance));
      assert.equal(empty.drop, undefined); assert.equal(empty.potion, false);
    }
  });
}

for (const [index, boundaries] of [
  [0, [[0, 'comune'], [.599999, 'comune'], [.6, 'non-comune'], [.849999, 'non-comune'], [.85, 'raro'], [.999999, 'raro']]],
  [1, [[0, 'epico'], [.699999, 'epico'], [.7, 'leggendario'], [.999999, 'leggendario']]],
  [2, [[0, 'mitico'], [.899999, 'mitico'], [.9, 'segreto'], [.999999, 'segreto']]],
] as const) {
  test(`rarità ${ZONES[index].id}: soglie condizionate e selezione uniforme entro la rarità`, () => {
    const zone = ZONES[index];
    for (const name of [zone.boss!, zone.enemyPool.find(n => n !== zone.boss)!]) {
      const policy = encounterRewards(zone, enemy(name));
      for (const [value, rarity] of boundaries) {
        const pool = EQUIPMENT.filter(item => item.rarity === rarity);
        for (let i = 0; i < pool.length; i++) {
          const selected = rollEquipmentDrop(policy, sequence(0, value, (i + .5) / pool.length));
          assert.equal(selected?.nome, pool[i].nome);
          assert.equal(selected?.rarity, rarity);
        }
      }
    }
  });
}

test('catalogo incompleto: nessun fallback verso altre rarità o oggetti inesistenti', () => {
  const policy = encounterRewards(ZONES[2], enemy('Stepan il Guerriero'));
  const onlyCommon = EQUIPMENT.filter(item => item.rarity === 'comune');
  assert.equal(rollEquipmentDrop(policy, sequence(0, .95), onlyCommon), undefined);
  assert.equal(rollEquipmentDrop(policy, sequence(0, 0), []), undefined);
});

test('compatibilità chiamanti numerici: premi precedenti e nessun bonus boss implicito', () => {
  const r = resolveVictory(DEFAULT_SAVE, enemy('Stepan il Guerriero'), 2, () => 0);
  assert.equal(r.xpGain, 220); assert.equal(r.ffGain, 36);
  assert.equal(r.isBoss, false); assert.equal(r.equipmentDropChance, .12);
  assert.equal(r.potion, true); assert.equal(r.drop?.nome, 'Pugnale da Cucina');
});
