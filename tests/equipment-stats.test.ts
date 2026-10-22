import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EQUIPMENT } from '../lib/data/equipment';
import { formatBonus } from '../lib/game/equipment';
import { STAT_KEYS } from '../lib/game/stats';

// Valori e testo del modale come erano prima del passaggio ai nomi canonici (chiavi italiane, scritte a mano).
type Old = { attacco?: number; vita?: number; difesa?: number; velocità?: number; crit?: number };
const OLD: Record<string, Old> = {
  'Pugnale da Cucina': { attacco: 5, velocità: 2 },
  'Fucile da Caccia': { attacco: 15, velocità: -2 },
  'Macheta Termica': { attacco: 22, velocità: 3, crit: 0.15 },
  'Ascia del Colosso': { attacco: 35, difesa: 5, velocità: -5 },
  'Kanabo Energetico': { attacco: 45, velocità: 4, crit: 0.2 },
  'Glitch Blade': { attacco: 60, velocità: 10, crit: 0.25 },
  'Maglia di Lana': { vita: 10, difesa: 3 },
  'Corazza da Combattimento': { vita: 25, difesa: 8, velocità: -2 },
  'Piastre del Giudice': { vita: 45, difesa: 15, velocità: -4 },
  'Tunica del Cyborg': { vita: 35, difesa: 12, velocità: 5 },
  'Sudario del Vuoto': { vita: 60, difesa: 25, velocità: 3 },
  'Anello del Ritardo': { velocità: 3 },
  'Collana dei Cuori': { attacco: 5, vita: 15 },
  'Occhiali da Soothsayer': { crit: 0.08, velocità: 4 },
  'Polsino di Ferro': { difesa: 7, vita: 20 },
  'Amuleto della Stella Morente': { attacco: 12, velocità: 6, crit: 0.15 },
  "CD-ROM dell'Arcobaleno": { attacco: 20, difesa: 10, velocità: 8, crit: 0.3 },
};

/** Algoritmo del vecchio modale, riscritto qui in modo indipendente. */
function oldText(o: Old): string {
  return [
    o.attacco ? `ATK+${o.attacco}` : '',
    o.vita ? `HP+${o.vita}` : '',
    o.difesa ? `DEF+${o.difesa}` : '',
    o.velocità ? `SPD${o.velocità > 0 ? '+' : ''}${o.velocità}` : '',
    o.crit ? `CRIT+${Math.round(o.crit * 100)}%` : '',
  ].filter(Boolean).join(' ');
}

test('17 oggetti: 6 armi, 5 armature, 6 accessori, nomi unici', () => {
  assert.equal(EQUIPMENT.length, 17);
  assert.equal(new Set(EQUIPMENT.map((i) => i.nome)).size, 17);
  const count = (slot: string) => EQUIPMENT.filter((i) => i.slot === slot).length;
  assert.deepEqual([count('weapon'), count('armor'), count('accessory')], [6, 5, 6]);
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

test('i bonus coincidono con i valori di prima, oggetto per oggetto', () => {
  assert.deepEqual(EQUIPMENT.map((i) => i.nome).sort(), Object.keys(OLD).sort());
  for (const item of EQUIPMENT) {
    const o = OLD[item.nome];
    const expected = Object.fromEntries(
      Object.entries({ attack: o.attacco, health: o.vita, defense: o.difesa, speed: o.velocità }).filter(([, v]) => v !== undefined),
    );
    assert.deepEqual(item.bonus, expected, item.nome);
    assert.equal(item.crit, o.crit, `${item.nome}: crit`);
  }
});

test('il testo dei bonus nel modale è identico a quello di prima', () => {
  for (const item of EQUIPMENT) assert.equal(formatBonus(item), oldText(OLD[item.nome]), item.nome);
});

test('formatBonus: casi limite', () => {
  const base = { nome: 'x', slot: 'weapon', rarity: 'comune', desc: '', icon: '' } as const;
  assert.equal(formatBonus({ ...base, bonus: {} }), '');
  assert.equal(formatBonus({ ...base, bonus: { speed: -3 } }), 'SPD-3');
  assert.equal(formatBonus({ ...base, bonus: { attack: 0 } }), '');
  assert.equal(formatBonus({ ...base, bonus: { health: 2, attack: 1 }, crit: 0.3 }), 'ATK+1 HP+2 CRIT+30%');
});
