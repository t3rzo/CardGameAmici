import { cardByName, type Card } from '../data/cards';
import type { CollectionEntryV1 } from '../save';
import { sumStats } from './stats';

export type CollectionData = Readonly<Record<string, CollectionEntryV1>>;

export interface OwnedCard {
  card: Card;
  entry: CollectionEntryV1;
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

/** Punti totali delle carte possedute, dalle definizioni del catalogo. */
export function collectionPoints(collection: CollectionData): number {
  return ownedCards(collection).reduce((sum, { card }) => sum + sumStats(card.stats), 0);
}
