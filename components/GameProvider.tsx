'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Card } from '@/lib/data/cards';
import { makeEntry } from '@/lib/game/collection';
import { KEYS, readFlag, readInt, readJSON, writeFlag, writeInt, writeJSON } from '@/lib/storage';
import { DEFAULT_SAVE, type Collection, type ItemsData, type SaveData } from '@/lib/types';

export interface GameState {
  ready: boolean;
  save: SaveData;
  collection: Collection;
  currency: number;
  items: ItemsData;
}

interface GameApi {
  /** Stato più recente, anche dentro timer e callback asincroni. */
  snapshot(): GameState;
  addCards(cards: readonly Card[]): number;
  toggleCard(card: Card): boolean;
  spend(amount: number): boolean;
  earn(amount: number): void;
  updateSave(fn: (s: SaveData) => SaveData): void;
  updateItems(fn: (i: ItemsData) => ItemsData): void;
  notify(message: string): void;
}

const WELCOME_BONUS = 100;
const EMPTY: GameState = { ready: false, save: DEFAULT_SAVE, collection: {}, currency: 0, items: {} };

const GameContext = createContext<(GameState & GameApi) | null>(null);

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame va usato dentro <GameProvider>');
  return ctx;
}

function loadState(): { state: GameState; welcome: boolean } {
  const save = readJSON<Partial<SaveData> | null>(KEYS.save, null) ?? {};
  let currency = readInt(KEYS.currency, 0);
  const welcome = !readFlag(KEYS.welcome);
  if (welcome) {
    currency += WELCOME_BONUS;
    writeInt(KEYS.currency, currency);
    writeFlag(KEYS.welcome);
  }
  return {
    welcome,
    state: {
      ready: true,
      save: {
        level: save.level ?? DEFAULT_SAVE.level,
        xp: save.xp ?? DEFAULT_SAVE.xp,
        equipped: save.equipped ?? {},
      },
      collection: readJSON<Collection | null>(KEYS.collection, null) ?? {},
      items: readJSON<ItemsData | null>(KEYS.items, null) ?? {},
      currency,
    },
  };
}

export default function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(EMPTY);
  const [toast, setToast] = useState<string | null>(null);
  const stateRef = useRef<GameState>(EMPTY);
  const toastTimer = useRef<number | undefined>(undefined);

  const commit = useCallback((patch: Partial<GameState>) => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setState(next);
    if (patch.save) writeJSON(KEYS.save, patch.save);
    if (patch.collection) writeJSON(KEYS.collection, patch.collection);
    if (patch.currency !== undefined) writeInt(KEYS.currency, patch.currency);
    if (patch.items) writeJSON(KEYS.items, patch.items);
  }, []);

  const notify = useCallback((message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const api = useMemo<GameApi>(
    () => ({
      snapshot: () => stateRef.current,
      addCards(cards) {
        const collection = { ...stateRef.current.collection };
        let added = 0;
        for (const card of cards) {
          if (!collection[card.name]) {
            collection[card.name] = makeEntry(card);
            added++;
          }
        }
        if (added > 0) commit({ collection });
        return added;
      },
      toggleCard(card) {
        const collection = { ...stateRef.current.collection };
        const owned = Boolean(collection[card.name]);
        if (owned) delete collection[card.name];
        else collection[card.name] = makeEntry(card);
        commit({ collection });
        return !owned;
      },
      spend(amount) {
        if (stateRef.current.currency < amount) return false;
        commit({ currency: stateRef.current.currency - amount });
        return true;
      },
      earn(amount) {
        commit({ currency: stateRef.current.currency + amount });
      },
      updateSave(fn) {
        commit({ save: fn(stateRef.current.save) });
      },
      updateItems(fn) {
        commit({ items: fn(stateRef.current.items) });
      },
      notify,
    }),
    [commit, notify],
  );

  useEffect(() => {
    const { state: loaded, welcome } = loadState();
    stateRef.current = loaded;
    setState(loaded);
    if (welcome) notify(`🎁 Benvenuto! Hai ricevuto ${WELCOME_BONUS} Fragment per iniziare!`);
    return () => window.clearTimeout(toastTimer.current);
  }, [notify]);

  const value = useMemo(() => ({ ...state, ...api }), [state, api]);

  return (
    <GameContext.Provider value={value}>
      {children}
      {toast && <div className="hint-toast" role="status">{toast}</div>}
    </GameContext.Provider>
  );
}
