/** Gestione duplicati (copies + Polvere di Risonanza + Prestigio cosmetico) e contatori Pity trasparenti. */
import type { Card } from '../data/cards';
import { RARITIES, RARITY_WEIGHTS, rarityRank, type Rarity } from '../rarity';
import type { CardMetaV1, GameSaveV1, PityCountersV1 } from '../save';
import { pickCard, pullOne, rollRarity, TEN_PULL_GUARANTEED_WEIGHTS, type Rng } from './gacha';

export const EPIC_PITY_THRESHOLD = 20;
export const MYTHIC_PITY_THRESHOLD = 60;
export const MAX_PRESTIGE_RANK = 5;

export const DUPLICATE_DUST_BY_RARITY: Readonly<Record<Rarity, number>> = {
  comune: 5,
  'non-comune': 10,
  raro: 20,
  epico: 40,
  esotico: 60,
  leggendario: 85,
  mitico: 150,
  segreto: 250,
};

export const PRESTIGE_DUST_COSTS: readonly number[] = [30, 60, 100, 160, 250];

const EPIC_OR_HIGHER_WEIGHTS: Readonly<Record<Rarity, number>> = Object.fromEntries(
  RARITIES.map((rarity) => [rarity, rarityRank(rarity) >= rarityRank('epico') ? RARITY_WEIGHTS[rarity] : 0]),
) as Record<Rarity, number>;

const MYTHIC_OR_HIGHER_WEIGHTS: Readonly<Record<Rarity, number>> = Object.fromEntries(
  RARITIES.map((rarity) => [rarity, rarityRank(rarity) >= rarityRank('mitico') ? RARITY_WEIGHTS[rarity] : 0]),
) as Record<Rarity, number>;

export function getPityCounters(save: GameSaveV1): PityCountersV1 {
  return {
    epicOrHigher: save.pity?.epicOrHigher ?? 0,
    mythicOrHigher: save.pity?.mythicOrHigher ?? 0,
  };
}

function pullSingleWithPity(pity: PityCountersV1, rng: Rng, guaranteeRarePlus: boolean): { card: Card; pity: PityCountersV1 } {
  const nextEpic = pity.epicOrHigher + 1;
  const nextMythic = pity.mythicOrHigher + 1;

  let rarity: Rarity;
  if (nextMythic >= MYTHIC_PITY_THRESHOLD) {
    rarity = rollRarity(rng, MYTHIC_OR_HIGHER_WEIGHTS);
  } else if (nextEpic >= EPIC_PITY_THRESHOLD) {
    rarity = rollRarity(rng, EPIC_OR_HIGHER_WEIGHTS);
  } else if (guaranteeRarePlus) {
    rarity = rollRarity(rng, TEN_PULL_GUARANTEED_WEIGHTS);
  } else {
    const card = pullOne(rng);
    const rank = rarityRank(card.rarity);
    return {
      card,
      pity: {
        epicOrHigher: rank >= rarityRank('epico') ? 0 : nextEpic,
        mythicOrHigher: rank >= rarityRank('mitico') ? 0 : nextMythic,
      },
    };
  }

  const card = pickCard(rarity, rng);
  const rank = rarityRank(card.rarity);
  return {
    card,
    pity: {
      epicOrHigher: rank >= rarityRank('epico') ? 0 : nextEpic,
      mythicOrHigher: rank >= rarityRank('mitico') ? 0 : nextMythic,
    },
  };
}

export function pullWithPity(
  count: 1 | 10,
  initialPity: PityCountersV1,
  rng: Rng = Math.random,
): { cards: Card[]; pity: PityCountersV1 } {
  let pity = { ...initialPity };
  const cards: Card[] = [];
  for (let i = 0; i < count; i++) {
    const guaranteeRarePlus = count === 10 && i === 9;
    const step = pullSingleWithPity(pity, rng, guaranteeRarePlus);
    cards.push(step.card);
    pity = step.pity;
  }
  return { cards, pity };
}

export interface SummonCollectionUpdate {
  save: GameSaveV1;
  addedCount: number;
  duplicateCount: number;
  dustEarned: number;
}

export function getCardMeta(save: GameSaveV1, cardName: string): CardMetaV1 {
  const existing = save.cardMeta?.[cardName];
  if (existing) return existing;
  return { copies: Object.hasOwn(save.collection, cardName) ? 1 : 0, prestige: 0 };
}

/** Applica le carte evocate: collection resta canonica ({collectedAt, level, xp}); cardMeta traccia copie, prestigio e instanceId; i duplicati conferiscono Polvere di Risonanza. */
export function applySummonCards(
  save: GameSaveV1,
  cards: readonly Card[],
  now: number,
  nextPity?: PityCountersV1,
): SummonCollectionUpdate {
  const collection = { ...save.collection };
  const cardMeta: Record<string, CardMetaV1> = { ...(save.cardMeta ?? {}) };
  let addedCount = 0;
  let duplicateCount = 0;
  let dustEarned = 0;

  cards.forEach((card, idx) => {
    const existing = collection[card.name];
    if (existing) {
      duplicateCount += 1;
      dustEarned += DUPLICATE_DUST_BY_RARITY[card.rarity];
      const prevMeta = cardMeta[card.name] ?? { copies: 1, prestige: 0 };
      cardMeta[card.name] = {
        ...prevMeta,
        copies: prevMeta.copies + 1,
      };
    } else {
      addedCount += 1;
      collection[card.name] = {
        collectedAt: now,
        level: 1,
        xp: 0,
      };
      cardMeta[card.name] = {
        copies: 1,
        prestige: 0,
        instanceId: `cga_${now.toString(36)}_${idx}_${card.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      };
    }
  });

  const nextSave: GameSaveV1 = {
    ...save,
    collection,
    cardMeta,
    ...(dustEarned > 0 || save.resonanceDust !== undefined
      ? { resonanceDust: (save.resonanceDust ?? 0) + dustEarned }
      : {}),
    ...(nextPity ? { pity: nextPity } : {}),
  };

  return { save: nextSave, addedCount, duplicateCount, dustEarned };
}

/** Sblocca un grado cosmetico di Maestria/Prestigio usando Polvere di Risonanza (nessun vantaggio statistico). */
export function upgradeCardPrestige(save: GameSaveV1, cardName: string): {
  ok: boolean;
  save: GameSaveV1;
  prestige: number;
  reason?: 'not-owned' | 'max-prestige' | 'insufficient-dust';
} {
  const entry = save.collection[cardName];
  if (!entry) return { ok: false, save, prestige: 0, reason: 'not-owned' };
  const prevMeta = save.cardMeta?.[cardName] ?? { copies: 1, prestige: 0 };
  const current = prevMeta.prestige ?? 0;
  if (current >= MAX_PRESTIGE_RANK) return { ok: false, save, prestige: current, reason: 'max-prestige' };
  const cost = PRESTIGE_DUST_COSTS[current] ?? 250;
  const dust = save.resonanceDust ?? 0;
  if (dust < cost) return { ok: false, save, prestige: current, reason: 'insufficient-dust' };

  const nextPrestige = current + 1;
  return {
    ok: true,
    prestige: nextPrestige,
    save: {
      ...save,
      resonanceDust: dust - cost,
      cardMeta: {
        ...(save.cardMeta ?? {}),
        [cardName]: { ...prevMeta, prestige: nextPrestige },
      },
    },
  };
}
