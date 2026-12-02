/**
 * Stato di gioco come funzioni pure sul salvataggio canonico (GameSaveV1).
 * Le "viste" ricostruiscono, dal salvataggio, il formato che i componenti già conoscono;
 * le funzioni `apply*` riportano i cambi nel salvataggio senza perdere i dati che la vista non mostra
 * (carte e oggetti che non sono più nel catalogo restano nel salvataggio).
 */
import type { Card } from '../data/cards';
import { validateEquipmentChanges } from './equipment-ownership';
import { EQUIPMENT, type EquipSlot } from '../data/equipment';
import type { EquipmentSlotsV1, GameSaveV1 } from '../save';
import type { ItemsData, SaveData } from '../types';

const SLOTS: readonly EquipSlot[] = ['weapon', 'armor', 'accessory'];
const itemByName = (name: string) => EQUIPMENT.find((i) => i.nome === name);
const owns = (save: GameSaveV1, name: string) => Object.hasOwn(save.collection, name);

// --- viste -----------------------------------------------------------------------------

export function saveView(save: GameSaveV1): SaveData {
  return {
    level: save.player.level,
    xp: save.player.xp,
    equipped: Object.fromEntries(
      Object.entries(save.equipment).map(([card, slots]): [string, SaveData['equipped'][string]] => [
        card,
        Object.fromEntries(
          SLOTS.flatMap((slot): Array<[EquipSlot, NonNullable<ReturnType<typeof itemByName>>]> => {
            const item = slots[slot] ? itemByName(slots[slot]) : undefined;
            return item ? [[slot, item]] : [];
          }),
        ),
      ]),
    ),
  };
}

export function itemsView(save: GameSaveV1): ItemsData {
  return {
    potions: save.inventory.potions,
    inventory: save.inventory.items.flatMap((name) => {
      const item = itemByName(name);
      return item ? [item] : [];
    }),
  };
}

// --- collezione ------------------------------------------------------------------------

export const CARD_DUPLICATE_XP = 25;

export function addCards(save: GameSaveV1, cards: readonly Card[], now: number): { save: GameSaveV1; added: number } {
  const collection = { ...save.collection };
  let added = 0;
  let changed = false;
  for (const card of cards) {
    if (Object.hasOwn(collection, card.name)) {
      const prev = collection[card.name];
      let level = prev.level;
      let xp = prev.xp + CARD_DUPLICATE_XP;
      while (xp >= level * 100) {
        xp -= level * 100;
        level += 1;
      }
      collection[card.name] = { ...prev, level, xp };
      changed = true;
      continue;
    }
    collection[card.name] = { collectedAt: now, level: 1, xp: 0 };
    added++;
    changed = true;
  }
  return { save: changed ? { ...save, collection } : save, added };
}

export function usePotion(save: GameSaveV1): GameSaveV1 | null {
  if (save.inventory.potions <= 0) return null;
  return { ...save, inventory: { ...save.inventory, potions: save.inventory.potions - 1 } };
}

export function toggleCard(save: GameSaveV1, card: Card, now: number): { save: GameSaveV1; owned: boolean } {
  if (owns(save, card.name)) {
    const collection = Object.fromEntries(Object.entries(save.collection).filter(([name]) => name !== card.name));
    return { save: { ...save, collection }, owned: false };
  }
  return { save: addCards(save, [card], now).save, owned: true };
}

// --- valuta ----------------------------------------------------------------------------

function assertAmount(amount: number): void {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new RangeError(`Importo non valido: ${amount}`);
}

/** Null se i Fragment non bastano. Importi negativi, decimali o non numerici sono un errore di programmazione. */
export function spend(save: GameSaveV1, amount: number): GameSaveV1 | null {
  assertAmount(amount);
  if (save.currency.fragments < amount) return null;
  return { ...save, currency: { ...save.currency, fragments: save.currency.fragments - amount } };
}

export function earn(save: GameSaveV1, amount: number): GameSaveV1 {
  assertAmount(amount);
  const fragments = save.currency.fragments + amount;
  if (!Number.isSafeInteger(fragments)) throw new RangeError('Saldo fuori dai limiti');
  return { ...save, currency: { ...save.currency, fragments } };
}

// --- riporto dei cambi dalle viste -----------------------------------------------------

/** Riporta livello, XP ed equipaggiamento. Cambia solo gli slot che differiscono tra `before` e `after`. */
export function applySaveView(save: GameSaveV1, before: SaveData, after: SaveData): GameSaveV1 {
  if (!Number.isSafeInteger(after.level) || after.level < 1) throw new RangeError(`Livello non valido: ${after.level}`);
  if (!Number.isSafeInteger(after.xp) || after.xp < 0) throw new RangeError(`XP non validi: ${after.xp}`);

  const equipment: Record<string, EquipmentSlotsV1> = Object.fromEntries(
    Object.entries(save.equipment).map(([card, slots]) => [card, { ...slots }]),
  );
  for (const card of new Set([...Object.keys(before.equipped), ...Object.keys(after.equipped)])) {
    for (const slot of SLOTS) {
      const was = before.equipped[card]?.[slot]?.nome;
      const now = after.equipped[card]?.[slot]?.nome;
      if (was === now) continue;
      if (!Object.hasOwn(equipment, card)) Object.defineProperty(equipment, card, { value: {}, enumerable: true, writable: true, configurable: true });
      const slots = equipment[card];
      if (now === undefined) delete slots[slot];
      else slots[slot] = now;
    }
  }
  const next = { ...save, player: { level: after.level, xp: after.xp }, equipment };
  if (!validateEquipmentChanges(save, next)) next.equipment = save.equipment;
  return next;
}

/** Riporta pozioni e inventario. Gli oggetti che non sono più nel catalogo restano nel salvataggio. */
export function applyItemsView(save: GameSaveV1, after: ItemsData): GameSaveV1 {
  const potions = after.potions ?? 0;
  if (!Number.isSafeInteger(potions) || potions < 0) throw new RangeError(`Pozioni non valide: ${potions}`);
  const kept = save.inventory.items.filter((name) => !itemByName(name));
  return { ...save, inventory: { potions, items: [...kept, ...(after.inventory ?? []).map((i) => i.nome)] } };
}
