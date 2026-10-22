import type { EquipmentItem, EquipSlot } from './data/equipment';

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

/** Chiave `equippedItems` (nome storico): pozioni e inventario dai drop. */
export interface ItemsData {
  potions?: number;
  inventory?: StoredEquipmentItem[];
}
