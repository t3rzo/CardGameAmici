import { CARDS, type Card } from '../data/cards';
import { RARITIES, RARITY_WEIGHTS } from '../rarity';

/** Sola lettura: probabilità per x1/prime nove x10, incluso il ripiego di pickCard. */
export function bannerRates(cards: readonly Card[] = CARDS) {
  const rows = cards.map(card => ({ card, weight: 0 }));
  const total = RARITIES.reduce((sum, rarity) => sum + RARITY_WEIGHTS[rarity], 0);
  RARITIES.forEach((rarity, index) => {
    for (let fallback = index; fallback >= 0; fallback--) {
      const pool = rows.filter(row => row.card.rarity === RARITIES[fallback]);
      if (!pool.length) continue;
      for (const row of pool) row.weight += RARITY_WEIGHTS[rarity] / pool.length;
      break;
    }
  });
  return rows.map(({ card, weight }) => ({ card, percentage: weight / total * 100 }));
}
