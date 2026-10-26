import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeEquipment, getEquipmentOwnership, EquipmentRuleError } from '../lib/game/equipment-ownership';
import { applySaveView, saveView } from '../lib/game/state';
import { createGameStore } from '../lib/game/store';
import { EQUIPMENT, type EquipSlot } from '../lib/data/equipment';
import { newGameSave, type GameSaveV1 } from '../lib/save';
import { SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';

const A = 'Michele Castaldo', B = 'Marco Manna', P = 'Pugnale da Cucina', F = 'Fucile da Caccia';
const NOW = 1800000000000;
function seed(items: string[] = []): GameSaveV1 {
  const s = newGameSave(NOW);
  s.collection = { [A]: { collectedAt: NOW, level: 1, xp: 0 }, [B]: { collectedAt: NOW, level: 1, xp: 0 } };
  s.inventory = { potions: 3, items }; s.currency.fragments = 320;
  return s;
}
const stock = (s: GameSaveV1) => getEquipmentOwnership(s).stock.find(x => x.item.nome === P)!;
const reason = (want: string) => (e: unknown) => e instanceof EquipmentRuleError && e.reason === want;
function open(s: GameSaveV1) {
  const storage = new FakeStorage(); storage.setItem(SAVE_KEY, JSON.stringify(s));
  const store = createGameStore(storage, { clock: () => NOW });
  return { storage, store };
}

test('B4 P1: due copie coprono due assegnazioni senza mutazioni', () => {
  const s = seed([P, P]); s.equipment = { [A]: { weapon: P }, [B]: { weapon: P } };
  const before = structuredClone(s), v = getEquipmentOwnership(s), st = stock(s);
  assert.deepEqual([st.owned, st.assigned, st.available], [2, 2, 0]);
  assert.deepEqual(v.assignments.map(a => a.status), ['usable', 'usable']); assert.deepEqual(s, before);
});
test('B4 P2: sovrannumero senza precedenza anche invertendo ordine', () => {
  for (const keys of [[A, B], [B, A]]) {
    const s = seed([P]); s.equipment = Object.fromEntries(keys.map(k => [k, { weapon: P }]));
    assert.deepEqual(getEquipmentOwnership(s).assignments.map(a => a.status), ['pending', 'pending']);
    assert.ok(getEquipmentOwnership(s).assignments.every(a => a.reasons.includes('insufficient-copies')));
    assert.equal(stock(s).available, 0);
  }
});
test('B4 P3: carte non disponibili e slot errati prenotano comunque', () => {
  for (const [name, slot] of [['Carta Rimossa', 'weapon'], [B, 'weapon'], [B, 'armor']] as const) {
    const s = seed([P]); if (name === B && slot === 'weapon') delete s.collection[B];
    s.equipment = { [name]: { [slot]: P } };
    assert.equal(stock(s).assigned, 1); assert.equal(stock(s).available, 0);
    assert.equal(getEquipmentOwnership(s).assignments[0].status, 'pending');
    assert.throws(() => changeEquipment(s, A, 'weapon', P), reason('insufficient-copies'));
  }
});
test('B4 P4/P5: riferimenti sconosciuti rimovibili senza copie gratuite', () => {
  const s = seed(); s.equipment = { 'Carta Rimossa': { armor: 'Oggetto Rimosso', weapon: P } };
  const v = getEquipmentOwnership(s); assert.equal(v.assignments.length, 2);
  assert.ok(v.assignments.every(a => a.status === 'pending'));
  const n = changeEquipment(s, 'Carta Rimossa', 'armor', null);
  assert.equal(n.equipment['Carta Rimossa'].armor, undefined); assert.equal(n.equipment['Carta Rimossa'].weapon, P);
  const end = changeEquipment(n, 'Carta Rimossa', 'weapon', null);
  assert.deepEqual(end.inventory, s.inventory); assert.deepEqual(end.player, s.player);
  assert.deepEqual(end.currency, s.currency); assert.deepEqual(end.collection, s.collection);
  assert.equal(changeEquipment(end, 'Carta Rimossa', 'weapon', null), end);
  assert.equal(s.equipment['Carta Rimossa'].armor, 'Oggetto Rimosso');
});
test('B4 P6: no-op valido, identico pendente non sanato', () => {
  const s = seed([P]); s.equipment = { [A]: { weapon: P } };
  assert.equal(changeEquipment(s, A, 'weapon', P), s);
  const pending = { ...s, inventory: { ...s.inventory, items: [] } };
  assert.throws(() => changeEquipment(pending, A, 'weapon', P), reason('insufficient-copies'));
});
test('B4 D1: controlli carta nome e slot anche sul percorso generico', () => {
  for (const [name, slot, item, want] of [
    ['Carta inesistente', 'weapon', P, 'card-unavailable'], [B, 'weapon', P, 'card-unavailable'],
    [A, 'weapon', 'Non esiste', 'unknown-item'], [A, 'armor', P, 'wrong-slot'],
  ] as const) {
    const s = seed([P]); delete s.collection[B]; const before = structuredClone(s);
    assert.throws(() => changeEquipment(s, name, slot, item), reason(want));
    const view = saveView(s);
    assert.throws(() => applySaveView(s, view, { ...view, equipped: { [name]: { [slot]: { nome: item, slot, rarity: 'comune' } } } }), reason(want));
    assert.deepEqual(s, before);
  }
  assert.throws(() => changeEquipment(seed([P]), A, '__proto__' as EquipSlot, P), reason('wrong-slot'));
});
test('B4 D2: callback invalido non applica nemmeno XP', () => {
  const { storage, store } = open(seed()); const before = storage.getItem(SAVE_KEY);
  store.updateSave(s => ({ ...s, xp: 999, equipped: { [A]: { weapon: EQUIPMENT[0] } } }));
  assert.equal(storage.getItem(SAVE_KEY), before); assert.equal(store.getState().save.xp, 0);
});
test('B4 D3: trasferimento finale atomico e metadati canonici', () => {
  for (const keys of [[A, B], [B, A]]) {
    const s = seed([P]); s.equipment = { [A]: { weapon: P } };
    const v = saveView(s);
    const fake = { nome: P, slot: 'armor', rarity: 'segreto' } as const;
    const eq = Object.fromEntries(keys.map(k => [k, k === A ? {} : { weapon: fake }]));
    const next = applySaveView(s, v, { ...v, equipped: eq });
    assert.equal(next.equipment[A].weapon, undefined); assert.equal(next.equipment[B].weapon, P);
    assert.equal(saveView(next).equipped[B].weapon?.rarity, 'comune'); assert.deepEqual(next.inventory, s.inventory);
  }
});
test('B4 D4: XP conserva slot e nomi sconosciuti senza bonifica', () => {
  const s = seed(); s.equipment = { [A]: { weapon: P }, 'Carta Rimossa': { armor: 'Oggetto Rimosso' } };
  const view = saveView(s), n = applySaveView(s, view, { ...view, xp: 1 });
  assert.equal(n.equipment, s.equipment); assert.deepEqual(n.inventory, s.inventory); assert.equal(n.player.xp, 1);
});
test('B4 S1/S2: copie, riapertura, doppia conferma e sostituzione fallita', () => {
  const { storage, store } = open(seed([P, P]));
  assert.deepEqual(store.equip(A, 'weapon', P), { ok: true, changed: true });
  const json = storage.getItem(SAVE_KEY);
  assert.deepEqual(store.equip(A, 'weapon', P), { ok: true, changed: false }); assert.equal(storage.getItem(SAVE_KEY), json);
  assert.deepEqual(store.equip(A, 'weapon', F), { ok: false, reason: 'insufficient-copies' });
  assert.equal(store.getState().save.equipped[A].weapon?.nome, P);
  assert.equal(store.equip(B, 'weapon', P).ok, true); assert.equal(store.getState().equipmentOwnership.stock[0].available, 0);
  assert.equal(store.unequip(A, 'weapon').ok, true);
  assert.equal(createGameStore(storage).getState().equipmentOwnership.stock[0].available, 1);
  assert.deepEqual(JSON.parse(storage.getItem(SAVE_KEY)!).inventory.items, [P, P]);
});
test('B4 S3: quota non applica equip, unequip o bypass generico', () => {
  for (const action of ['equip', 'unequip', 'generic'] as const) {
    const s = seed([P]); if (action === 'unequip') s.equipment = { [A]: { weapon: P } };
    const { storage, store } = open(s); const before = storage.getItem(SAVE_KEY), old = store.getState();
    storage.failSet = k => k === SAVE_KEY;
    if (action === 'generic') store.updateSave(v => ({ ...v, equipped: { [A]: { weapon: EQUIPMENT[0] } } }));
    else assert.deepEqual(action === 'equip' ? store.equip(A, 'weapon', P) : store.unequip(A, 'weapon'), { ok: false, reason: 'save-unavailable' });
    assert.equal(storage.getItem(SAVE_KEY), before); assert.deepEqual(store.getState().save, old.save);
    assert.deepEqual(store.getState().items, old.items); assert.equal(store.getState().currency, old.currency);
  }
});
test('B4 S4: sola lettura e conflitto non assegnano', () => {
  const storage = new FakeStorage(); storage.setItem(SAVE_KEY, JSON.stringify({ version: 99 }));
  const readOnly = createGameStore(storage);
  assert.deepEqual(readOnly.equip(A, 'weapon', P), { ok: false, reason: 'save-unavailable' });
  assert.deepEqual(readOnly.unequip(A, 'weapon'), { ok: false, reason: 'save-unavailable' });
  const o = open(seed([P])), stale = createGameStore(o.storage);
  o.store.earn(1); const before = o.storage.getItem(SAVE_KEY);
  assert.deepEqual(stale.equip(A, 'weapon', P), { ok: false, reason: 'save-unavailable' });
  assert.deepEqual(stale.unequip(A, 'weapon'), { ok: false, reason: 'save-unavailable' });
  stale.updateSave(() => { throw Error('callback obsoleto eseguito'); }); assert.equal(o.storage.getItem(SAVE_KEY), before);
});
test('B4: rimozione di chiavi non standard non modifica prototipi', () => {
  const s = seed(); s.equipment = Object.fromEntries([['__proto__', { weapon: P }], ['constructor', { armor: 'Oggetto Rimosso' }]]);
  const n = changeEquipment(s, '__proto__', 'weapon', null);
  assert.equal(Object.getPrototypeOf(n.equipment), Object.prototype); assert.equal(n.equipment['__proto__'].weapon, undefined);
  assert.equal(n.equipment['constructor'].armor, 'Oggetto Rimosso'); assert.equal(s.equipment['__proto__'].weapon, P);
});
