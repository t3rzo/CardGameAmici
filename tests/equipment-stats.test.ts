import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EQUIPMENT } from '../lib/data/equipment';
import { formatBonus } from '../lib/game/equipment';
import { STAT_KEYS } from '../lib/game/stats';

test('24 oggetti: 8 armi, 8 armature, 8 accessori (tutte le rarità in ogni slot), nomi unici', () => {
  assert.equal(EQUIPMENT.length, 24);
  assert.equal(new Set(EQUIPMENT.map((i) => i.nome)).size, 24);
  const count = (slot: string) => EQUIPMENT.filter((i) => i.slot === slot).length;
  assert.deepEqual([count('weapon'), count('armor'), count('accessory')], [8, 8, 8]);
  for (const slot of ['weapon', 'armor', 'accessory'] as const) {
    for (const rarity of ['comune', 'non-comune', 'raro', 'epico', 'esotico', 'leggendario', 'mitico', 'segreto'] as const) {
      assert.ok(EQUIPMENT.some((i) => i.slot === slot && i.rarity === rarity), `${slot} ${rarity} mancante`);
    }
  }
});

test('i bonus usano solo le chiavi canoniche e sono numeri interi', () => {
  for (const item of EQUIPMENT) {
    for (const [key, value] of Object.entries(item.bonus)) {
      assert.ok((STAT_KEYS as readonly string[]).includes(key), `${item.nome}: chiave ${key}`);
      assert.ok(Number.isInteger(value) && value !== 0, `${item.nome}.${key}`);
    }
    assert.ok(Object.keys(item.bonus).length > 0 || item.crit, `${item.nome}: nessun effetto`);
  }
});

test('formatBonus: casi limite', () => {
  const base = { nome: 'x', slot: 'weapon', rarity: 'comune', desc: '', icon: '' } as const;
  assert.equal(formatBonus({ ...base, bonus: {} }), '');
  assert.equal(formatBonus({ ...base, bonus: { speed: -3 } }), 'SPD-3');
  assert.equal(formatBonus({ ...base, bonus: { attack: 0 } }), '');
  assert.equal(formatBonus({ ...base, bonus: { health: 2, attack: 1 }, crit: 0.3 }), 'ATK+1 HP+2 CRIT+30%');
});
