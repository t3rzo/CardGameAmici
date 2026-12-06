import { findCard, type Card } from '../data/cards';
import type { Rarity } from '../rarity';
import { isOwned, type CollectionData } from './collection';

export const SQUAD_MAX_SIZE = 3;
export const DEFAULT_COST_CAP = 10;

export const RARITY_COST: Readonly<Record<Rarity, number>> = {
  comune: 1,
  'non-comune': 2,
  raro: 3,
  epico: 4,
  esotico: 5,
  leggendario: 5,
  mitico: 6,
  segreto: 7,
};

export function cardCost(card: Pick<Card, 'rarity'>): number {
  return RARITY_COST[card.rarity];
}

export function squadCost(cardNames: readonly string[]): number {
  let total = 0;
  for (const name of cardNames) {
    const card = findCard(name);
    if (card) total += cardCost(card);
  }
  return total;
}

export interface SquadValidation {
  ok: boolean;
  cards: Card[];
  totalCost: number;
  costCap: number | null;
  errors: string[];
}

/** Valida una formazione a staffetta fino a 3 carte (con supporto opzionale al limite di costo rarità). */
export function validateSquad(
  cardNames: readonly string[],
  options: { collection?: CollectionData; costCap?: number | null; maxSize?: number } = {},
): SquadValidation {
  const maxSize = options.maxSize ?? SQUAD_MAX_SIZE;
  const costCap = options.costCap ?? null;
  const errors: string[] = [];
  const cards: Card[] = [];
  const seen = new Set<string>();

  if (cardNames.length === 0) errors.push('Seleziona almeno una carta per la squadra.');
  if (cardNames.length > maxSize) errors.push(`Massimo ${maxSize} carte per squadra.`);

  for (const raw of cardNames) {
    const card = findCard(raw);
    if (!card) {
      errors.push(`Carta non trovata: ${raw}.`);
      continue;
    }
    if (seen.has(card.name)) {
      errors.push(`Carta duplicata nella squadra: ${card.name}.`);
      continue;
    }
    if (options.collection && !isOwned(options.collection, card.name)) {
      errors.push(`Carta non posseduta: ${card.name}.`);
      continue;
    }
    seen.add(card.name);
    cards.push(card);
  }

  const totalCost = cards.reduce((sum, c) => sum + cardCost(c), 0);
  if (costCap !== null && totalCost > costCap) {
    errors.push(`Costo squadra ${totalCost}/${costCap}: supera il budget consentito.`);
  }

  return {
    ok: errors.length === 0 && cards.length > 0,
    cards,
    totalCost,
    costCap,
    errors,
  };
}
