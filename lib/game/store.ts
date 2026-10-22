/**
 * Negozio dello stato di gioco: carica (con migrazione), applica le modifiche e scrive solo tramite `persist`.
 * Indipendente da React e dal browser: riceve lo storage, quindi è testabile con uno storage finto.
 */
import type { Card } from '../data/cards';
import { WELCOME_BONUS, type GameSaveV1 } from '../save';
import { loadOrMigrate } from '../storage';
import type { ItemsData, SaveData } from '../types';
import type { CollectionData } from './collection';
import * as state from './state';

export interface GameSnapshot {
  save: SaveData;
  collection: CollectionData;
  currency: number;
  items: ItemsData;
  /** false se in questo momento i progressi non vengono scritti su disco. */
  saving: boolean;
}

export type Listener = (snapshot: GameSnapshot) => void;

export interface GameStore {
  getState(): GameSnapshot;
  subscribe(listener: Listener): () => void;
  addCards(cards: readonly Card[]): number;
  toggleCard(card: Card): boolean;
  spend(amount: number): boolean;
  earn(amount: number): void;
  updateSave(fn: (s: SaveData) => SaveData): void;
  updateItems(fn: (i: ItemsData) => ItemsData): void;
}

export interface StoreOptions {
  clock?: () => number;
  /** Messaggi per il giocatore (benvenuto, import, problemi di salvataggio). */
  notify?: (message: string) => void;
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export function createGameStore(storage: KeyValueStore, options: StoreOptions = {}): GameStore {
  const clock = options.clock ?? Date.now;
  const notify = options.notify ?? (() => undefined);
  const loaded = loadOrMigrate(storage, clock);
  const writable = loaded.session.writable;

  let save: GameSaveV1 = loaded.session.save;
  let persistFailed = writable && (loaded.origin === 'new-game' || loaded.origin === 'migrated') && !loaded.written;
  const listeners = new Set<Listener>();

  const derive = (): GameSnapshot => ({
    save: state.saveView(save),
    collection: save.collection,
    currency: save.currency.fragments,
    items: state.itemsView(save),
    saving: writable && !persistFailed,
  });
  let current = derive();

  switch (loaded.origin) {
    case 'new-game':
      if (loaded.written) notify(`🎁 Benvenuto! Hai ricevuto ${WELCOME_BONUS} Fragment per iniziare!`);
      break;
    case 'migrated':
      if (loaded.written) notify('✓ Dati della versione precedente importati.');
      break;
    case 'reset':
      notify('⚠️ Il salvataggio era illeggibile: ne è stata conservata una copia e si riparte da zero.');
      break;
    case 'read-only':
      notify('⚠️ Salvataggio non scrivibile: i progressi di questa sessione non verranno salvati.');
      break;
    case 'existing':
      break;
  }
  if (persistFailed) notify('⚠️ Impossibile salvare i progressi.');

  function commit(next: GameSaveV1): void {
    save = next;
    if (writable) {
      const ok = loaded.session.persist(save);
      if (!ok && !persistFailed) notify('⚠️ Impossibile salvare i progressi.');
      persistFailed = !ok;
    }
    current = derive();
    for (const listener of listeners) listener(current);
  }

  return {
    getState: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    addCards(cards) {
      const result = state.addCards(save, cards, clock());
      if (result.added > 0) commit(result.save);
      return result.added;
    },
    toggleCard(card) {
      const result = state.toggleCard(save, card, clock());
      commit(result.save);
      return result.owned;
    },
    spend(amount) {
      const next = state.spend(save, amount);
      if (!next) return false;
      commit(next);
      return true;
    },
    earn(amount) {
      commit(state.earn(save, amount));
    },
    updateSave(fn) {
      const before = state.saveView(save);
      commit(state.applySaveView(save, before, fn(before)));
    },
    updateItems(fn) {
      commit(state.applyItemsView(save, fn(state.itemsView(save))));
    },
  };
}
