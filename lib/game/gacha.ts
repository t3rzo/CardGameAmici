import { CARDS, type Card } from '../data/cards';
import { RARITIES, RARITY_WEIGHTS, type Rarity } from '../rarity';

export type Rng = () => number;

export const COST_SINGLE = 50;
export const COST_TEN = 500;

/** Rarità ammesse per l'ultima carta del x10 ("Raro o superiore"): estratta in modo uniforme tra queste. */
const TEN_PULL_GUARANTEED: readonly Rarity[] = RARITIES.slice(RARITIES.indexOf('raro'));

export function rollRarity(
  rng: Rng = Math.random,
  weights: Record<Rarity, number> = RARITY_WEIGHTS,
): Rarity {
  const total = RARITIES.reduce((sum, r) => sum + weights[r], 0);
  if (!(total > 0)) throw new Error('Pesi di rarità non validi: il totale deve essere positivo');
  const roll = rng() * total;
  let accumulated = 0;
  for (const rarity of RARITIES) {
    accumulated += weights[rarity];
    if (roll < accumulated) return rarity;
  }
  return RARITIES[RARITIES.length - 1];
}

/** Carta casuale della rarità data; se non ce ne sono, scala verso le rarità inferiori. */
export function pickCard(rarity: Rarity, rng: Rng = Math.random, cards: readonly Card[] = CARDS): Card {
  for (let i = RARITIES.indexOf(rarity); i >= 0; i--) {
    const pool = cards.filter((c) => c.rarity === RARITIES[i]);
    if (pool.length > 0) return pool[Math.floor(rng() * pool.length)];
  }
  throw new Error('Nessuna carta disponibile per l\'estrazione');
}

export function pullOne(rng: Rng = Math.random): Card {
  return pickCard(rollRarity(rng), rng);
}

export function pullTen(rng: Rng = Math.random): Card[] {
  const result: Card[] = [];
  for (let i = 0; i < 9; i++) result.push(pullOne(rng));
  const guaranteed = TEN_PULL_GUARANTEED[Math.floor(rng() * TEN_PULL_GUARANTEED.length)];
  result.push(pickCard(guaranteed, rng));
  return result;
}
