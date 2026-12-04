import { EQUIPMENT, type EquipmentItem, type EquipmentSynergy } from '../data/equipment';
import type { EquipmentOwnership } from './equipment-ownership';
import { STAT_KEYS, type Stats } from './stats';

const LABELS: Record<keyof Stats, string> = { attack: 'ATK', health: 'HP', defense: 'DEF', speed: 'SPD' };

const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;

/** Restituisce gli oggetti validamente equipaggiati su una carta. */
export function equippedItems(cardName: string, ownership?: EquipmentOwnership): EquipmentItem[] {
  const result: EquipmentItem[] = [];
  for (const assignment of ownership?.assignments ?? []) {
    if (assignment.cardName !== cardName || assignment.status !== 'usable') continue;
    const item = EQUIPMENT.find(i => i.nome === assignment.itemName && i.slot === assignment.slot);
    if (item) result.push(item);
  }
  return result;
}

/** Sinergie passive condizionali attive dagli oggetti equipaggiati. */
export function equippedSynergies(cardName: string, ownership?: EquipmentOwnership): EquipmentSynergy[] {
  return equippedItems(cardName, ownership).flatMap((item) => (item.synergy ? [item.synergy] : []));
}

/** Solo assegnazioni validate; i dati storici degli oggetti non forniscono mai bonus. */
export function equipmentBonuses(cardName: string, ownership?: EquipmentOwnership): Stats & { crit: number } {
  const total = { attack: 0, health: 0, defense: 0, speed: 0, crit: 0 };
  for (const item of equippedItems(cardName, ownership)) {
    for (const key of STAT_KEYS) total[key] += item.bonus[key] ?? 0;
    total.crit += item.crit ?? 0;
  }
  return total;
}

/** Testo breve dei bonus, per esempio "ATK+5 SPD-2 CRIT+15%". Ordine fisso; i bonus a zero o assenti sono omessi. */
export function formatBonus(item: EquipmentItem): string {
  const parts: string[] = [];
  for (const key of STAT_KEYS) {
    const value = item.bonus[key];
    if (value) parts.push(`${LABELS[key]}${signed(value)}`);
  }
  if (item.crit) parts.push(`CRIT+${Math.round(item.crit * 100)}%`);
  return parts.join(' ');
}
