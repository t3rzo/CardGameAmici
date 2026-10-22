import type { EquipmentItem } from '../data/equipment';
import { STAT_KEYS, type Stats } from './stats';

const LABELS: Record<keyof Stats, string> = { attack: 'ATK', health: 'HP', defense: 'DEF', speed: 'SPD' };

const signed = (n: number) => `${n > 0 ? '+' : ''}${n}`;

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
