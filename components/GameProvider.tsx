'use client';

import { Fragment, createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Card } from '@/lib/data/cards';
import { createGameStore, type GameSnapshot, type GameStore } from '@/lib/game/store';
import { dailyTaskView } from '@/lib/game/daily-tasks';
import { DEFAULT_SAVE, type ItemsData, type SaveData } from '@/lib/types';
import { holdGameTabLock } from '@/lib/tab-lock';
import { getBrowserStorage } from '@/lib/storage';
import GameLoading from './redesign/GameLoading';

export type GameState = GameSnapshot & { ready: boolean };

interface GameApi {
  /** Stato più recente, anche dentro timer e callback asincroni. */
  snapshot(): GameSnapshot;
  summon: GameStore['summon'];
  recordBattleWin: GameStore['recordBattleWin'];
  claimDailyTask: GameStore['claimDailyTask'];
  claimMilestone: GameStore['claimMilestone'];
  upgradePrestige: GameStore['upgradePrestige'];
  levelUpCard: GameStore['levelUpCard'];
  setSquad: GameStore['setSquad'];
  setFighterName: GameStore['setFighterName'];
  recordDailyChallenge: GameStore['recordDailyChallenge'];
  recordGhostWin: GameStore['recordGhostWin'];
  awardCardXp: GameStore['awardCardXp'];
  equip: GameStore['equip'];
  unequip: GameStore['unequip'];
  exportBackup: GameStore['exportBackup'];
  exportRecovery: GameStore['exportRecovery'];
  importBackup: GameStore['importBackup'];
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
  cardMeta: {},
  resonanceDust: 0,
  pity: { epicOrHigher: 0, mythicOrHigher: 0 },
  milestones: [],
  squad: [],
  fighterName: null,
  fighterNameChangedAt: null,
  currency: 0,
  dailyTasks: dailyTaskView({ dailyTasks: {} }, 0),
  items: {},
  equipmentOwnership: { stock: [], assignments: [] },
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
  const [accessUnavailable, setAccessUnavailable] = useState(false);
  const [saveGeneration, setSaveGeneration] = useState(0);

  // Il timer dipende dallo stato, così sopravvive al doppio montaggio di React in sviluppo.
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return holdGameTabLock(navigator.locks, () => {
      const created = createGameStore(getBrowserStorage(window), { notify: setToast });
      setStore(created);
      setSnapshot(created.getState());
      return created.subscribe(setSnapshot);
    }, () => setAccessUnavailable(true));
  }, []);

  useEffect(() => {
    if (!store) return;
    const refresh = () => store.refreshDailyTasks();
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [store]);

  const api = useMemo<GameApi>(
    () => ({
      snapshot: () => store?.getState() ?? EMPTY,
      summon: (count, rng) => store?.summon(count, rng) ?? { ok: false, reason: 'save-unavailable' },
      recordBattleWin: () => store?.recordBattleWin() ?? false,
      claimDailyTask: (id, day) => {
        const claimed = store?.claimDailyTask(id, day) ?? false;
        store?.refreshDailyTasks();
        return claimed;
      },
      claimMilestone: (id) => store?.claimMilestone(id) ?? false,
      upgradePrestige: (cardName) => store?.upgradePrestige(cardName) ?? false,
      levelUpCard: (cardName, currency) => store?.levelUpCard(cardName, currency) ?? { ok: false, reason: 'save-unavailable' },
      setSquad: (names) => store?.setSquad(names) ?? false,
      setFighterName: (rawName) => store?.setFighterName(rawName) ?? { ok: false, reason: 'save-unavailable' },
      recordDailyChallenge: (day, turns, score, ff, dust) => store?.recordDailyChallenge(day, turns, score, ff, dust) ?? false,
      recordGhostWin: (title, ff, dust) => store?.recordGhostWin(title, ff, dust) ?? false,
      awardCardXp: (names, xpGain) => store?.awardCardXp(names, xpGain) ?? [],
      exportBackup: () => store?.exportBackup() ?? { ok: false, reason: 'unavailable' },
      exportRecovery: () => store?.exportRecovery() ?? { ok: false, reason: 'unavailable' },
      importBackup: (raw) => {
        const result = store?.importBackup(raw) ?? { ok: false as const, reason: 'unavailable' as const };
        if (result.ok) {
          // Annulla gli stati e i timer delle schermate legati al salvataggio sostituito.
          setSaveGeneration((value) => value + 1);
          setToast('Salvataggio importato. La copia precedente è disponibile in “Scarica copia precedente”.');
        }
        return result;
      },
      equip: (card, slot, name) => store?.equip(card, slot, name) ?? { ok: false, reason: 'save-unavailable' },
      unequip: (card, slot) => store?.unequip(card, slot) ?? { ok: false, reason: 'save-unavailable' },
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
      {store ? <Fragment key={saveGeneration}>{children}</Fragment> : (
        <GameLoading unavailable={accessUnavailable} waitingForSave />
      )}
      {toast && <div className="hint-toast" role="status">{toast}</div>}
    </GameContext.Provider>
  );
}
