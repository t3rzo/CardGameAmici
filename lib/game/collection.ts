import { findCard, type Card } from '../data/cards';
import type { CollectionEntry } from '../types';
import { sumStats, toLegacy, toRpg } from './stats';

/** Voce di collezione nel formato storico (chiavi legacy) finché lo schema v1 non è collegato (task 1.6). */
export function makeEntry(card: Card, now: number = Date.now()): CollectionEntry {
  return {
    rarity: card.rarity,
    collectedAt: now,
    stats: toLegacy(card.stats),
    stats_rpg: toRpg(card.stats),
    level: 1,
    xp: 0,
    equipped: {},
  };
}

/** Punti di una carta dalle sue definizioni, non da copie salvate (decisione C). 0 se la carta non esiste più. */
export function cardPoints(name: string): number {
  const card = findCard(name);
  return card ? sumStats(card.stats) : 0;
}
