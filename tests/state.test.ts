import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCard } from '../lib/data/cards';
import { EQUIPMENT } from '../lib/data/equipment';
import { addCards, applyItemsView, applySaveView, earn, itemsView, saveView, spend, toggleCard } from '../lib/game/state';
import { defaultSave, type GameSaveV1 } from '../lib/save';

const NOW = 1_800_000_000_000;
const card = (name: string) => {
  const c = findCard(name);
  assert.ok(c, name);
  return c;
};

/** Salvataggio con dati "scomodi": una carta e due oggetti che il catalogo non conosce. */
function rich(): GameSaveV1 {
  const s = defaultSave(NOW);
  s.player = { level: 4, xp: 250 };
  s.currency.fragments = 320;
  s.collection = {
    'Michele Castaldo': { collectedAt: 1000, level: 3, xp: 40 },
    'Carta Rimossa': { collectedAt: 2000, level: 7, xp: 5 },
  };
  s.equipment = {
    'Michele Castaldo': { weapon: 'Pugnale da Cucina', armor: 'Oggetto Rimosso' },
    'Carta Rimossa': { accessory: 'Anello del Ritardo' },
  };
  s.inventory = { potions: 2, items: ['Pugnale da Cucina', 'Oggetto Rimosso', 'Pugnale da Cucina'] };
  return s;
}

const frozen = (s: GameSaveV1) => JSON.stringify(s);

test('addCards: aggiunge le nuove, salta le possedute, non modifica l\'originale', () => {
  const s = rich();
  const before = frozen(s);
  const r = addCards(s, [card('Michele Castaldo'), card('Marco Manna'), card('Ugo Verola')], NOW);
  assert.equal(r.added, 2);
  assert.deepEqual(r.save.collection['Marco Manna'], { collectedAt: NOW, level: 1, xp: 0 });
  assert.deepEqual(r.save.collection['Michele Castaldo'], { collectedAt: 1000, level: 3, xp: 65 });
  assert.equal(frozen(s), before);
});

test('addCards: i duplicati assegnano +25 XP alla carta posseduta', () => {
  const s = rich();
  const r = addCards(s, [card('Michele Castaldo')], NOW);
  assert.equal(r.added, 0);
  assert.deepEqual(r.save.collection['Michele Castaldo'], { collectedAt: 1000, level: 3, xp: 65 });
});

test('toggleCard: aggiunge e rimuove solo la carta indicata', () => {
  const s = rich();
  const on = toggleCard(s, card('Marco Manna'), NOW);
  assert.equal(on.owned, true);
  const off = toggleCard(on.save, card('Michele Castaldo'), NOW);
  assert.equal(off.owned, false);
  assert.deepEqual(Object.keys(off.save.collection).sort(), ['Carta Rimossa', 'Marco Manna']);
  assert.deepEqual(off.save.collection['Carta Rimossa'], { collectedAt: 2000, level: 7, xp: 5 });
});

test('spend: saldo esatto, saldo insufficiente, importi non validi', () => {
  const s = rich();
  assert.equal(spend(s, 320)?.currency.fragments, 0);
  assert.equal(spend(s, 321), null);
  assert.equal(spend(s, 0)?.currency.fragments, 320, 'spendere 0 è lecito e non cambia il saldo');
  assert.equal(spend(s, 50)?.currency.fragments, 270);
  for (const bad of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 2]) assert.throws(() => spend(s, bad), RangeError, String(bad));
});

test('spend e earn non modificano l\'originale e il saldo non scende sotto zero', () => {
  const s = rich();
  const before = frozen(s);
  spend(s, 100);
  earn(s, 100);
  assert.equal(frozen(s), before);
  assert.equal(earn(s, 5).currency.fragments, 325);
  for (const bad of [-1, 2.5, NaN]) assert.throws(() => earn(s, bad), RangeError);
  assert.throws(() => earn(earn(s, Number.MAX_SAFE_INTEGER - 320), 1), RangeError);
});

test('saveView e itemsView: nomi risolti sul catalogo, nomi sconosciuti non mostrati', () => {
  const s = rich();
  const sv = saveView(s);
  assert.deepEqual([sv.level, sv.xp], [4, 250]);
  assert.equal(sv.equipped['Michele Castaldo'].weapon?.nome, 'Pugnale da Cucina');
  assert.equal(sv.equipped['Michele Castaldo'].armor, undefined);
  const iv = itemsView(s);
  assert.equal(iv.potions, 2);
  assert.deepEqual(iv.inventory?.map((i) => i.nome), ['Pugnale da Cucina', 'Pugnale da Cucina']);
});

test('applySaveView con la vista invariata non cambia nulla (nessuna perdita di dati nascosti)', () => {
  const s = rich();
  const view = saveView(s);
  assert.deepEqual(applySaveView(s, view, view), s);
  const items = itemsView(s);
  assert.deepEqual(applyItemsView(s, items).inventory.items.sort(), [...s.inventory.items].sort());
});

test('applySaveView: livello, XP, equipaggiamento nuovo, sostituito e rimosso', () => {
  const s = rich();
  s.collection['Marco Manna'] = { collectedAt: NOW, level: 1, xp: 0 };
  s.inventory.items.push('Fucile da Caccia', 'Maglia di Lana');
  const before = saveView(s);
  const maglia = EQUIPMENT.find((i) => i.nome === 'Maglia di Lana');
  const fucile = EQUIPMENT.find((i) => i.nome === 'Fucile da Caccia');
  assert.ok(maglia && fucile);
  const after = structuredClone(before);
  after.level = 5;
  after.xp = 10;
  after.equipped['Michele Castaldo'] = { weapon: fucile }; // sostituisce l'arma, l'armatura nota alla vista non c'era
  after.equipped['Marco Manna'] = { armor: maglia };
  const next = applySaveView(s, before, after);
  assert.deepEqual(next.player, { level: 5, xp: 10 });
  assert.equal(next.equipment['Michele Castaldo'].weapon, 'Fucile da Caccia');
  assert.equal(next.equipment['Michele Castaldo'].armor, 'Oggetto Rimosso', 'oggetto sconosciuto conservato');
  assert.equal(next.equipment['Marco Manna'].armor, 'Maglia di Lana');
  assert.equal(next.equipment['Carta Rimossa'].accessory, 'Anello del Ritardo');

  const removed = structuredClone(after);
  delete removed.equipped['Michele Castaldo'].weapon;
  assert.equal(applySaveView(next, saveView(next), removed).equipment['Michele Castaldo'].weapon, undefined);
});

test('applySaveView: livello o XP non validi sono rifiutati', () => {
  const s = rich();
  const v = saveView(s);
  for (const bad of [{ ...v, level: 0 }, { ...v, level: 1.5 }, { ...v, xp: -1 }, { ...v, xp: NaN }]) {
    assert.throws(() => applySaveView(s, v, bad), RangeError);
  }
});

test('applyItemsView: pozioni, nuovi oggetti accodati, oggetti sconosciuti conservati', () => {
  const s = rich();
  const items = itemsView(s);
  const anello = EQUIPMENT.find((i) => i.nome === 'Anello del Ritardo');
  assert.ok(anello);
  const next = applyItemsView(s, { potions: 3, inventory: [...(items.inventory ?? []), anello] });
  assert.equal(next.inventory.potions, 3);
  assert.deepEqual([...next.inventory.items].sort(), ['Anello del Ritardo', 'Oggetto Rimosso', 'Pugnale da Cucina', 'Pugnale da Cucina']);
  for (const bad of [-1, 1.5, NaN]) assert.throws(() => applyItemsView(s, { potions: bad }), RangeError);
  assert.equal(applyItemsView(s, {}).inventory.potions, 0);
});
