/**
 * Negozio dello stato di gioco: carica (con migrazione), applica le modifiche e scrive solo tramite `persist`.
 * Indipendente da React e dal browser: riceve lo storage, quindi è testabile con uno storage finto.
 */
import { advanceDailyTasks, dailyDay, dailyTaskView, type DailyTaskSnapshot } from './daily-tasks';
import type { Card } from '../data/cards';
import {
  FIGHTER_NAME_COOLDOWN_MS,
  FIGHTER_NAME_MIN_LEN,
  sanitizeFighterName,
  WELCOME_BONUS,
  type CardMetaV1,
  type GameSaveV1,
  type PityCountersV1,
} from '../save';
import { loadOrMigrate, type BackupResult, type ImportResult } from '../storage';
import type { ItemsData, SaveData } from '../types';
import type { CollectionData } from './collection';
import { COST_SINGLE, COST_TEN, type Rng } from './gacha';
import { applySummonCards, getPityCounters, pullWithPity, upgradeCardPrestige } from './pity-and-duplicates';
import { claimMilestone as applyClaimMilestone, milestoneViews, type MilestoneView } from './milestones';
import { awardCardMasteryXp, powerUpCardLevel, type CardMasteryUpdate, type LevelUpCurrency } from './card-mastery';
import { validateSquad } from './squad';
import * as state from './state';
import { changeEquipment, getEquipmentOwnership, EquipmentRuleError, type EquipmentActionResult, type EquipmentOwnership } from './equipment-ownership';
import type { EquipSlot } from '../data/equipment';

export interface GameSnapshot {
  save: SaveData;
  collection: CollectionData;
  cardMeta: Readonly<Record<string, CardMetaV1>>;
  resonanceDust: number;
  pity: PityCountersV1;
  milestones: readonly MilestoneView[];
  squad: readonly string[];
  fighterName: string | null;
  fighterNameChangedAt: number | null;
  currency: number;
  dailyTasks: DailyTaskSnapshot;
  items: ItemsData;
  equipmentOwnership: EquipmentOwnership;
  /** false se in questo momento i progressi non vengono scritti su disco. */
  saving: boolean;
  saveWarning?: string;
}

export type Listener = (snapshot: GameSnapshot) => void;

export type SummonResult =
  | { ok: true; cards: Card[]; dustEarned?: number; duplicateCount?: number }
  | { ok: false; reason: 'insufficient-funds' | 'save-unavailable' };

export type FighterNameResult =
  | { ok: true; name: string; changedAt: number }
  | { ok: false; reason: 'invalid' | 'cooldown' | 'save-unavailable'; remainingMs?: number };

export type CardLevelUpResult =
  | { ok: true; levelBefore: number; levelAfter: number; cost: number; currency: LevelUpCurrency }
  | { ok: false; reason: 'not-owned' | 'max-level' | 'insufficient-funds' | 'save-unavailable' };

export interface GameStore {
  getState(): GameSnapshot;
  subscribe(listener: Listener): () => void;
  exportBackup(): BackupResult;
  exportRecovery(): BackupResult;
  importBackup(raw: string): ImportResult;
  summon(count: 1 | 10, rng?: Rng): SummonResult;
  recordBattleWin(): boolean;
  claimDailyTask(id: string, day: string): boolean;
  claimMilestone(id: string): boolean;
  upgradePrestige(cardName: string): boolean;
  levelUpCard(cardName: string, currency?: LevelUpCurrency): CardLevelUpResult;
  setSquad(cardNames: readonly string[]): boolean;
  setFighterName(rawName: string): FighterNameResult;
  recordDailyChallenge(day: string, turns: number, score: number, rewardFragments: number, rewardDust: number): boolean;
  recordGhostWin(deckTitle: string, rewardFragments: number, rewardDust: number): boolean;
  awardCardXp(cardNames: readonly string[], xpGain: number): CardMasteryUpdate[];
  refreshDailyTasks(): void;
  addCards(cards: readonly Card[]): number;
  toggleCard(card: Card): boolean;
  spend(amount: number): boolean;
  earn(amount: number): void;
  equip(cardName: string, slot: EquipSlot, itemName: string): EquipmentActionResult;
  unequip(cardName: string, slot: EquipSlot): EquipmentActionResult;
  updateSave(fn: (s: SaveData) => SaveData): void;
  updateItems(fn: (i: ItemsData) => ItemsData): void;
}

export interface StoreOptions {
  clock?: () => number;
  /** Messaggi per il giocatore (benvenuto, import, problemi di salvataggio). */
  notify?: (message: string) => void;
}

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export function createGameStore(storage: KeyValueStore | null, options: StoreOptions = {}): GameStore {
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
    cardMeta: save.cardMeta ?? {},
    resonanceDust: save.resonanceDust ?? 0,
    pity: getPityCounters(save),
    milestones: milestoneViews(save),
    squad: save.squad ?? [],
    fighterName: save.fighterName ?? null,
    fighterNameChangedAt: save.fighterNameChangedAt ?? null,
    currency: save.currency.fragments,
    dailyTasks: dailyTaskView(save, clock()),
    items: state.itemsView(save),
    equipmentOwnership: getEquipmentOwnership(save),
    saving: writable && !persistFailed && !loaded.session.hasConflict(),
    ...(loaded.session.hasConflict()
      ? { saveWarning: 'Il salvataggio è cambiato in un’altra scheda. Ricarica la pagina prima di continuare.' }
      : loaded.session.status === 'unavailable'
        ? { saveWarning: 'Salvataggio locale non accessibile. Sessione temporanea: i progressi precedenti non sono caricati e quelli attuali non verranno salvati. Ricarica la pagina per riprovare.' }
        : {}),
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

  function commit(next: GameSaveV1, requirePersistence = false): boolean {
    if (loaded.session.hasConflict()) return false;
    let persisted = false;
    if (writable) {
      const ok = loaded.session.persist(next);
      if (!ok && !persistFailed) notify(loaded.session.hasConflict()
        ? '⚠️ Salvataggio modificato in un’altra scheda: ricarica la pagina.'
        : '⚠️ Impossibile salvare i progressi.');
      persistFailed = !ok;
      persisted = ok;
    }
    // Le evocazioni diventano visibili solo dopo aver salvato costo e ricompensa insieme.
    if (!loaded.session.hasConflict() && (!requirePersistence || persisted)) save = next;
    current = derive();
    for (const listener of listeners) listener(current);
    return persisted;
  }

  function notifyCompleted(before: DailyTaskSnapshot, now: number) {
    const completed = dailyTaskView(save, now).tasks.filter(task => task.completed && !before.tasks.find(old => old.id === task.id)?.completed);
    if (completed.length) notify(`✓ ${completed.length === 1 ? 'Missione completata' : 'Missioni completate'}: ${completed.map(task => task.nome).join(', ')}. Apri i Task giornalieri e premi Riscuoti.`);
  }

  function equipmentAction(cardName: string, slot: EquipSlot, itemName: string | null): EquipmentActionResult {
    if (!writable || loaded.session.hasConflict()) return { ok: false, reason: 'save-unavailable' };
    try {
      const next = changeEquipment(save, cardName, slot, itemName);
      if (next === save) return { ok: true, changed: false };
      return commit(next, true) ? { ok: true, changed: true } : { ok: false, reason: 'save-unavailable' };
    } catch (error) {
      if (error instanceof EquipmentRuleError) return { ok: false, reason: error.reason };
      throw error;
    }
  }

  return {
    getState: () => current.dailyTasks.day === dailyDay(clock()) ? current : derive(),
    refreshDailyTasks() {
      if (current.dailyTasks.day === dailyDay(clock())) return;
      current = derive();
      for (const listener of listeners) listener(current);
    },
    recordBattleWin() {
      if (!writable || loaded.session.hasConflict()) return false;
      const now = clock();
      const before = dailyTaskView(save, now);
      if (!commit(advanceDailyTasks(save, { type: 'battle-win' }, now), true)) return false;
      notifyCompleted(before, now);
      return true;
    },
    claimDailyTask(id, day) {
      if (!writable || loaded.session.hasConflict()) return false;
      const daily = dailyTaskView(save, clock());
      const task = daily.tasks.find(task => task.id === id);
      if (daily.day !== day || !task?.completed || task.claimed) return false;
      const next = state.earn(save, task.rewardFf);
      next.dailyTasks = { ...save.dailyTasks, [day]: { ...save.dailyTasks[day], [id]: true } };
      if (!commit(next, true)) return false;
      notify(`✓ Premio riscosso: +${task.rewardFf} Fragment.`);
      return true;
    },
    claimMilestone(id) {
      if (!writable || loaded.session.hasConflict()) return false;
      const res = applyClaimMilestone(save, id);
      if (!res.ok || !res.milestone) return false;
      if (!commit(res.save, true)) return false;
      notify(`✓ Traguardo riscosso: +${res.milestone.rewardFragments} Fragment, +${res.milestone.rewardDust} Polvere di Risonanza.`);
      return true;
    },
    upgradePrestige(cardName) {
      if (!writable || loaded.session.hasConflict()) return false;
      const res = upgradeCardPrestige(save, cardName);
      if (!res.ok) return false;
      if (!commit(res.save, true)) return false;
      notify(`✦ ${cardName} raggiunge Maestria ${res.prestige}!`);
      return true;
    },

    levelUpCard(cardName, currency = 'fragments') {
      if (!writable || loaded.session.hasConflict()) return { ok: false, reason: 'save-unavailable' };
      const res = powerUpCardLevel(save, cardName, currency);
      if (!res.ok) return { ok: false, reason: res.reason };
      if (!commit(res.save, true)) return { ok: false, reason: 'save-unavailable' };
      const label = res.currency === 'dust' ? 'Polvere' : 'Fragment';
      notify(`⬆️ ${cardName} sale al Lv. ${res.levelAfter}! (−${res.cost} ${label})`);
      return { ok: true, levelBefore: res.levelBefore, levelAfter: res.levelAfter, cost: res.cost, currency: res.currency };
    },
    setSquad(cardNames) {
      if (!writable || loaded.session.hasConflict()) return false;
      const check = validateSquad(cardNames, { collection: save.collection });
      if (!check.ok) return false;
      const next: GameSaveV1 = { ...save, squad: check.cards.map((c) => c.name) };
      return commit(next, true);
    },
    recordDailyChallenge(day, turns, score, rewardFragments, rewardDust) {
      if (!writable || loaded.session.hasConflict()) return false;
      const prev = save.dailyChallenge?.[day];
      const firstClear = !prev?.completed;
      const bestTurns = prev?.completed ? Math.min(prev.turns, turns) : turns;
      const bestScore = prev?.completed ? Math.max(prev.score, score) : score;
      let next: GameSaveV1 = {
        ...save,
        dailyChallenge: {
          ...(save.dailyChallenge ?? {}),
          [day]: { completed: true, turns: bestTurns, score: bestScore },
        },
      };
      if (firstClear) {
        next = {
          ...next,
          currency: { ...next.currency, fragments: next.currency.fragments + rewardFragments },
          resonanceDust: (next.resonanceDust ?? 0) + rewardDust,
        };
      }
      if (!commit(next, true)) return false;
      if (firstClear) {
        notify(`🏆 Sfida del Giorno completata! +${rewardFragments} Fragment, +${rewardDust} Polvere di Risonanza.`);
      }
      return true;
    },
    recordGhostWin(deckTitle, rewardFragments, rewardDust) {
      if (!writable || loaded.session.hasConflict()) return false;
      const now = clock();
      const before = dailyTaskView(save, now);
      const rewarded: GameSaveV1 = {
        ...save,
        currency: { ...save.currency, fragments: save.currency.fragments + rewardFragments },
        resonanceDust: (save.resonanceDust ?? 0) + rewardDust,
      };
      const next = advanceDailyTasks(rewarded, { type: 'battle-win' }, now);
      if (!commit(next, true)) return false;
      notifyCompleted(before, now);
      notify(`⚔️ Arena Fantasma · ${deckTitle} battuta! +${rewardFragments} Fragment, +${rewardDust} Polvere di Risonanza.`);
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    exportBackup() {
      const result = loaded.session.exportBackup();
      if (!result.ok && result.reason === 'conflict') {
        current = derive();
        for (const listener of listeners) listener(current);
      }
      return result;
    },
    exportRecovery: () => loaded.session.exportRecovery(),
    importBackup(raw) {
      if (!writable) return { ok: false, reason: 'unavailable' };
      if (persistFailed) return { ok: false, reason: 'unsaved-changes' };
      const result = loaded.session.importBackup(raw);
      if (result.ok) save = result.save;
      if (result.ok || loaded.session.hasConflict()) {
        current = derive();
        for (const listener of listeners) listener(current);
      }
      return result;
    },
    summon(count, rng) {
      if (count !== 1 && count !== 10) throw new RangeError('Numero di evocazioni non valido');
      if (!writable || loaded.session.hasConflict()) return { ok: false, reason: 'save-unavailable' };
      const paid = state.spend(save, count === 1 ? COST_SINGLE : COST_TEN);
      if (!paid) return { ok: false, reason: 'insufficient-funds' };
      const pulled = pullWithPity(count, getPityCounters(save), rng);
      const now = clock();
      const before = dailyTaskView(save, now);
      const updated = applySummonCards(paid, pulled.cards, now, pulled.pity);
      const next = advanceDailyTasks(updated.save, { type: 'summon', count }, now);
      if (!commit(next, true)) return { ok: false, reason: 'save-unavailable' };
      notifyCompleted(before, now);
      return {
        ok: true,
        cards: pulled.cards,
        ...(updated.dustEarned > 0 ? { dustEarned: updated.dustEarned, duplicateCount: updated.duplicateCount } : {}),
      };
    },
    addCards(cards) {
      if (loaded.session.hasConflict()) return 0;
      const result = state.addCards(save, cards, clock());
      if (result.added > 0) commit(result.save);
      return loaded.session.hasConflict() ? 0 : result.added;
    },
    toggleCard(card) {
      const owned = Object.hasOwn(save.collection, card.name);
      if (loaded.session.hasConflict()) return owned;
      const result = state.toggleCard(save, card, clock());
      commit(result.save);
      return loaded.session.hasConflict() ? owned : result.owned;
    },
    spend(amount) {
      if (loaded.session.hasConflict()) return false;
      const next = state.spend(save, amount);
      if (!next) return false;
      commit(next);
      return !loaded.session.hasConflict();
    },
    earn(amount) {
      if (loaded.session.hasConflict()) return;
      commit(state.earn(save, amount));
    },
    equip: (cardName, slot, itemName) => equipmentAction(cardName, slot, itemName),
    unequip: (cardName, slot) => equipmentAction(cardName, slot, null),
    awardCardXp(cardNames, xpGain) {
      if (!writable || loaded.session.hasConflict()) return [];
      const res = awardCardMasteryXp(save, cardNames, xpGain);
      if (res.save !== save && !commit(res.save, true)) return [];
      return res.updates;
    },
    setFighterName(rawName) {
      if (!writable || loaded.session.hasConflict()) return { ok: false, reason: 'save-unavailable' };
      const clean = sanitizeFighterName(rawName);
      if (clean.length < FIGHTER_NAME_MIN_LEN) return { ok: false, reason: 'invalid' };
      const now = clock();
      if (save.fighterName && save.fighterName === clean) {
        return { ok: true, name: clean, changedAt: save.fighterNameChangedAt ?? now };
      }
      if (save.fighterName && typeof save.fighterNameChangedAt === 'number') {
        const elapsed = now - save.fighterNameChangedAt;
        if (elapsed < FIGHTER_NAME_COOLDOWN_MS) {
          return {
            ok: false,
            reason: 'cooldown',
            remainingMs: FIGHTER_NAME_COOLDOWN_MS - elapsed,
          };
        }
      }
      const next: GameSaveV1 = { ...save, fighterName: clean, fighterNameChangedAt: now };
      if (!commit(next, true)) return { ok: false, reason: 'save-unavailable' };
      return { ok: true, name: clean, changedAt: now };
    },
    updateSave(fn) {
      if (loaded.session.hasConflict()) return;
      const before = state.saveView(save);
      try {
        const next = state.applySaveView(save, before, fn(before));
        commit(next, next.equipment !== save.equipment);
      } catch (error) {
        if (!(error instanceof EquipmentRuleError)) throw error;
        notify('Equipaggiamento non disponibile: verifica possesso, slot e copie libere.');
      }
    },
    updateItems(fn) {
      if (loaded.session.hasConflict()) return;
      commit(state.applyItemsView(save, fn(state.itemsView(save))));
    },
  };
}
