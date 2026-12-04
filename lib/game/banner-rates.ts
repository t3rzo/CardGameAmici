import { CARDS, type Card } from '../data/cards';
import { RARITIES, RARITY_WEIGHTS, type Rarity } from '../rarity';
import { TEN_PULL_GUARANTEED_WEIGHTS } from './gacha';

function ratesForWeights(cards: readonly Card[], weights: Readonly<Record<Rarity, number>>) {
  const rows = cards.map(card => ({ card, weight: 0 }));
  const total = RARITIES.reduce((sum, rarity) => sum + weights[rarity], 0);
  if (!(total > 0)) return rows.map(({ card }) => ({ card, percentage: 0 }));
  RARITIES.forEach((rarity, index) => {
    if (!(weights[rarity] > 0)) return;
    for (let fallback = index; fallback >= 0; fallback--) {
      const pool = rows.filter(row => row.card.rarity === RARITIES[fallback]);
      if (!pool.length) continue;
      for (const row of pool) row.weight += weights[rarity] / pool.length;
      break;
    }
  });
  return rows.map(({ card, weight }) => ({ card, percentage: weight / total * 100 }));
}

/** Sola lettura: probabilità per x1/prime nove x10, incluso il ripiego di pickCard. */
export function bannerRates(cards: readonly Card[] = CARDS) {
  return ratesForWeights(cards, RARITY_WEIGHTS);
}

/** Sola lettura: probabilità esatte per la decima carta garantita (Raro+) del x10. */
export function bannerTenPullRates(cards: readonly Card[] = CARDS) {
  return ratesForWeights(cards, TEN_PULL_GUARANTEED_WEIGHTS);
}

/** Probabilità aggregate per categoria di rarità, sia per x1/prime nove che per la 10ª carta del x10. */
export function raritySummaryRates() {
  const singleTotal = RARITIES.reduce((sum, rarity) => sum + RARITY_WEIGHTS[rarity], 0);
  const tenTotal = RARITIES.reduce((sum, rarity) => sum + TEN_PULL_GUARANTEED_WEIGHTS[rarity], 0);
  return RARITIES.map((name) => ({
    name,
    percentage: (RARITY_WEIGHTS[name] / singleTotal) * 100,
    tenPullPercentage: (TEN_PULL_GUARANTEED_WEIGHTS[name] / tenTotal) * 100,
  }));
}
