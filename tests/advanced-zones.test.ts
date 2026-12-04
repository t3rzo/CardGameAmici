import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { ENEMIES } from '../lib/data/enemies';
import { ZONES } from '../lib/data/zones';
import { availableZones, nextZone, pickEnemy, resolveBattleZone, resolveVictory } from '../lib/game/battle';
import { findCard } from '../lib/data/cards';
import { DEFAULT_SAVE } from '../lib/types';
import { balanceReport, equippedPlayer, LOADOUTS, matchup } from '../scripts/balance-report';

const cases = [
  ['lungomare', 12, 'Stepan Il Parthenopeo', 1400, [650, 850], 2.5],
  ['trono', 16, 'Pinguino (Posa Akainu)', 1650, [1000, 1200], 3.0],
] as const;

for (const [id, level, boss, hp, normalHp, expectedMult] of cases) {
  test(`${id}: sblocco al confine, ricompense differenziate e passaggio dalla zona precedente`, () => {
    const zone = ZONES.find(z => z.id === id);
    assert.ok(zone, `zona ${id} mancante`);
    assert.equal(zone.livelloMin, level);
    assert.equal(zone.ffRewardMultiplier, expectedMult);
    assert.equal(resolveBattleZone(id, level - 1).allowed, false);
    assert.equal(resolveBattleZone(id, level).allowed, true);
    assert.ok(!availableZones(level - 1).includes(zone));
    assert.equal(nextZone(level, id === 'lungomare' ? 'torre' : 'lungomare'), zone);
  });
  test(`${id}: boss distinto al5%, HP approvati e foto dedicata`, () => {
    const zone = ZONES.find(z => z.id === id);
    assert.ok(zone, `zona ${id} mancante`);
    assert.equal(zone.boss, boss);
    const encounter = pickEnemy(zone, () => .049999);
    assert.equal(encounter.nome, boss);
    assert.equal(encounter.stats.health, hp);
    assert.equal(encounter.img, `${boss}.png`);
    assert.ok(existsSync(new URL(`../public/images/${encounter.img}`, import.meta.url)));
    assert.equal(resolveVictory(DEFAULT_SAVE, encounter, zone, () => .99).isBoss, true);
    for (const [index, value] of [0, .999999].entries()) {
      let calls = 0;
      const normal = pickEnemy(zone, () => calls++ ? value : .05);
      assert.notEqual(normal.nome, boss);
      assert.equal(normal.stats.health, normalHp[index]);
      assert.ok(encounter.stats.attack >= normal.stats.attack);
      assert.equal(resolveVictory(DEFAULT_SAVE, normal, zone, () => .99).isBoss, false);
    }
    encounter.stats.health = 1;
    assert.equal(pickEnemy(zone, () => 0).stats.health, hp);
  });
  test(`${id}: Ugo equipaggiato puo vincere e perdere con le sue passive reali`, () => {
    const zone = ZONES.find(z => z.id === id);
    assert.ok(zone, `zona ${id} mancante`);
    const card = findCard('Ugo e Cesarini')!;
    const result = matchup(equippedPlayer(card, LOADOUTS.max), pickEnemy(zone, () => 0).stats, card.name, 2000);
    assert.ok(result.winPct >= 5 && result.winPct <= 90, `${boss}: ${JSON.stringify(result)}`);
    assert.equal(result.timedOut, 0);
    assert.ok(result.winPlayerActions >= 10, JSON.stringify(result));
  });
}

test('le tre aree iniziali conservano livelli, nemici, HP e attacco', () => {
  const expected = [
    ['foresta', 1, 'Mario Postongino', 150, 34, 'Matteo Iazzetta', 160, 44],
    ['città', 5, 'Matteo Iazzetta', 260, 61, 'Cesarini Shadow', 300, 62],
    ['torre', 8, 'Bruno il Pinguino', 400, 74, 'Stepan il Guerriero', 420, 83],
  ] as const;
  for (const [id, level, name, hp, atk, boss, bossHp, bossAtk] of expected) {
    const zone = ZONES.find(z => z.id === id)!;
    let i = 0;
    const normal = pickEnemy(zone, () => i++ ? 0 : .99);
    const chief = pickEnemy(zone, () => 0);
    assert.deepEqual([zone.livelloMin, normal.nome, normal.stats.health, normal.stats.attack, chief.nome, chief.stats.health, chief.stats.attack], [level, name, hp, atk, boss, bossHp, bossAtk]);
  }
  assert.deepEqual(ENEMIES.slice(0, 6).map(e => e.stats.health), [150, 160, 300, 400, 420, 360]);
});

test('il report offline supporta tutte le nuove zone senza set mancanti', () => {
  const result = balanceReport(1);
  assert.deepEqual([...new Set(result.rows.map(r => r.zone))], ['foresta', 'città', 'torre', 'lungomare', 'trono']);
  assert.ok(result.rows.every(r => Number.isFinite(r.winPct)));
});
