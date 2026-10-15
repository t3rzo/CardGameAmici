import type { Card } from '../data/cards';
import type { CollectionEntry } from '../types';
import { legacyToRpg, sumStats } from './stats';

export function makeEntry(card: Card, now: number = Date.now()): CollectionEntry {
  return {
    rarity: card.rarity,
    collectedAt: now,
    stats: card.stats,
    stats_rpg: legacyToRpg(card.stats),
    level: 1,
    xp: 0,
    equipped: {},
  };
}

export function entryPoints(entry: CollectionEntry): number {
  return sumStats(entry.stats ?? entry.stats_rpg ?? {});
}
