import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKILLS } from '../lib/data/skills';
import { calcDamage } from '../lib/game/battle';
import { resolveShieldedHit, shieldDefense } from '../lib/game/shield';

const buff = SKILLS.scudo_duramento.buff!;
const freshShield = () => ({ defenseBonus: buff.defense, remainingTurns: buff.duration });

test('Scudo: +30% difesa per due risposte nemiche, poi danno normale', () => {
  const shield = freshShield();
  assert.equal(SKILLS.scudo_duramento.cd, 4);
  const first = resolveShieldedHit(30, 20, shield, () => .99);
  assert.equal(first.dmg, 14);
  assert.equal(first.shield?.remainingTurns, 1);
  const second = resolveShieldedHit(30, 20, first.shield, () => .99);
  assert.equal(second.dmg, 14);
  assert.equal(second.shield, null);
  assert.equal(resolveShieldedHit(30, 20, second.shield, () => .99).dmg, 18);
  assert.deepEqual(shield, freshShield(), 'nessuna mutazione o accumulo sulla difesa base');
});

test('Scudo: difesa frazionaria prima del danno e del critico, con arrotondamento finale', () => {
  assert.equal(shieldDefense(11, freshShield()), 14.3);
  assert.equal(resolveShieldedHit(15, 11, freshShield(), () => .99).dmg, 6);
  const critical = resolveShieldedHit(15, 11, freshShield(), () => .05);
  assert.equal(critical.dmg, 9);
  assert.equal(critical.isCrit, true);
  assert.equal(critical.shield?.remainingTurns, 1);
});

test('Scudo: un colpo al danno minimo consuma comunque una risposta protetta', () => {
  const hit = resolveShieldedHit(1, 100, freshShield(), () => .99);
  assert.equal(hit.dmg, 3);
  assert.equal(hit.shield?.remainingTurns, 1);
});

test('Scudo assente o scaduto: formula e statistiche preesistenti invariate', () => {
  for (const shield of [null, { defenseBonus: .3, remainingTurns: 0 }]) {
    assert.equal(shieldDefense(20, shield), 20);
    for (const rng of [() => .99, () => .05]) {
      const hit = resolveShieldedHit(30, 20, shield, rng);
      assert.deepEqual({ dmg: hit.dmg, isCrit: hit.isCrit }, calcDamage(30, 20, rng));
      assert.equal(hit.shield, null);
    }
  }
});

