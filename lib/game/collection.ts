import { cardByName, type Card } from '../data/cards';
import { ROSTER_PASSIVES, type RosterFX } from '../data/roster-passives';
import { rarityRank, type Rarity } from '../rarity';
import type { CardMetaV1, CollectionEntryV1 } from '../save';
import { sumStats } from './stats';

export type CollectionData = Readonly<Record<string, CollectionEntryV1>>;

export interface OwnedCard {
  card: Card;
  entry: CollectionEntryV1;
}

export type PassiveArchetype = 'all' | RosterFX | 'signature';
export type CollectionSort = 'acquired' | 'rarity' | 'power' | 'attack' | 'copies' | 'prestige';

export const ARCHETYPE_LABELS: Readonly<Record<PassiveArchetype, string>> = {
  all: 'Tutti gli archetipi',
  signature: 'Kit unici (5)',
  surge: 'Esplosione / Danni',
  growth: 'Crescita ATK',
  siphon: 'Cura / Sostegno',
  ward: 'Difesa / Protezione',
  counter: 'Riflesso / Contrattacco',
};

const SIGNATURE_ARCHETYPES: Readonly<Record<string, readonly Exclude<PassiveArchetype, 'all'>[]>> = {
  'Michele Castaldo': ['signature', 'surge', 'ward'],
  'Michele e Bruno': ['signature', 'growth', 'siphon'],
  'Stepan e Cesarini': ['signature', 'surge', 'siphon'],
  'Antonio Marino': ['signature', 'surge'],
  'Ugo e Cesarini': ['signature', 'growth', 'siphon'],
};

/** Archetipi passivi della carta, usati per filtri e Codice Sinergie in Collezione. */
export function cardArchetypes(cardName: string): readonly Exclude<PassiveArchetype, 'all'>[] {
  if (Object.hasOwn(SIGNATURE_ARCHETYPES, cardName)) return SIGNATURE_ARCHETYPES[cardName];
  if (Object.hasOwn(ROSTER_PASSIVES, cardName)) {
    return [...new Set(ROSTER_PASSIVES[cardName].map((p) => p.fx))];
  }
  return [];
}

/** Possesso per chiave propria: nomi come "constructor" non risultano mai posseduti. */
export function isOwned(collection: CollectionData, name: string): boolean {
  return Object.hasOwn(collection, name);
}

/** Carte possedute che esistono ancora nel catalogo (nome esatto), nell'ordine del salvataggio. Le altre restano nel salvataggio ma non si mostrano. */
export function ownedCards(collection: CollectionData): OwnedCard[] {
  return Object.entries(collection).flatMap(([name, entry]) => {
    const card = cardByName(name);
    return card ? [{ card, entry }] : [];
  });
}

/** Filtra e ordina la collezione posseduta senza mutare l'array originale. */
export function filterAndSortCollection(
  items: readonly OwnedCard[],
  options: {
    rarity?: Rarity | 'all';
    archetype?: PassiveArchetype;
    sort?: CollectionSort;
    cardMeta?: Readonly<Record<string, CardMetaV1>>;
  } = {},
): OwnedCard[] {
  const rarity = options.rarity ?? 'all';
  const archetype = options.archetype ?? 'all';
  const sort = options.sort ?? 'acquired';
  const meta = options.cardMeta ?? {};

  const filtered = items.filter(({ card }) => {
    if (rarity !== 'all' && card.rarity !== rarity) return false;
    if (archetype !== 'all' && !cardArchetypes(card.name).includes(archetype)) return false;
    return true;
  });

  if (sort === 'acquired') return filtered;

  return [...filtered].sort((a, b) => {
    switch (sort) {
      case 'rarity':
        return rarityRank(b.card.rarity) - rarityRank(a.card.rarity) || sumStats(b.card.stats) - sumStats(a.card.stats);
      case 'power':
        return sumStats(b.card.stats) - sumStats(a.card.stats) || rarityRank(b.card.rarity) - rarityRank(a.card.rarity);
      case 'attack':
        return b.card.stats.attack - a.card.stats.attack || sumStats(b.card.stats) - sumStats(a.card.stats);
      case 'copies':
        return (meta[b.card.name]?.copies ?? 1) - (meta[a.card.name]?.copies ?? 1) || rarityRank(b.card.rarity) - rarityRank(a.card.rarity);
      case 'prestige':
        return (meta[b.card.name]?.prestige ?? 0) - (meta[a.card.name]?.prestige ?? 0) || rarityRank(b.card.rarity) - rarityRank(a.card.rarity);
    }
  });
}

/** Punti totali delle carte possedute, dalle definizioni del catalogo. */
export function collectionPoints(collection: CollectionData): number {
  return ownedCards(collection).reduce((sum, { card }) => sum + sumStats(card.stats), 0);
}
