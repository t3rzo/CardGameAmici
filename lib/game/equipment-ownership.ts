import { findCard } from '../data/cards';
import { EQUIPMENT, type EquipmentItem, type EquipSlot } from '../data/equipment';
import type { GameSaveV1 } from '../save';

export type EquipmentReason = 'card-unavailable' | 'unknown-item' | 'wrong-slot' | 'insufficient-copies' | 'save-unavailable';
type RuleReason = Exclude<EquipmentReason, 'save-unavailable'>;
export type EquipmentActionResult = { ok: true; changed: boolean } | { ok: false; reason: EquipmentReason };
export class EquipmentRuleError extends RangeError {
  constructor(readonly reason: RuleReason) { super(reason); this.name = 'EquipmentRuleError'; }
}
export interface EquipmentStock { item: EquipmentItem; owned: number; assigned: number; available: number; }
export interface EquipmentAssignment { cardName: string; slot: EquipSlot; itemName: string; status: 'usable' | 'pending'; reasons: readonly RuleReason[]; }
export interface EquipmentOwnership { stock: readonly EquipmentStock[]; assignments: readonly EquipmentAssignment[]; }

const SLOTS: readonly EquipSlot[] = ['weapon', 'armor', 'accessory'];
const itemByName = (name: string) => EQUIPMENT.find(item => item.nome === name);
function reference(save: GameSaveV1, card: string, slot: EquipSlot): string | undefined {
  return Object.hasOwn(save.equipment, card) ? save.equipment[card][slot] : undefined;
}
function counts(save: GameSaveV1) {
  const owned = new Map<string, number>(), assigned = new Map<string, number>();
  for (const name of save.inventory.items) owned.set(name, (owned.get(name) ?? 0) + 1);
  for (const slots of Object.values(save.equipment)) for (const slot of SLOTS) {
    const name = slots[slot];
    if (name !== undefined) assigned.set(name, (assigned.get(name) ?? 0) + 1);
  }
  return { owned, assigned };
}
function reasons(save: GameSaveV1, card: string, slot: EquipSlot, name: string, totals: ReturnType<typeof counts>): RuleReason[] {
  const result: RuleReason[] = [], item = itemByName(name);
  if (!findCard(card) || !Object.hasOwn(save.collection, card)) result.push('card-unavailable');
  if (!item) result.push('unknown-item');
  else if (item.slot !== slot) result.push('wrong-slot');
  if ((totals.assigned.get(name) ?? 0) > (totals.owned.get(name) ?? 0)) result.push('insufficient-copies');
  return result;
}

/** Vista derivata: i riferimenti storici non sono ripuliti o promossi a copie possedute. */
export function getEquipmentOwnership(save: GameSaveV1): EquipmentOwnership {
  const totals = counts(save);
  const stock = EQUIPMENT.map(item => {
    const owned = totals.owned.get(item.nome) ?? 0, assigned = totals.assigned.get(item.nome) ?? 0;
    return { item, owned, assigned, available: Math.max(0, owned - assigned) };
  });
  const assignments = Object.entries(save.equipment).flatMap(([cardName, slots]) =>
    SLOTS.flatMap((slot): EquipmentAssignment[] => {
      const itemName = slots[slot];
      if (itemName === undefined) return [];
      const issues = reasons(save, cardName, slot, itemName, totals);
      return [{ cardName, slot, itemName, status: issues.length ? 'pending' : 'usable', reasons: issues }];
    }),
  );
  return { stock, assignments };
}

/** Valida solo nuove assegnazioni contro il risultato finale; un vecchio deficit invariato resta conservato. */
export function validateEquipmentChanges(before: GameSaveV1, after: GameSaveV1): boolean {
  const totals = counts(after);
  let changed = false;
  for (const card of new Set([...Object.keys(before.equipment), ...Object.keys(after.equipment)])) for (const slot of SLOTS) {
    const was = reference(before, card, slot), now = reference(after, card, slot);
    if (was === now) continue;
    changed = true;
    if (now !== undefined) {
      const issue = reasons(after, card, slot, now, totals)[0];
      if (issue) throw new EquipmentRuleError(issue);
    }
  }
  return changed;
}

export function changeEquipment(save: GameSaveV1, cardName: string, slot: EquipSlot, itemName: string | null): GameSaveV1 {
  if (!SLOTS.includes(slot)) throw new EquipmentRuleError('wrong-slot');
  const was = reference(save, cardName, slot);
  if (itemName === null && was === undefined) return save;
  if (was === itemName) {
    const issue = reasons(save, cardName, slot, itemName, counts(save))[0];
    if (issue) throw new EquipmentRuleError(issue);
    return save;
  }
  const slots = { ...(Object.hasOwn(save.equipment, cardName) ? save.equipment[cardName] : {}) };
  if (itemName === null) delete slots[slot];
  else slots[slot] = itemName;
  const next = { ...save, equipment: { ...save.equipment, [cardName]: slots } };
  validateEquipmentChanges(save, next);
  return next;
}
