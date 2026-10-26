import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Card } from '../lib/data/cards';
import { EQUIPMENT } from '../lib/data/equipment';
import { defaultSave } from '../lib/save';
import { playerBattleStats, calcDamage } from '../lib/game/battle';
import { getEquipmentOwnership } from '../lib/game/equipment-ownership';

const card: Card = { name: 'Michele Castaldo', rarity: 'comune', desc: '', stats: { attack: 20, health: 30, defense: 10, speed: 15 } };
function fixture(names: string[]) {
  const save = defaultSave(1000);
  save.collection[card.name] = { collectedAt: 1000, level: 7, xp: 25 };
  save.inventory.items = [...names];
  save.equipment[card.name] = Object.fromEntries(names.map(name => [EQUIPMENT.find(i => i.nome === name)!.slot, name]));
  return save;
}

test('equipaggiamento: HP+60 aggiunge60 HP effettivi dopo il moltiplicatore e non muta i dati', () => {
  const save = fixture(['Sudario del Vuoto']);
  const before = JSON.stringify({ save, card });
  const stats = playerBattleStats(card, getEquipmentOwnership(save));
  assert.equal(stats.health, 210);
  assert.equal(stats.defense, 10 + EQUIPMENT.find(i => i.nome === 'Sudario del Vuoto')!.bonus.defense!);
  assert.equal(JSON.stringify({ save, card }), before);
});

test('equipaggiamento: arma armatura accessorio sommano bonus e critico dal catalogo', () => {
  const names = ['Glitch Blade', 'Sudario del Vuoto', "CD-ROM dell'Arcobaleno"];
  const ownership = getEquipmentOwnership(fixture(names));
  const stats = playerBattleStats(card, ownership);
  const weapon = EQUIPMENT.find(i => i.nome === names[0])!;
  const armor = EQUIPMENT.find(i => i.nome === names[1])!;
  const accessory = EQUIPMENT.find(i => i.nome === names[2])!;
  const { critChance, ...effective } = stats;
  assert.deepEqual(effective, {
    attack: 20 + weapon.bonus.attack! + accessory.bonus.attack!,
    health: 210,
    defense: 10 + armor.bonus.defense! + accessory.bonus.defense!,
    speed: 15 + weapon.bonus.speed! + armor.bonus.speed! + accessory.bonus.speed!,
  });
  assert.ok(Math.abs(critChance - (.1 + weapon.crit! + accessory.crit!)) < 1e-12);
});

test('equipaggiamento: inventario non assegnato, riferimenti pending e slot errati non danno bonus', () => {
  const save = fixture(['Sudario del Vuoto']);
  save.equipment = {};
  assert.equal(playerBattleStats(card, getEquipmentOwnership(save)).health, 150);
  save.equipment[card.name] = { armor: 'Sudario del Vuoto' };
  save.inventory.items = [];
  assert.equal(playerBattleStats(card, getEquipmentOwnership(save)).health, 150);
  save.inventory.items = ['Sudario del Vuoto'];
  save.equipment[card.name] = { weapon: 'Sudario del Vuoto' };
  assert.equal(playerBattleStats(card, getEquipmentOwnership(save)).health, 150);
  save.equipment[card.name] = { armor: 'Sudario del Vuoto' };
  save.collection['Marco Manna'] = { collectedAt: 1, level: 1, xp: 0 };
  save.equipment['Marco Manna'] = { armor: 'Sudario del Vuoto' };
  assert.equal(playerBattleStats(card, getEquipmentOwnership(save)).health, 150, 'copie insufficienti: nessuna assegnazione promossa');
});

test('equipaggiamento: malus velocita e minimi non producono statistiche negative', () => {
  const slow = { ...card, stats: { attack: 0, health: 0, defense: -2, speed: 1 } };
  const result = playerBattleStats(slow, getEquipmentOwnership(fixture(['Fucile da Caccia'])));
  assert.equal(result.speed, 0);
  assert.equal(result.defense, 0);
  assert.equal(result.health, 1);
  assert.ok(result.attack >= 1);
});

test('critico: bonus del giocatore raggiunge attacchi normali e Furia senza trasferirsi al nemico', () => {
  assert.equal(calcDamage(20, 10, () => .2, false, .25).isCrit, true);
  assert.equal(calcDamage(20, 10, () => .2).isCrit, false);
  assert.deepEqual(calcDamage(20, 10, () => .99, true, .8), { dmg: 21, isCrit: true });
  assert.equal(calcDamage(20, 10, () => .99, false, 2).isCrit, true);
  assert.equal(calcDamage(20, 10, () => 0, false, -1).isCrit, false);
});
