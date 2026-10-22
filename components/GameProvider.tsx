'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Card } from '@/lib/data/cards';
import { createGameStore, type GameSnapshot, type GameStore } from '@/lib/game/store';
import { DEFAULT_SAVE, type ItemsData, type SaveData } from '@/lib/types';

export type GameState = GameSnapshot & { ready: boolean };

interface GameApi {
  /** Stato più recente, anche dentro timer e callback asincroni. */
  snapshot(): GameSnapshot;
  addCards(cards: readonly Card[]): number;
  toggleCard(card: Card): boolean;
  spend(amount: number): boolean;
  earn(amount: number): void;
  updateSave(fn: (s: SaveData) => SaveData): void;
  updateItems(fn: (i: ItemsData) => ItemsData): void;
  notify(message: string): void;
}

const EMPTY: GameSnapshot = {
  save: DEFAULT_SAVE,
  collection: {},
  currency: 0,
  items: {},
  saving: true,
};

const GameContext = createContext<(GameState & GameApi) | null>(null);

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame va usato dentro <GameProvider>');
  return ctx;
}

export default function GameProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<GameStore | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(EMPTY);
  const [toast, setToast] = useState<string | null>(null);

  // Il timer dipende dallo stato, così sopravvive al doppio montaggio di React in sviluppo.
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const created = createGameStore(window.localStorage, { notify: setToast });
    setStore(created);
    setSnapshot(created.getState());
    return created.subscribe(setSnapshot);
  }, []);

  const api = useMemo<GameApi>(
    () => ({
      snapshot: () => store?.getState() ?? EMPTY,
      addCards: (cards) => store?.addCards(cards) ?? 0,
      toggleCard: (card) => store?.toggleCard(card) ?? false,
      spend: (amount) => store?.spend(amount) ?? false,
      earn: (amount) => store?.earn(amount),
      updateSave: (fn) => store?.updateSave(fn),
      updateItems: (fn) => store?.updateItems(fn),
      notify: setToast,
    }),
    [store],
  );

  const value = useMemo(() => ({ ready: store !== null, ...snapshot, ...api }), [store, snapshot, api]);

  return (
    <GameContext.Provider value={value}>
      {children}
      {toast && <div className="hint-toast" role="status">{toast}</div>}
    </GameContext.Provider>
  );
}
