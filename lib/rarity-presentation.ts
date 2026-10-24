import { RARITIES, RARITY_COLORS, type Rarity } from './rarity';

/** Presentation only: Netrunner is an identity of a secret card, not a new rarity. */
export function rarityPresentation(card: { name: string; rarity: string }) {
  const rarity: Rarity = RARITIES.includes(card.rarity as Rarity) ? card.rarity as Rarity : 'comune';
  const netrunner = rarity === 'segreto' && card.name === 'Michele e Cesarini';
  return {
    rarity,
    effect: netrunner ? 'netrunner' : rarity,
    color: netrunner ? '#00f2ff' : RARITY_COLORS[rarity],
    label: netrunner ? 'Netrunner · segreto' : rarity.replace('-', ' '),
    headline: netrunner ? 'Il segnale è tuo.' : ({
      comune: 'Ogni legame ha un inizio.',
      'non-comune': 'Un incontro fuori dal comune.',
      raro: 'Una risonanza rara.',
      epico: 'Una storia epica.',
      leggendario: 'La leggenda prende forma.',
      esotico: 'Una presenza fuori dagli schemi.',
      mitico: 'Lo spettro si accende.',
      segreto: 'Un segreto si è rivelato.',
    })[rarity],
  };
}
