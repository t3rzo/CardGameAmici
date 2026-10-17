import type { EquipmentItem, EquipSlot } from './data/equipment';
import type { LegacyStats, RpgStats } from './game/stats';
import type { Rarity } from './rarity';

/**
 * Oggetto così come compare nei salvataggi storici (veniva salvato intero, anche con le chiavi italiane dei bonus).
 * Solo questi tre campi sono garantiti: i bonus si leggono sempre dal catalogo, mai da qui.
 */
export type StoredEquipmentItem = Pick<EquipmentItem, 'nome' | 'slot' | 'rarity'>;

export type EquippedMap = Record<string, Partial<Record<EquipSlot, StoredEquipmentItem>>>;

/** Chiave `cardGameSave`. `level` è il livello del giocatore, non della carta. */
export interface SaveData {
  level: number;
  xp: number;
  equipped: EquippedMap;
}

export const DEFAULT_SAVE: SaveData = { level: 1, xp: 0, equipped: {} };

/** Chiave `cardGameCollection`. I campi opzionali mancano nelle entry scritte dal vecchio search.php. */
export interface CollectionEntry {
  rarity: Rarity;
  collectedAt: number;
  stats: Partial<LegacyStats>;
  stats_rpg?: RpgStats;
  level?: number;
  xp?: number;
  equipped?: Partial<Record<EquipSlot, StoredEquipmentItem>>;
}

export type Collection = Record<string, CollectionEntry>;

/** Chiave `equippedItems` (nome storico): pozioni e inventario dai drop. */
export interface ItemsData {
  potions?: number;
  inventory?: StoredEquipmentItem[];
}
