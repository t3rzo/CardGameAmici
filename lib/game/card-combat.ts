/**
 * Motore puro, deterministico e originale di Card-Combo & Rottura Equilibrio per CardGameAmici (Milestone 2).
 *
 * Architettura condivisa tra PvE (Battle.tsx / engine.ts) e Multiplayer PvP (service.ts / MultiplayerArena.tsx):
 * - PRNG con seed (Mulberry32) + mescolamento Fisher-Yates imparziale (stesso seed + input = stesso stato)
 * - Invariante di zona rigorosa: ogni istanza carta ha un ID univoco e vive in UNA SOLA zona
 *   (drawPile | hand | limbo | discardPile | exhaustPile | deck di panchina)
 * - Mano a 6 Carte (HAND_CAP = 6) costruita dal kit 4-carte + 1 Ultima dorata del combattente attivo
 * - Fusione Diretta Carta-su-Carta (★1 Bronzo -> ★2 Argento -> ★3 Oro): SOLO tra carte identiche dello stesso rango,
 *   nel momento esatto in cui il giocatore mette una carta sopra l'altra (immediata sul posto, costa 1 azione, +1 Sfera Ultima)
 * - Budget Azioni: 3 slot azione completi ogni turno (`ACTION_BUDGET_PER_TURN = 3`) — per fondere + attaccare o fare fino a 3 azioni con lo stesso personaggio
 * - CATENA AMICI (Combo Chain Resonance):
 *   * CATENA x2 (2 carte distinte per slot/categoria): +15% potenza (danno/scudo/cura) e +20% Rottura Equilibrio
 *   * CATENA x3 (3 carte varie O punizione su bersaglio ROTTO!): +30% potenza, +30% Rottura e +1 Sfera Ultima bonus
 * - Sfere Ultima (0..5): +1 per carta ★1/★2, +2 per ★3, +1 per Sposta-Fondi, +1 per Rottura Equilibrio;
 *   a 5 Sfere appare la carta dorata ULTIMA (max 1 per combattente attivo; giocarla consuma 5 Sfere)
 * - Barra Equilibrio / ROTTO! (Posture Break): scende con gli attacchi (× Rango, × Essenza +35%, × Catena);
 *   a 0 -> ROTTO!: annulla carica/turno nemico, +50% danni subiti durante la finestra, +1 Sfera all'attaccante
 * - ATTACCO LEGATO! (Tag-Assist dalla panchina): barra 0..3 caricata dalle azioni; a 3 scatena un assalto
 *   gratuito di un Amico vivo in panchina con bonus Essenza & Legami d'Amicizia (+25% dmg, +1 Sfera, +18 Rottura)
 * - IA tattica deterministica `chooseAutoTurnActions` per Auto-Battle, nemici PvE e timeout PvP.
 */

import {
  getCharacterSkillKit,
  getSkillCardBySlot,
  type GodotMoveSlot,
  type SkillAnimationArchetype,
  type SkillCardCategory,
  type SkillCardDefinition,
  type SkillCardSlot,
  type SkillRank,
  type SkillRankSpec,
  type SkillVfxKind,
} from '../data/character-skills';
import {
  getCardElement,
  getElementAdvantage,
  getEnemyElement,
  type AdvantageTier,
  type ElementId,
} from '../data/elements';
import {
  absorbWithShield,
  cloneActiveStatus,
  compactStatusIcons,
  createActiveStatus,
  effectiveActiveStats,
  resolveTurnStartStatus,
  type ActiveStatusState,
  type CompactStatusIcon,
} from './active-combat';
import { calcDamage, type PlayerBattleStats } from './battle';
import type { CombatEngineState, Side } from './engine';
import type { Rng } from './gacha';
import { crc32 } from './stats';
import {
  computeSquadSynergy,
  getTagAssistBonus,
  type SquadSynergySummary,
  type TagAssistBonus,
} from './team-bonds';

// ============================================================================
// Costanti di bilancio e invarianti
// ============================================================================

export const HAND_CAP = 6;
export const ACTION_BUDGET_PER_TURN = 3;
export const MAX_ULT_ORBS = 5;
export const ASSIST_GAUGE_MAX = 3;
export const DEFAULT_MAX_POSTURE = 100;
export const BOSS_MAX_POSTURE = 140;
export const POSTURE_BREAK_DAMAGE_MULT = 1.5;

export const CATENA_X2_POWER_MULT = 1.15;
export const CATENA_X2_POSTURE_MULT = 1.2;
export const CATENA_X3_POWER_MULT = 1.3;
export const CATENA_X3_POSTURE_MULT = 1.3;

export const TAUNT_DAMAGE_REDUCTION = 0.25;
export const ASSIST_BASE_DAMAGE_MULT = 1.05;
export const ASSIST_BASE_POSTURE_BREAK = 24;

export const MAX_CASCADE_STEPS = 24;
export const MAX_TRIGGER_DEPTH = 100;

const DECK_COPIES_PER_SLOT = 3;
const NON_ULT_SLOTS: readonly Exclude<SkillCardSlot, 'ultimate'>[] = [
  'attack_a',
  'attack_b',
  'tactical_a',
  'tactical_b',
] as const;

// ============================================================================
// Tipi principali
// ============================================================================

export type CardCombatMode = 'pve' | 'pvp';
export type CatenaTier = 'none' | 'catena_x2' | 'catena_x3';

export interface CardInstance {
  /** ID univoco globale dell'istanza carta (mai duplicato tra le zone). */
  id: string;
  ownerName: string;
  slot: SkillCardSlot;
  cardKey: string;
  rank: SkillRank;
  isUltimate: boolean;
  mergedFromIds?: readonly string[];
}

export interface FighterDeckZones {
  ownerName: string;
  drawPile: CardInstance[];
  hand: CardInstance[];
  limbo: CardInstance[];
  discardPile: CardInstance[];
  exhaustPile: CardInstance[];
}

export interface CardFighterInit {
  name: string;
  level?: number;
  stats: PlayerBattleStats;
  element?: ElementId;
  maxPosture?: number;
  isBoss?: boolean;
  hp?: number;
}

export interface CardFighterState {
  name: string;
  level: number;
  element: ElementId;
  baseStats: PlayerBattleStats;
  hp: number;
  maxHp: number;
  critChance: number;
  posture: number;
  maxPosture: number;
  staggeredTurns: number;
  ultOrbs: number;
  status: ActiveStatusState;
  attacksMade: number;
  hitsTaken: number;
}

export interface TurnChainTracker {
  playedSlots: SkillCardSlot[];
  playedCategories: SkillCardCategory[];
  cardsPlayedCount: number;
  staggerPunished: boolean;
}

export interface CardSideState {
  side: Side;
  active: CardFighterState;
  bench: CardFighterState[];
  squadNames: string[];
  synergy: SquadSynergySummary;
  drawPile: CardInstance[];
  hand: CardInstance[];
  limbo: CardInstance[];
  discardPile: CardInstance[];
  exhaustPile: CardInstance[];
  /** Mazzi salvati dei compagni in panchina per preservare ID e stato al cambio. */
  savedDecks: Record<string, FighterDeckZones>;
  assistGauge: number;
  tagIns: number;
}

export type QueuedCardAction =
  | { type: 'play_card'; cardId: string }
  | { type: 'merge_cards'; sourceCardId: string; targetCardId: string }
  | { type: 'slide_card'; fromIndex: number; toIndex: number };

export interface CompletedTurnAction {
  type: 'merge_cards';
  cardId: string;
  cardName: string;
  shortLabel: string;
  slot: SkillCardSlot;
  element: ElementId;
  fromRank: SkillRank;
  toRank: SkillRank;
  orbGain: number;
}

export interface CardCombatState {
  mode: CardCombatMode;
  zoneId: string;
  seed: number;
  rngState: number;
  nextCardSeq: number;
  eventSeq: number;
  turn: number;
  activeSide: Side;
  actionBudget: number;
  actionsRemaining: number;
  completedTurnActions: CompletedTurnAction[];
  queue: QueuedCardAction[];
  turnChain: TurnChainTracker;
  enemyTelegraph: boolean;
  over: boolean;
  winner: Side | 'draw' | null;
  triggerDepthWarnings: number;
  player: CardSideState;
  enemy: CardSideState;
}

export type CardCombatEventType =
  | 'battle_start'
  | 'turn_start'
  | 'card_draw'
  | 'card_merge'
  | 'slide_card'
  | 'card_play'
  | 'catena_trigger'
  | 'ult_card_spawn'
  | 'posture_break'
  | 'stagger_skip'
  | 'stun_skip'
  | 'counter_attack'
  | 'tag_assist'
  | 'status_tick'
  | 'card_rank_up'
  | 'switch_fighter'
  | 'ko'
  | 'outcome'
  | 'trigger_cap';

export interface CardCombatEvent {
  seq: number;
  turn: number;
  type: CardCombatEventType;
  actor?: Side;
  target?: Side;
  label: string;
  callout?: string;
  // Campi ricchi per UI, Godot VFX e SFX
  cardId?: string;
  absorbedCardId?: string;
  cardName?: string;
  slot?: SkillCardSlot;
  category?: SkillCardCategory;
  rank?: SkillRank;
  fromRank?: SkillRank;
  toRank?: SkillRank;
  handIndex?: number;
  cascadeStep?: number;
  animationArchetype?: SkillAnimationArchetype;
  godotMoveSlot?: GodotMoveSlot;
  vfx?: SkillVfxKind;
  accentColor?: string;
  element?: ElementId;
  elementTier?: AdvantageTier;
  damage?: number;
  hitDamages?: number[];
  hits?: number;
  isCrit?: boolean;
  absorbedByShield?: number;
  postureDamage?: number;
  postureBroken?: boolean;
  healAmount?: number;
  shieldGained?: number;
  cleanse?: boolean;
  ultOrbDelta?: number;
  ultOrbsAfter?: number;
  catenaTier?: CatenaTier;
  comboChainStep?: number;
  tagAssist?: boolean;
  allyName?: string;
  bonded?: boolean;
  bondName?: string | null;
  ultimateOverdrive?: boolean;
  winner?: Side | 'draw';
}

export interface ComboQueueStepPreview {
  stepIndex: number;
  action: QueuedCardAction;
  valid: boolean;
  card?: CardInstance;
  definition?: SkillCardDefinition;
  effectiveRank?: SkillRank;
  catenaTier: CatenaTier;
  catenaLabel: string | null;
  powerMult: number;
  postureMult: number;
  projectedDamage: number;
  projectedPostureBreak: number;
  projectedShield: number;
  projectedHeal: number;
  projectedOrbGain: number;
  willBreakPosture: boolean;
  elementTier: AdvantageTier;
  willMergeCount: number;
  connectorActive: boolean;
}

export interface ComboQueuePreview {
  valid: boolean;
  steps: ComboQueueStepPreview[];
  highestCatenaTier: CatenaTier;
  catenaLabel: string | null;
  totalProjectedDamage: number;
  totalProjectedPostureBreak: number;
  totalProjectedOrbGain: number;
  projectedEndOrbs: number;
  willTriggerPostureBreak: boolean;
  willUnlockUltimate: boolean;
  projectedHand: CardInstance[];
}

export interface AutoTurnPlan {
  triggerTagAssist: boolean;
  tagAssistBenchIndex: number | null;
  actions: QueuedCardAction[];
  rationale: string;
}

export interface EnrichedHandCard {
  instance: CardInstance;
  definition: SkillCardDefinition;
  rankSpec: SkillRankSpec;
  element: ElementId;
  handIndex: number;
  queuedIndex: number | null;
  canMergeLeft: boolean;
  canMergeRight: boolean;
  mergePartnerIds: string[];
}

export interface PublicCardCombatView {
  viewerSide: Side;
  turn: number;
  activeSide: Side;
  isMyTurn: boolean;
  actionBudget: number;
  actionsRemaining: number;
  completedTurnActions: CompletedTurnAction[];
  over: boolean;
  winner: Side | 'draw' | null;
  hand: EnrichedHandCard[];
  queue: QueuedCardAction[];
  comboPreview: ComboQueuePreview;
  mySide: {
    activeName: string;
    element: ElementId;
    hp: number;
    maxHp: number;
    posture: number;
    maxPosture: number;
    staggeredTurns: number;
    ultOrbs: number;
    maxUltOrbs: number;
    assistGauge: number;
    assistGaugeMax: number;
    canTagAssist: boolean;
    tagAssistPreview: TagAssistBonus | null;
    stanceActive: boolean;
    statusIcons: CompactStatusIcon[];
    synergy: SquadSynergySummary;
    bench: Array<{
      benchIndex: number;
      name: string;
      element: ElementId;
      hp: number;
      maxHp: number;
      posture: number;
      maxPosture: number;
      ultOrbs: number;
      tagAssist: TagAssistBonus;
    }>;
  };
  opponentSide: {
    activeName: string;
    element: ElementId;
    hp: number;
    maxHp: number;
    posture: number;
    maxPosture: number;
    staggeredTurns: number;
    ultOrbs: number;
    maxUltOrbs: number;
    assistGauge: number;
    assistGaugeMax: number;
    handCount: number;
    stanceActive: boolean;
    statusIcons: CompactStatusIcon[];
    synergy: SquadSynergySummary;
    bench: Array<{
      benchIndex: number;
      name: string;
      element: ElementId;
      hp: number;
      maxHp: number;
    }>;
  };
}

export interface CreateCardCombatOptions {
  seed: number | string;
  playerSquad: readonly CardFighterInit[];
  enemySquad: readonly CardFighterInit[];
  zoneId?: string;
  firstSide?: Side;
  mode?: CardCombatMode;
  isBoss?: boolean;
}

export interface CardInvariantCheck {
  ok: boolean;
  errors: string[];
  totalCardIds: number;
  playerHandCount: number;
  enemyHandCount: number;
}

// ============================================================================
// PRNG deterministico (Mulberry32) & Fisher-Yates imparziale
// ============================================================================

export function normalizeCardSeed(seed: number | string): number {
  const n = typeof seed === 'string' ? crc32(seed) : seed >>> 0;
  return n === 0 ? 0x9e3779b9 : n;
}

export function stepCardRng(rngState: number): { value: number; nextState: number } {
  const nextState = (rngState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(nextState ^ (nextState >>> 15), 1 | nextState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function createCardRng(seed: number | string): Rng {
  let state = normalizeCardSeed(seed);
  return () => {
    const res = stepCardRng(state);
    state = res.nextState;
    return res.value;
  };
}

function nextStateRng(state: CardCombatState): number {
  const res = stepCardRng(state.rngState);
  state.rngState = res.nextState;
  return res.value;
}

/** Mescolamento Fisher-Yates imparziale con intervallo inclusivo [0..i]. */
export function fisherYatesShuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function hashCardCombatState(state: CardCombatState): string {
  const payload = JSON.stringify(state);
  return crc32(payload).toString(16).padStart(8, '0');
}

// ============================================================================
// Helper interni di clonazione, budget, catena e mazzo
// ============================================================================

function cloneState(state: CardCombatState): CardCombatState {
  return structuredClone(state);
}

function getSide(state: CardCombatState, side: Side): CardSideState {
  return side === 'player' ? state.player : state.enemy;
}

function otherSide(side: Side): Side {
  return side === 'player' ? 'enemy' : 'player';
}

function pushEv(
  state: CardCombatState,
  events: CardCombatEvent[],
  ev: Omit<CardCombatEvent, 'seq' | 'turn'>,
): void {
  events.push({ ...ev, seq: ++state.eventSeq, turn: state.turn });
}

export function countLivingFighters(sideState: CardSideState): number {
  let living = sideState.active.hp > 0 ? 1 : 0;
  for (const b of sideState.bench) {
    if (b.hp > 0) living += 1;
  }
  return living;
}

/** Ogni turno offre sempre 3 slot azione completi (fondere + attaccare o concatenare 3 azioni dello stesso personaggio). */
export function getActionBudget(_livingFightersCount: number): number {
  return ACTION_BUDGET_PER_TURN;
}

function createEmptyTurnChain(): TurnChainTracker {
  return {
    playedSlots: [],
    playedCategories: [],
    cardsPlayedCount: 0,
    staggerPunished: false,
  };
}

function resolveFighterElement(init: CardFighterInit, side: Side, mode: CardCombatMode): ElementId {
  if (init.element) return init.element;
  if (side === 'enemy' && mode === 'pve') return getEnemyElement(init.name);
  return getCardElement(init.name);
}

function createFighterState(
  init: CardFighterInit,
  side: Side,
  mode: CardCombatMode,
  synergy: SquadSynergySummary,
  isBossFlag: boolean,
): CardFighterState {
  const element = resolveFighterElement(init, side, mode);
  const hpBonusMult = 1 + synergy.totals.hpPct;
  const maxHp = Math.max(1, Math.round(init.stats.health * hpBonusMult));
  const initialHp =
    init.hp !== undefined ? Math.max(0, Math.min(maxHp, Math.round(init.hp))) : maxHp;
  const maxPosture = Math.max(
    40,
    Math.round(
      init.maxPosture ?? (init.isBoss || isBossFlag ? BOSS_MAX_POSTURE : DEFAULT_MAX_POSTURE),
    ),
  );
  return {
    name: init.name,
    level: Math.max(1, Math.round(init.level ?? 1)),
    element,
    baseStats: { ...init.stats, health: maxHp },
    hp: initialHp,
    maxHp,
    critChance: Math.min(1, Math.max(0, init.stats.critChance + synergy.totals.critChanceBonus)),
    posture: maxPosture,
    maxPosture,
    staggeredTurns: 0,
    ultOrbs: 0,
    status: createActiveStatus(),
    attacksMade: 0,
    hitsTaken: 0,
  };
}

function allocateCardId(state: CardCombatState, side: Side): string {
  state.nextCardSeq += 1;
  return `${side === 'player' ? 'p' : 'e'}-${state.nextCardSeq}`;
}

function buildInitialDeckForFighter(
  state: CardCombatState,
  side: Side,
  ownerName: string,
): CardInstance[] {
  const kit = getCharacterSkillKit(ownerName);
  const cards: CardInstance[] = [];
  for (let copy = 0; copy < DECK_COPIES_PER_SLOT; copy++) {
    for (const slot of NON_ULT_SLOTS) {
      const def = kit.cards.find((c) => c.slot === slot) ?? kit.cards[0];
      cards.push({
        id: allocateCardId(state, side),
        ownerName,
        slot,
        cardKey: def.id,
        rank: 1,
        isUltimate: false,
      });
    }
  }
  return fisherYatesShuffle(cards, () => nextStateRng(state));
}

export function canCardsMerge(a: CardInstance | undefined, b: CardInstance | undefined): boolean {
  if (!a || !b) return false;
  if (a.id === b.id) return false;
  if (a.isUltimate || b.isUltimate) return false;
  return a.ownerName === b.ownerName && a.slot === b.slot && a.rank === b.rank && a.rank < 3;
}

/**
 * Risolve tutte le fusioni adiacenti in mano (★1 -> ★2 -> ★3) con cascata deterministica.
 * La carta di destra torna nella pila degli scarti a Rango ★1 preservando l'invariante di zona.
 */
function resolveHandMerges(
  state: CardCombatState,
  side: Side,
  events: CardCombatEvent[],
  source: 'auto' | 'slide' | 'draw' | 'play_gap' | 'rank_up',
): number {
  const sideState = getSide(state, side);
  let merges = 0;
  let guard = 0;

  while (guard < MAX_CASCADE_STEPS) {
    let mergedThisPass = false;
    for (let i = 0; i < sideState.hand.length - 1; i++) {
      const left = sideState.hand[i];
      const right = sideState.hand[i + 1];
      if (!canCardsMerge(left, right)) continue;

      const fromRank = left.rank;
      const toRank = (left.rank + 1) as SkillRank;
      left.rank = toRank;
      left.mergedFromIds = [...(left.mergedFromIds ?? []), right.id];

      // Rimuove right dalla mano e la sposta negli scarti resettando il rango a 1
      sideState.hand.splice(i + 1, 1);
      right.rank = 1;
      right.mergedFromIds = undefined;
      sideState.discardPile.push(right);

      merges += 1;
      guard += 1;
      mergedThisPass = true;

      const def = getSkillCardBySlot(left.ownerName, left.slot);
      pushEv(state, events, {
        type: 'card_merge',
        actor: side,
        cardId: left.id,
        absorbedCardId: right.id,
        cardName: def.name,
        slot: left.slot,
        category: def.category,
        fromRank,
        toRank,
        rank: toRank,
        handIndex: i,
        cascadeStep: merges,
        element: sideState.active.element,
        accentColor: def.accentColor,
        callout: toRank === 3 ? '★3 ORO!' : '★2 ARGENTO!',
        label: `Fusione ${source === 'slide' ? 'manuale' : 'automatica'}: ${def.shortLabel} ★${fromRank} → ★${toRank}!`,
      });
      break;
    }
    if (!mergedThisPass) break;
  }

  if (guard >= MAX_CASCADE_STEPS) {
    state.triggerDepthWarnings += 1;
    pushEv(state, events, {
      type: 'trigger_cap',
      actor: side,
      label: `Limite cascata fusioni raggiunto (${MAX_CASCADE_STEPS}).`,
    });
  }

  return merges;
}

/** Garantisce che la mano contenga la carta dorata ULTIMA se le Sfere sono a 5 (max 1 per combattente attivo). */
function ensureUltimateCardInHand(
  state: CardCombatState,
  side: Side,
  events: CardCombatEvent[],
): boolean {
  const sideState = getSide(state, side);
  const active = sideState.active;
  if (active.ultOrbs < MAX_ULT_ORBS) return false;

  const alreadyHasUlt = sideState.hand.some(
    (c) => c.isUltimate && c.ownerName === active.name,
  );
  if (alreadyHasUlt) return false;

  // Rispetta HAND_CAP: se la mano ha già 6 carte, sposta negli scarti la carta non-Ultima di rango più basso più a destra
  if (sideState.hand.length >= HAND_CAP) {
    let dropIdx = -1;
    let lowestRank = 4;
    for (let i = sideState.hand.length - 1; i >= 0; i--) {
      const c = sideState.hand[i];
      if (c.isUltimate) continue;
      if (c.rank < lowestRank) {
        lowestRank = c.rank;
        dropIdx = i;
      }
    }
    if (dropIdx >= 0) {
      const [dropped] = sideState.hand.splice(dropIdx, 1);
      dropped.rank = 1;
      dropped.mergedFromIds = undefined;
      sideState.discardPile.push(dropped);
    }
  }

  const kit = getCharacterSkillKit(active.name);
  const ultCard: CardInstance = {
    id: allocateCardId(state, side),
    ownerName: active.name,
    slot: 'ultimate',
    cardKey: kit.ultimateCard.id,
    rank: 3,
    isUltimate: true,
  };
  sideState.hand.push(ultCard);

  pushEv(state, events, {
    type: 'ult_card_spawn',
    actor: side,
    cardId: ultCard.id,
    cardName: kit.ultimateCard.name,
    slot: 'ultimate',
    category: 'ultimate',
    rank: 3,
    element: active.element,
    accentColor: kit.ultimateCard.accentColor,
    ultOrbsAfter: active.ultOrbs,
    ultimateOverdrive: true,
    callout: 'ULTIMA PRONTA!',
    label: `Carta dorata ULTIMA pronta: ${kit.ultimateCard.name}!`,
  });

  return true;
}

function grantUltOrbs(
  state: CardCombatState,
  side: Side,
  delta: number,
  events: CardCombatEvent[],
): number {
  if (delta <= 0) return 0;
  const active = getSide(state, side).active;
  const before = active.ultOrbs;
  active.ultOrbs = Math.min(MAX_ULT_ORBS, before + Math.round(delta));
  const actual = active.ultOrbs - before;
  if (active.ultOrbs >= MAX_ULT_ORBS) {
    ensureUltimateCardInHand(state, side, events);
  }
  return actual;
}

/** Pesca carte fino a HAND_CAP (6) rimescolando gli scarti con Fisher-Yates quando il mazzo è vuoto. */
function refillHandToCap(
  state: CardCombatState,
  side: Side,
  events: CardCombatEvent[],
): number {
  const sideState = getSide(state, side);
  let drawn = 0;

  while (sideState.hand.length < HAND_CAP) {
    if (sideState.drawPile.length === 0) {
      if (sideState.discardPile.length === 0) break;
      const reshuffled = fisherYatesShuffle(sideState.discardPile, () => nextStateRng(state));
      sideState.discardPile = [];
      sideState.drawPile = reshuffled;
    }
    const nextCard = sideState.drawPile.pop();
    if (!nextCard) break;
    sideState.hand.push(nextCard);
    drawn += 1;
  }

  if (drawn > 0) {
    pushEv(state, events, {
      type: 'card_draw',
      actor: side,
      label: `${sideState.active.name} pesca ${drawn} ${drawn === 1 ? 'carta' : 'carte'}.`,
    });
  }

  // Nessuna fusione automatica silenziosa alla pesca: le carte si fondono SOLO quando il giocatore mette una carta sopra una copia identica.
  ensureUltimateCardInHand(state, side, events);
  return drawn;
}

/** Valuta la Risonanza CATENA AMICI per la carta che sta per essere giocata. */
export function evaluateCatenaStep(
  chain: TurnChainTracker,
  slot: SkillCardSlot,
  category: SkillCardCategory,
  defenderStaggered: boolean,
  dealsDamage: boolean,
): {
  tier: CatenaTier;
  label: string | null;
  powerMult: number;
  postureMult: number;
  bonusOrbs: number;
  comboChainStep: number;
} {
  const step = chain.cardsPlayedCount + 1;
  if (step <= 1) {
    return {
      tier: 'none',
      label: null,
      powerMult: 1,
      postureMult: 1,
      bonusOrbs: 0,
      comboChainStep: 1,
    };
  }

  const distinctSlots = new Set([...chain.playedSlots, slot]).size;
  const distinctCategories = new Set([...chain.playedCategories, category]).size;
  const isVaried = distinctSlots >= 2 || distinctCategories >= 2;

  // Punizione su bersaglio ROTTO! (Stagger-Punish) o catena varia a 3+ passi -> CATENA x3
  if ((defenderStaggered && dealsDamage) || (step >= 3 && isVaried)) {
    return {
      tier: 'catena_x3',
      label: defenderStaggered && dealsDamage ? 'CATENA x3 · PUNIZIONE!' : 'CATENA x3',
      powerMult: CATENA_X3_POWER_MULT,
      postureMult: CATENA_X3_POSTURE_MULT,
      bonusOrbs: 1,
      comboChainStep: step,
    };
  }

  if (isVaried || step >= 3) {
    return {
      tier: 'catena_x2',
      label: 'CATENA x2',
      powerMult: CATENA_X2_POWER_MULT,
      postureMult: CATENA_X2_POSTURE_MULT,
      bonusOrbs: 0,
      comboChainStep: step,
    };
  }

  return {
    tier: 'none',
    label: null,
    powerMult: 1,
    postureMult: 1,
    bonusOrbs: 0,
    comboChainStep: step,
  };
}

function computeEffectiveFighterStats(
  fighter: CardFighterState,
  synergy: SquadSynergySummary,
): PlayerBattleStats {
  const squadStats: PlayerBattleStats = {
    ...fighter.baseStats,
    attack: Math.max(1, Math.round(fighter.baseStats.attack * (1 + synergy.totals.atkPct) * 10) / 10),
    defense: Math.max(0, Math.round(fighter.baseStats.defense * (1 + synergy.totals.defPct) * 10) / 10),
    critChance: fighter.critChance,
  };
  return effectiveActiveStats(squadStats, fighter.status);
}

function applyPostureDamage(
  state: CardCombatState,
  attackerSide: Side,
  defenderSide: Side,
  rawPostureDamage: number,
  events: CardCombatEvent[],
): { postureDamage: number; brokePosture: boolean } {
  const defender = getSide(state, defenderSide).active;
  if (rawPostureDamage <= 0 || defender.hp <= 0 || defender.staggeredTurns > 0) {
    return { postureDamage: 0, brokePosture: false };
  }

  const postureDamage = Math.max(1, Math.round(rawPostureDamage));
  defender.posture = Math.max(0, defender.posture - postureDamage);

  if (defender.posture === 0) {
    defender.staggeredTurns = 1;
    defender.status.counter = null;
    defender.status.taunt = null;
    if (defenderSide === 'enemy') {
      state.enemyTelegraph = false;
    }

    const orbGain = grantUltOrbs(state, attackerSide, 1, events);
    pushEv(state, events, {
      type: 'posture_break',
      actor: attackerSide,
      target: defenderSide,
      postureDamage,
      postureBroken: true,
      ultOrbDelta: orbGain,
      ultOrbsAfter: getSide(state, attackerSide).active.ultOrbs,
      element: getSide(state, attackerSide).active.element,
      callout: 'ROTTO! +50% DMG',
      label: `ROTTO! Equilibrio di ${defender.name} infranto (+50% danni subiti, turno annullato, +1 Sfera)!`,
    });
    return { postureDamage, brokePosture: true };
  }

  return { postureDamage, brokePosture: false };
}

function saveActiveDeckToBenchMap(sideState: CardSideState): void {
  sideState.savedDecks[sideState.active.name] = {
    ownerName: sideState.active.name,
    drawPile: sideState.drawPile,
    hand: sideState.hand,
    limbo: sideState.limbo,
    discardPile: sideState.discardPile,
    exhaustPile: sideState.exhaustPile,
  };
}

function loadOrCreateDeckForActive(
  state: CardCombatState,
  side: Side,
  ownerName: string,
): void {
  const sideState = getSide(state, side);
  const existing = sideState.savedDecks[ownerName];
  if (existing) {
    sideState.drawPile = existing.drawPile;
    sideState.hand = existing.hand;
    sideState.limbo = existing.limbo;
    sideState.discardPile = existing.discardPile;
    sideState.exhaustPile = existing.exhaustPile;
    delete sideState.savedDecks[ownerName];
  } else {
    sideState.drawPile = buildInitialDeckForFighter(state, side, ownerName);
    sideState.hand = [];
    sideState.limbo = [];
    sideState.discardPile = [];
    sideState.exhaustPile = [];
  }
}

/** Gestisce KO, cambio automatico dalla panchina (staffetta) o chiusura scontro. */
function resolveKoOrVictory(state: CardCombatState, events: CardCombatEvent[]): boolean {
  const sides: Side[] = ['enemy', 'player'];
  for (const side of sides) {
    const sideState = getSide(state, side);
    if (sideState.active.hp > 0) continue;

    const fallenName = sideState.active.name;
    pushEv(state, events, {
      type: 'ko',
      target: side,
      label: `${fallenName} è andato KO!`,
    });

    const nextBenchIdx = sideState.bench.findIndex((b) => b.hp > 0);
    if (nextBenchIdx >= 0) {
      // Salva il mazzo del caduto (preservando unicità ID) e fa entrare il sostituto
      saveActiveDeckToBenchMap(sideState);
      const incoming = sideState.bench[nextBenchIdx];
      sideState.bench[nextBenchIdx] = sideState.active;
      sideState.active = incoming;
      sideState.tagIns += 1;

      loadOrCreateDeckForActive(state, side, incoming.name);
      refillHandToCap(state, side, events);

      pushEv(state, events, {
        type: 'switch_fighter',
        actor: side,
        allyName: incoming.name,
        element: incoming.element,
        label: `Staffetta! ${incoming.name} entra in campo al posto di ${fallenName}!`,
      });
    }
  }

  const playerAlive = countLivingFighters(state.player) > 0;
  const enemyAlive = countLivingFighters(state.enemy) > 0;

  if (!playerAlive || !enemyAlive) {
    state.over = true;
    state.actionsRemaining = 0;
    state.queue = [];
    state.winner = playerAlive && !enemyAlive ? 'player' : enemyAlive && !playerAlive ? 'enemy' : 'draw';
    pushEv(state, events, {
      type: 'outcome',
      winner: state.winner,
      label:
        state.winner === 'player'
          ? 'Vittoria! La squadra avversaria è stata sconfitta.'
          : state.winner === 'enemy'
            ? 'Sconfitta! Tutta la tua squadra è andata KO.'
            : 'Pareggio! Entrambe le squadre sono cadute.',
    });
    return true;
  }

  return false;
}

// ============================================================================
// Inizializzazione stato Card-Combo
// ============================================================================

export function createCardCombatState(options: CreateCardCombatOptions): {
  state: CardCombatState;
  events: CardCombatEvent[];
} {
  if (options.playerSquad.length === 0 || options.enemySquad.length === 0) {
    throw new Error('createCardCombatState richiede almeno un combattente per lato.');
  }

  const mode: CardCombatMode = options.mode ?? 'pve';
  const seed = normalizeCardSeed(options.seed);
  const playerNames = options.playerSquad.map((f) => f.name);
  const enemyNames = options.enemySquad.map((f) => f.name);

  const playerSynergy = computeSquadSynergy(playerNames);
  const enemySynergy =
    mode === 'pvp' || enemyNames.length > 1
      ? computeSquadSynergy(enemyNames)
      : computeSquadSynergy([]);

  const playerFighters = options.playerSquad.map((f) =>
    createFighterState(f, 'player', mode, playerSynergy, false),
  );
  const enemyFighters = options.enemySquad.map((f, idx) =>
    createFighterState(f, 'enemy', mode, enemySynergy, Boolean(options.isBoss && idx === 0)),
  );

  const firstSide: Side =
    options.firstSide ??
    (playerFighters[0].baseStats.speed >= enemyFighters[0].baseStats.speed ? 'player' : 'enemy');

  const initialBudget = getActionBudget(
    firstSide === 'player' ? playerFighters.length : enemyFighters.length,
  );

  const state: CardCombatState = {
    mode,
    zoneId: options.zoneId ?? 'prova',
    seed,
    rngState: seed,
    nextCardSeq: 0,
    eventSeq: 0,
    turn: 1,
    activeSide: firstSide,
    actionBudget: initialBudget,
    actionsRemaining: initialBudget,
    completedTurnActions: [],
    queue: [],
    turnChain: createEmptyTurnChain(),
    enemyTelegraph: false,
    over: false,
    winner: null,
    triggerDepthWarnings: 0,
    player: {
      side: 'player',
      active: playerFighters[0],
      bench: playerFighters.slice(1),
      squadNames: playerNames,
      synergy: playerSynergy,
      drawPile: [],
      hand: [],
      limbo: [],
      discardPile: [],
      exhaustPile: [],
      savedDecks: {},
      assistGauge: 0,
      tagIns: 0,
    },
    enemy: {
      side: 'enemy',
      active: enemyFighters[0],
      bench: enemyFighters.slice(1),
      squadNames: enemyNames,
      synergy: enemySynergy,
      drawPile: [],
      hand: [],
      limbo: [],
      discardPile: [],
      exhaustPile: [],
      savedDecks: {},
      assistGauge: 0,
      tagIns: 0,
    },
  };

  const events: CardCombatEvent[] = [];

  // Costruisce i mazzi e pesca le mani iniziali per entrambi i lati in ordine deterministico
  for (const side of ['player', 'enemy'] as const) {
    const sideState = getSide(state, side);
    sideState.drawPile = buildInitialDeckForFighter(state, side, sideState.active.name);
    refillHandToCap(state, side, events);

    // Applica bonus di partenza da Aura Capitano & Legami d'Amicizia
    const startRank2 = Math.min(2, Math.max(0, Math.round(sideState.synergy.totals.startingRank2Cards)));
    if (startRank2 > 0) {
      let upgraded = 0;
      for (const card of sideState.hand) {
        if (upgraded >= startRank2) break;
        if (!card.isUltimate && card.rank === 1) {
          card.rank = 2;
          upgraded += 1;
        }
      }
    }

    const startOrbs = Math.min(MAX_ULT_ORBS, Math.max(0, Math.round(sideState.synergy.totals.startingUltOrbs)));
    if (startOrbs > 0) {
      grantUltOrbs(state, side, startOrbs, events);
    }
  }

  pushEv(state, events, {
    type: 'battle_start',
    actor: firstSide,
    label: `Scontro iniziato! ${state.player.active.name} vs ${state.enemy.active.name} · Inizia ${firstSide === 'player' ? state.player.active.name : state.enemy.active.name}.`,
  });

  return { state, events };
}

// ============================================================================
// Validazione e gestione Coda Azioni + Anteprima live Catena Amici
// ============================================================================

export function canMergeCards(
  state: CardCombatState,
  sourceCardId: string,
  targetCardId: string,
  side: Side = state.activeSide,
): boolean {
  if (state.over) return false;
  if (side !== state.activeSide) return false;
  if (state.actionsRemaining <= 0) return false;
  if (!sourceCardId || !targetCardId || sourceCardId === targetCardId) return false;
  const hand = getSide(state, side).hand;
  const source = hand.find((c) => c.id === sourceCardId);
  const target = hand.find((c) => c.id === targetCardId);
  return canCardsMerge(source, target);
}

export function canSlideCard(
  state: CardCombatState,
  fromIndex: number,
  toIndex: number,
  side: Side = state.activeSide,
): boolean {
  if (state.over) return false;
  if (side !== state.activeSide) return false;
  if (state.actionsRemaining <= 0) return false;
  const hand = getSide(state, side).hand;
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex)) return false;
  if (fromIndex < 0 || fromIndex >= hand.length) return false;
  if (toIndex < 0 || toIndex >= hand.length) return false;
  return fromIndex !== toIndex;
}

export function canPlayCard(
  state: CardCombatState,
  cardId: string,
  side: Side = state.activeSide,
): boolean {
  if (state.over) return false;
  if (side !== state.activeSide) return false;
  if (state.actionsRemaining <= 0) return false;
  const sideState = getSide(state, side);
  const card = sideState.hand.find((c) => c.id === cardId);
  if (!card) return false;
  if (card.isUltimate && sideState.active.ultOrbs < MAX_ULT_ORBS) return false;
  return true;
}

function simulateHandMergesReadonly(hand: CardInstance[]): number {
  let merges = 0;
  let guard = 0;
  while (guard < MAX_CASCADE_STEPS) {
    let found = false;
    for (let i = 0; i < hand.length - 1; i++) {
      if (canCardsMerge(hand[i], hand[i + 1])) {
        hand[i] = { ...hand[i], rank: (hand[i].rank + 1) as SkillRank };
        hand.splice(i + 1, 1);
        merges += 1;
        guard += 1;
        found = true;
        break;
      }
    }
    if (!found) break;
  }
  return merges;
}

/**
 * Simula la coda corrente (o una coda candidata) senza mutare lo stato.
 * Usata dalla UI per connettori Catena Amici luminosi, proiezione danno/rottura/sfere e dall'IA Auto-Battle.
 */
export function previewComboQueue(
  state: CardCombatState,
  customQueue?: readonly QueuedCardAction[],
  side: Side = state.activeSide,
): ComboQueuePreview {
  const queue = customQueue ?? state.queue;
  const attackerSide = getSide(state, side);
  const defenderSide = getSide(state, otherSide(side));
  const attacker = attackerSide.active;
  const defender = defenderSide.active;

  const simHand: CardInstance[] = attackerSide.hand.map((c) => ({ ...c }));
  const simChain: TurnChainTracker = {
    playedSlots: [...state.turnChain.playedSlots],
    playedCategories: [...state.turnChain.playedCategories],
    cardsPlayedCount: state.turnChain.cardsPlayedCount,
    staggerPunished: state.turnChain.staggerPunished,
  };

  let simOrbs = attacker.ultOrbs;
  let simDefenderPosture = defender.posture;
  let simDefenderStaggered = defender.staggeredTurns > 0;
  const simAtkStatus = cloneActiveStatus(attacker.status);
  const simDefStatus = cloneActiveStatus(defender.status);
  const elementAdv = getElementAdvantage(attacker.element, defender.element);

  const steps: ComboQueueStepPreview[] = [];
  let highestCatenaTier: CatenaTier = 'none';
  let catenaLabel: string | null = null;
  let totalProjectedDamage = 0;
  let totalProjectedPostureBreak = 0;
  let totalProjectedOrbGain = 0;
  let willTriggerPostureBreak = false;
  let allValid = queue.length <= state.actionsRemaining;

  for (let idx = 0; idx < queue.length; idx++) {
    const action = queue[idx];

    if (action.type === 'merge_cards') {
      const srcIdx = simHand.findIndex((c) => c.id === action.sourceCardId);
      const tgtIdx = simHand.findIndex((c) => c.id === action.targetCardId);
      const src = srcIdx >= 0 ? simHand[srcIdx] : undefined;
      const tgt = tgtIdx >= 0 ? simHand[tgtIdx] : undefined;
      const valid = canCardsMerge(src, tgt);
      if (!valid || !src || !tgt) {
        allValid = false;
        steps.push({
          stepIndex: idx,
          action,
          valid: false,
          catenaTier: 'none',
          catenaLabel: null,
          powerMult: 1,
          postureMult: 1,
          projectedDamage: 0,
          projectedPostureBreak: 0,
          projectedShield: 0,
          projectedHeal: 0,
          projectedOrbGain: 0,
          willBreakPosture: false,
          elementTier: 'neutral',
          willMergeCount: 0,
          connectorActive: false,
        });
        continue;
      }

      const nextRank = (tgt.rank + 1) as SkillRank;
      simHand[tgtIdx] = { ...tgt, rank: nextRank };
      simHand.splice(srcIdx, 1);
      const orbGain = Math.min(MAX_ULT_ORBS, simOrbs + 1) - simOrbs;
      simOrbs = Math.min(MAX_ULT_ORBS, simOrbs + 1);
      totalProjectedOrbGain += orbGain;

      steps.push({
        stepIndex: idx,
        action,
        valid: true,
        card: simHand[tgtIdx > srcIdx ? tgtIdx - 1 : tgtIdx],
        definition: getSkillCardBySlot(tgt.ownerName, tgt.slot),
        effectiveRank: nextRank,
        catenaTier: 'none',
        catenaLabel: `FUSIONE ★${nextRank} +1⚡`,
        powerMult: 1,
        postureMult: 1,
        projectedDamage: 0,
        projectedPostureBreak: 0,
        projectedShield: 0,
        projectedHeal: 0,
        projectedOrbGain: orbGain,
        willBreakPosture: false,
        elementTier: 'neutral',
        willMergeCount: 1,
        connectorActive: false,
      });
      continue;
    }

    if (action.type === 'slide_card') {
      const valid =
        Number.isInteger(action.fromIndex) &&
        Number.isInteger(action.toIndex) &&
        action.fromIndex >= 0 &&
        action.fromIndex < simHand.length &&
        action.toIndex >= 0 &&
        action.toIndex < simHand.length &&
        action.fromIndex !== action.toIndex;

      if (!valid) {
        allValid = false;
        steps.push({
          stepIndex: idx,
          action,
          valid: false,
          catenaTier: 'none',
          catenaLabel: null,
          powerMult: 1,
          postureMult: 1,
          projectedDamage: 0,
          projectedPostureBreak: 0,
          projectedShield: 0,
          projectedHeal: 0,
          projectedOrbGain: 0,
          willBreakPosture: false,
          elementTier: 'neutral',
          willMergeCount: 0,
          connectorActive: false,
        });
        continue;
      }

      const [moved] = simHand.splice(action.fromIndex, 1);
      simHand.splice(action.toIndex, 0, moved);
      const mergeCount = simulateHandMergesReadonly(simHand);
      const orbGain = Math.min(MAX_ULT_ORBS, simOrbs + 1) - simOrbs;
      simOrbs = Math.min(MAX_ULT_ORBS, simOrbs + 1);
      totalProjectedOrbGain += orbGain;

      steps.push({
        stepIndex: idx,
        action,
        valid: true,
        card: moved,
        definition: getSkillCardBySlot(moved.ownerName, moved.slot),
        effectiveRank: moved.rank,
        catenaTier: 'none',
        catenaLabel: mergeCount > 0 ? 'FONDI +1 SFERA' : 'SPOSTA +1 SFERA',
        powerMult: 1,
        postureMult: 1,
        projectedDamage: 0,
        projectedPostureBreak: 0,
        projectedShield: 0,
        projectedHeal: 0,
        projectedOrbGain: orbGain,
        willBreakPosture: false,
        elementTier: 'neutral',
        willMergeCount: mergeCount,
        connectorActive: false,
      });
      continue;
    }

    // action.type === 'play_card'
    const handIdx = simHand.findIndex((c) => c.id === action.cardId);
    if (handIdx < 0) {
      allValid = false;
      steps.push({
        stepIndex: idx,
        action,
        valid: false,
        catenaTier: 'none',
        catenaLabel: null,
        powerMult: 1,
        postureMult: 1,
        projectedDamage: 0,
        projectedPostureBreak: 0,
        projectedShield: 0,
        projectedHeal: 0,
        projectedOrbGain: 0,
        willBreakPosture: false,
        elementTier: elementAdv.tier,
        willMergeCount: 0,
        connectorActive: false,
      });
      continue;
    }

    const card = simHand[handIdx];
    if (card.isUltimate && simOrbs < MAX_ULT_ORBS) {
      allValid = false;
    }

    const def = getSkillCardBySlot(card.ownerName, card.slot);
    const rankSpec = def.ranks[card.rank];
    const dealsDamage = rankSpec.damageMult > 0;
    const catena = evaluateCatenaStep(
      simChain,
      card.slot,
      def.category,
      simDefenderStaggered,
      dealsDamage,
    );

    if (rankSpec.atkBuffPct) {
      simAtkStatus.atkBuff = { ratio: rankSpec.atkBuffPct, turns: rankSpec.atkBuffTurns ?? 2 };
    }
    if (rankSpec.defBuffPct) {
      simAtkStatus.defBuff = { ratio: rankSpec.defBuffPct, turns: rankSpec.defBuffTurns ?? 2 };
    }

    const effAtk = effectiveActiveStats(
      {
        ...attacker.baseStats,
        attack: Math.max(1, Math.round(attacker.baseStats.attack * (1 + attackerSide.synergy.totals.atkPct) * 10) / 10),
        defense: Math.max(0, Math.round(attacker.baseStats.defense * (1 + attackerSide.synergy.totals.defPct) * 10) / 10),
      },
      simAtkStatus,
    );
    const effDef = effectiveActiveStats(
      {
        ...defender.baseStats,
        attack: Math.max(1, Math.round(defender.baseStats.attack * (1 + defenderSide.synergy.totals.atkPct) * 10) / 10),
        defense: Math.max(0, Math.round(defender.baseStats.defense * (1 + defenderSide.synergy.totals.defPct) * 10) / 10),
      },
      simDefStatus,
    );

    let projectedDamage = 0;
    if (dealsDamage) {
      const hits = Math.max(1, rankSpec.hits ?? 1);
      const basePerHit = Math.max(3, Math.floor(effAtk.attack - effDef.defense * 0.6));
      const critAvg = rankSpec.guaranteedCrit ? 1.5 : 1;
      const staggerMult = simDefenderStaggered ? POSTURE_BREAK_DAMAGE_MULT : 1;
      const tauntMult = simDefStatus.taunt ? 1 - simDefStatus.taunt.reduction : 1;
      const perHit = Math.max(
        2,
        Math.round(
          basePerHit *
            critAvg *
            (rankSpec.damageMult / hits) *
            elementAdv.damageMult *
            catena.powerMult *
            staggerMult *
            tauntMult,
        ),
      );
      projectedDamage = perHit * hits;
    }

    let projectedPostureBreak = 0;
    let stepBreaksPosture = false;
    if (rankSpec.postureBreak > 0 && !simDefenderStaggered) {
      projectedPostureBreak = Math.max(
        1,
        Math.round(
          rankSpec.postureBreak *
            elementAdv.postureBreakMult *
            (1 + attackerSide.synergy.totals.postureBreakPct) *
            catena.postureMult,
        ),
      );
      simDefenderPosture = Math.max(0, simDefenderPosture - projectedPostureBreak);
      if (simDefenderPosture === 0) {
        simDefenderStaggered = true;
        stepBreaksPosture = true;
        willTriggerPostureBreak = true;
      }
    }

    if (rankSpec.armorBreak) {
      simDefStatus.armorBreak = { ...rankSpec.armorBreak };
    }

    const projectedShield =
      rankSpec.shieldPctMaxHp && rankSpec.shieldPctMaxHp > 0
        ? Math.max(5, Math.round(attacker.maxHp * rankSpec.shieldPctMaxHp * catena.powerMult))
        : 0;
    const projectedHeal =
      (rankSpec.healPctMaxHp && rankSpec.healPctMaxHp > 0
        ? Math.max(1, Math.round(attacker.maxHp * rankSpec.healPctMaxHp * catena.powerMult))
        : 0) +
      (rankSpec.lifestealPct && rankSpec.lifestealPct > 0 && projectedDamage > 0
        ? Math.max(1, Math.round(projectedDamage * rankSpec.lifestealPct))
        : 0);

    let orbGain = 0;
    if (card.isUltimate) {
      simOrbs = Math.min(MAX_ULT_ORBS, Math.max(0, rankSpec.ultOrbGain ?? 0));
    } else {
      const rawGain =
        (card.rank === 3 ? 2 : 1) +
        (rankSpec.ultOrbGain ?? 0) +
        catena.bonusOrbs +
        (stepBreaksPosture ? 1 : 0);
      orbGain = Math.min(MAX_ULT_ORBS, simOrbs + rawGain) - simOrbs;
      simOrbs = Math.min(MAX_ULT_ORBS, simOrbs + rawGain);
    }

    // Rimuove carta giocata dalla mano simulata e applica eventuale cardRankUp (nessuna fusione automatica silenziosa)
    simHand.splice(handIdx, 1);
    if (rankSpec.cardRankUp && rankSpec.cardRankUp > 0) {
      let ups = 0;
      for (let i = 0; i < simHand.length && ups < rankSpec.cardRankUp; i++) {
        if (!simHand[i].isUltimate && simHand[i].rank < 3) {
          simHand[i] = { ...simHand[i], rank: (simHand[i].rank + 1) as SkillRank };
          ups += 1;
        }
      }
    }
    const willMergeCount = 0;

    simChain.playedSlots.push(card.slot);
    simChain.playedCategories.push(def.category);
    simChain.cardsPlayedCount += 1;

    if (catena.tier === 'catena_x3' || (catena.tier === 'catena_x2' && highestCatenaTier === 'none')) {
      highestCatenaTier = catena.tier;
      catenaLabel = catena.label;
    }

    totalProjectedDamage += projectedDamage;
    totalProjectedPostureBreak += projectedPostureBreak;
    totalProjectedOrbGain += orbGain;

    steps.push({
      stepIndex: idx,
      action,
      valid: true,
      card,
      definition: def,
      effectiveRank: card.rank,
      catenaTier: catena.tier,
      catenaLabel: catena.label,
      powerMult: catena.powerMult,
      postureMult: catena.postureMult,
      projectedDamage,
      projectedPostureBreak,
      projectedShield,
      projectedHeal,
      projectedOrbGain: orbGain,
      willBreakPosture: stepBreaksPosture,
      elementTier: elementAdv.tier,
      willMergeCount,
      connectorActive: catena.tier !== 'none',
    });
  }

  return {
    valid: allValid,
    steps,
    highestCatenaTier,
    catenaLabel,
    totalProjectedDamage,
    totalProjectedPostureBreak,
    totalProjectedOrbGain,
    projectedEndOrbs: simOrbs,
    willTriggerPostureBreak,
    willUnlockUltimate: attacker.ultOrbs < MAX_ULT_ORBS && simOrbs >= MAX_ULT_ORBS,
    projectedHand: simHand,
  };
}

export function queueCardAction(
  prev: CardCombatState,
  action: QueuedCardAction,
): { state: CardCombatState; queued: boolean; preview: ComboQueuePreview } {
  if (prev.over || prev.queue.length >= prev.actionsRemaining) {
    return { state: prev, queued: false, preview: previewComboQueue(prev) };
  }
  const candidateQueue = [...prev.queue, action];
  const preview = previewComboQueue(prev, candidateQueue);
  if (!preview.valid) {
    return { state: prev, queued: false, preview: previewComboQueue(prev) };
  }
  const state = cloneState(prev);
  state.queue = candidateQueue;
  return { state, queued: true, preview };
}

export function unqueueLastAction(prev: CardCombatState): CardCombatState {
  if (prev.queue.length === 0) return prev;
  const state = cloneState(prev);
  state.queue.pop();
  return state;
}

export function unqueueActionAt(prev: CardCombatState, queueIndex: number): CardCombatState {
  if (!Number.isInteger(queueIndex) || queueIndex < 0 || queueIndex >= prev.queue.length) {
    return prev;
  }
  const state = cloneState(prev);
  // Tronca dall'indice rimosso per mantenere coerenti indici/merge dei passi successivi
  state.queue = state.queue.slice(0, queueIndex);
  return state;
}

export function clearActionQueue(prev: CardCombatState): CardCombatState {
  if (prev.queue.length === 0) return prev;
  const state = cloneState(prev);
  state.queue = [];
  return state;
}

// ============================================================================
// Risoluzione atomica di Sposta-Fondi e Gioca Carta
// ============================================================================

function executeDirectMergeInPlace(
  state: CardCombatState,
  sourceCardId: string,
  targetCardId: string,
  events: CardCombatEvent[],
): { merged: boolean; targetCardId: string | null; toRank: SkillRank | null } {
  const side = state.activeSide;
  if (!canMergeCards(state, sourceCardId, targetCardId, side)) {
    return { merged: false, targetCardId: null, toRank: null };
  }

  const sideState = getSide(state, side);
  const srcIdx = sideState.hand.findIndex((c) => c.id === sourceCardId);
  const tgtIdx = sideState.hand.findIndex((c) => c.id === targetCardId);
  if (srcIdx < 0 || tgtIdx < 0 || srcIdx === tgtIdx) {
    return { merged: false, targetCardId: null, toRank: null };
  }

  const source = sideState.hand[srcIdx];
  const target = sideState.hand[tgtIdx];
  const fromRank = target.rank;
  const toRank = (target.rank + 1) as SkillRank;

  target.rank = toRank;
  target.mergedFromIds = [...(target.mergedFromIds ?? []), source.id];

  // Rimuove source dalla mano e la ripone negli scarti a rango 1 preservando l'invariante di zona
  sideState.hand.splice(srcIdx, 1);
  source.rank = 1;
  source.mergedFromIds = undefined;
  sideState.discardPile.push(source);

  const finalHandIdx = sideState.hand.findIndex((c) => c.id === target.id);
  state.actionsRemaining = Math.max(0, state.actionsRemaining - 1);
  sideState.assistGauge = Math.min(ASSIST_GAUGE_MAX, sideState.assistGauge + 1);
  const orbGain = grantUltOrbs(state, side, 1, events);

  const def = getSkillCardBySlot(target.ownerName, target.slot);
  state.completedTurnActions.push({
    type: 'merge_cards',
    cardId: target.id,
    cardName: def.name,
    shortLabel: def.shortLabel,
    slot: target.slot,
    element: sideState.active.element,
    fromRank,
    toRank,
    orbGain,
  });

  pushEv(state, events, {
    type: 'card_merge',
    actor: side,
    cardId: target.id,
    absorbedCardId: source.id,
    cardName: def.name,
    slot: target.slot,
    category: def.category,
    fromRank,
    toRank,
    rank: toRank,
    handIndex: finalHandIdx >= 0 ? finalHandIdx : 0,
    cascadeStep: 1,
    element: sideState.active.element,
    accentColor: def.accentColor,
    ultOrbDelta: orbGain,
    ultOrbsAfter: sideState.active.ultOrbs,
    callout: toRank === 3 ? '★★★ FUSIONE ORO! +1⚡' : '★★ FUSIONE! +1⚡',
    label: `${sideState.active.name} fonde ${def.name} ★${fromRank} + ★${fromRank} → ★${toRank}! (+1 Sfera Ultima)`,
  });

  return { merged: true, targetCardId: target.id, toRank };
}

/**
 * Fonde IMMEDIATAMENTE sul posto una carta sopra la sua copia identica dello stesso rango.
 * Preserva eventuali altre carte già accodate in `state.queue`, consuma 1 slot azione del turno e registra l'azione completata.
 */
export function mergeCardsNow(
  prev: CardCombatState,
  sourceCardId: string,
  targetCardId: string,
): {
  state: CardCombatState;
  events: CardCombatEvent[];
  merged: boolean;
  mergedCardId: string | null;
  toRank: SkillRank | null;
  turnExhausted: boolean;
} {
  if (prev.over) {
    return { state: prev, events: [], merged: false, mergedCardId: null, toRank: null, turnExhausted: false };
  }
  const availableSlots = prev.actionsRemaining - prev.queue.length;
  if (availableSlots <= 0) {
    return { state: prev, events: [], merged: false, mergedCardId: null, toRank: null, turnExhausted: false };
  }
  const queuedIds = new Set(
    prev.queue.filter((a): a is { type: 'play_card'; cardId: string } => a.type === 'play_card').map((a) => a.cardId),
  );
  if (queuedIds.has(sourceCardId) || queuedIds.has(targetCardId)) {
    return { state: prev, events: [], merged: false, mergedCardId: null, toRank: null, turnExhausted: false };
  }
  if (!canMergeCards(prev, sourceCardId, targetCardId, prev.activeSide)) {
    return { state: prev, events: [], merged: false, mergedCardId: null, toRank: null, turnExhausted: false };
  }

  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];
  const res = executeDirectMergeInPlace(state, sourceCardId, targetCardId, events);
  if (!res.merged) {
    return { state: prev, events: [], merged: false, mergedCardId: null, toRank: null, turnExhausted: false };
  }

  return {
    state,
    events,
    merged: true,
    mergedCardId: res.targetCardId,
    toRank: res.toRank,
    turnExhausted: state.actionsRemaining <= 0 && state.queue.length === 0,
  };
}

function executeSlideInPlace(
  state: CardCombatState,
  fromIndex: number,
  toIndex: number,
  events: CardCombatEvent[],
): boolean {
  const side = state.activeSide;
  if (!canSlideCard(state, fromIndex, toIndex, side)) return false;

  const sideState = getSide(state, side);
  const [moved] = sideState.hand.splice(fromIndex, 1);
  sideState.hand.splice(toIndex, 0, moved);

  state.actionsRemaining = Math.max(0, state.actionsRemaining - 1);
  sideState.assistGauge = Math.min(ASSIST_GAUGE_MAX, sideState.assistGauge + 1);

  const merges = resolveHandMerges(state, side, events, 'slide');
  const orbGain = grantUltOrbs(state, side, 1, events);

  const def = getSkillCardBySlot(moved.ownerName, moved.slot);
  pushEv(state, events, {
    type: 'slide_card',
    actor: side,
    cardId: moved.id,
    cardName: def.name,
    slot: moved.slot,
    handIndex: toIndex,
    ultOrbDelta: orbGain,
    ultOrbsAfter: sideState.active.ultOrbs,
    callout: merges > 0 ? 'SPOSTA & FONDI · +1 SFERA!' : 'SPOSTA · +1 SFERA',
    label: `${sideState.active.name} sposta ${def.shortLabel} (${fromIndex + 1} → ${toIndex + 1})${merges > 0 ? ` con ${merges} fusione` : ''} · +1 Sfera Ultima!`,
  });

  return true;
}

function executePlayCardInPlace(
  state: CardCombatState,
  cardId: string,
  events: CardCombatEvent[],
): boolean {
  const actorSide = state.activeSide;
  const targetSide = otherSide(actorSide);
  if (!canPlayCard(state, cardId, actorSide)) return false;

  const attackerSide = getSide(state, actorSide);
  const defenderSide = getSide(state, targetSide);
  const attacker = attackerSide.active;
  const defender = defenderSide.active;

  const handIdx = attackerSide.hand.findIndex((c) => c.id === cardId);
  if (handIdx < 0) return false;

  // Pattern 1 (card-game skill): sposta la carta in limbo prima della risoluzione
  const [card] = attackerSide.hand.splice(handIdx, 1);
  attackerSide.limbo.push(card);
  state.actionsRemaining = Math.max(0, state.actionsRemaining - 1);

  const def = getSkillCardBySlot(card.ownerName, card.slot);
  const rankSpec = def.ranks[card.rank];
  const dealsDamage = rankSpec.damageMult > 0;
  const elementAdv = getElementAdvantage(attacker.element, defender.element);

  const catena = evaluateCatenaStep(
    state.turnChain,
    card.slot,
    def.category,
    defender.staggeredTurns > 0,
    dealsDamage,
  );

  if (catena.tier !== 'none') {
    pushEv(state, events, {
      type: 'catena_trigger',
      actor: actorSide,
      catenaTier: catena.tier,
      comboChainStep: catena.comboChainStep,
      element: attacker.element,
      callout: catena.label ?? undefined,
      label: `${catena.label}! Bonus +${Math.round((catena.powerMult - 1) * 100)}% potenza e +${Math.round((catena.postureMult - 1) * 100)}% Rottura Equilibrio!`,
    });
  }

  // 1. Buff pre-colpo e Purificazione
  let cleansed = false;
  if (rankSpec.cleanse) {
    if (
      attacker.status.bleed ||
      attacker.status.burn ||
      attacker.status.armorBreak ||
      attacker.status.stunned
    ) {
      cleansed = true;
    }
    attacker.status.bleed = null;
    attacker.status.burn = null;
    attacker.status.armorBreak = null;
    attacker.status.stunned = false;
  }
  if (rankSpec.atkBuffPct && rankSpec.atkBuffPct > 0) {
    attacker.status.atkBuff = {
      ratio: rankSpec.atkBuffPct,
      turns: rankSpec.atkBuffTurns ?? 2,
    };
  }
  if (rankSpec.defBuffPct && rankSpec.defBuffPct > 0) {
    attacker.status.defBuff = {
      ratio: rankSpec.defBuffPct,
      turns: rankSpec.defBuffTurns ?? 2,
    };
  }

  // 2. Calcolo danno multi-colpo
  const effAttacker = computeEffectiveFighterStats(attacker, attackerSide.synergy);
  const effDefender = computeEffectiveFighterStats(defender, defenderSide.synergy);

  const hits = Math.max(1, rankSpec.hits ?? 1);
  const hitDamages: number[] = [];
  let rawTotalDamage = 0;
  let anyCrit = false;

  if (dealsDamage) {
    const perHitMult =
      (rankSpec.damageMult / hits) *
      elementAdv.damageMult *
      catena.powerMult *
      (defender.staggeredTurns > 0 ? POSTURE_BREAK_DAMAGE_MULT : 1) *
      (defender.status.taunt ? 1 - defender.status.taunt.reduction : 1);

    for (let h = 0; h < hits; h++) {
      const rolled = calcDamage(
        effAttacker.attack,
        effDefender.defense,
        () => nextStateRng(state),
        Boolean(rankSpec.guaranteedCrit && h === hits - 1),
        effAttacker.critChance,
      );
      const hitDmg = Math.max(2, Math.round(rolled.dmg * perHitMult));
      hitDamages.push(hitDmg);
      rawTotalDamage += hitDmg;
      if (rolled.isCrit) anyCrit = true;
    }
  }

  const shieldRes = absorbWithShield(defender.status, rawTotalDamage);
  const finalDamage = shieldRes.remainingDmg;

  if (finalDamage > 0) {
    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.hitsTaken += 1;
  }
  if (dealsDamage) {
    attacker.attacksMade += 1;
  }

  // 3. Danno Equilibrio / ROTTO!
  const rawPostureDmg =
    rankSpec.postureBreak > 0
      ? rankSpec.postureBreak *
        elementAdv.postureBreakMult *
        (1 + attackerSide.synergy.totals.postureBreakPct) *
        catena.postureMult
      : 0;
  const postureRes = applyPostureDamage(state, actorSide, targetSide, rawPostureDmg, events);

  // 4. Scudo, Cura, Rubavita, Stance/Counter, Taunt, Debuff
  let shieldGained = 0;
  if (rankSpec.shieldPctMaxHp && rankSpec.shieldPctMaxHp > 0) {
    shieldGained = Math.max(
      5,
      Math.round(attacker.maxHp * rankSpec.shieldPctMaxHp * catena.powerMult),
    );
    attacker.status.shield = Math.min(
      Math.round(attacker.maxHp * 0.65),
      attacker.status.shield + shieldGained,
    );
  }

  let healAmount = 0;
  if (rankSpec.healPctMaxHp && rankSpec.healPctMaxHp > 0) {
    healAmount += Math.max(
      1,
      Math.round(attacker.maxHp * rankSpec.healPctMaxHp * catena.powerMult),
    );
  }
  if (rankSpec.lifestealPct && rankSpec.lifestealPct > 0 && finalDamage > 0) {
    healAmount += Math.max(1, Math.round(finalDamage * rankSpec.lifestealPct));
  }
  if (healAmount > 0 && attacker.hp > 0) {
    const beforeHp = attacker.hp;
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmount);
    healAmount = attacker.hp - beforeHp;
  }

  if (rankSpec.counterPct && rankSpec.counterPct > 0) {
    attacker.status.counter = {
      ratio: rankSpec.counterPct,
      turns: rankSpec.counterTurns ?? 1,
    };
  }
  if (rankSpec.tauntTurns && rankSpec.tauntTurns > 0) {
    attacker.status.taunt = {
      turns: rankSpec.tauntTurns,
      reduction: TAUNT_DAMAGE_REDUCTION,
    };
  }

  if (defender.hp > 0) {
    if (rankSpec.armorBreak) {
      defender.status.armorBreak = { ...rankSpec.armorBreak };
    }
    if (rankSpec.dot) {
      const capBase = Math.min(defender.maxHp, Math.max(attacker.maxHp * 2.5, 400));
      const tickDmg = Math.max(4, Math.round(capBase * rankSpec.dot.pctMaxHp));
      if (rankSpec.dot.kind === 'bleed') {
        defender.status.bleed = { dmg: tickDmg, turns: rankSpec.dot.turns };
      } else {
        defender.status.burn = { dmg: tickDmg, turns: rankSpec.dot.turns };
      }
    }
    if (rankSpec.stun) {
      defender.status.stunned = true;
      if (targetSide === 'enemy') state.enemyTelegraph = false;
    }
  }

  // 5. Potenziamento rango carte in mano (cardRankUp)
  if (rankSpec.cardRankUp && rankSpec.cardRankUp > 0) {
    let upgraded = 0;
    for (const hCard of attackerSide.hand) {
      if (upgraded >= rankSpec.cardRankUp) break;
      if (!hCard.isUltimate && hCard.rank < 3) {
        hCard.rank = (hCard.rank + 1) as SkillRank;
        upgraded += 1;
      }
    }
    if (upgraded > 0) {
      pushEv(state, events, {
        type: 'card_rank_up',
        actor: actorSide,
        callout: `RANGO +${upgraded}!`,
        label: `${def.shortLabel} potenzia ${upgraded} ${upgraded === 1 ? 'carta' : 'carte'} in mano!`,
      });
    }
  }

  // 6. Aggiornamento Sfere Ultima
  let ultOrbDelta = 0;
  if (card.isUltimate) {
    attacker.ultOrbs = 0;
    if (rankSpec.ultOrbGain && rankSpec.ultOrbGain > 0) {
      ultOrbDelta = grantUltOrbs(state, actorSide, rankSpec.ultOrbGain, events);
    }
  } else {
    const baseOrb = card.rank === 3 ? 2 : 1;
    const totalOrbGain = baseOrb + (rankSpec.ultOrbGain ?? 0) + catena.bonusOrbs;
    ultOrbDelta = grantUltOrbs(state, actorSide, totalOrbGain, events);
  }

  // 7. Registra l'evento principale di gioco carta (con metadati completi per UI + Godot VFX)
  const callouts: string[] = [];
  if (catena.label) callouts.push(catena.label);
  if (dealsDamage && elementAdv.isAdvantage) callouts.push(elementAdv.label);
  if (postureRes.brokePosture) callouts.push('ROTTO!');
  if (shieldGained > 0) callouts.push(`Scudo +${shieldGained}`);
  if (healAmount > 0) callouts.push(`+${healAmount} HP`);
  if (cleansed) callouts.push('Purificato');

  pushEv(state, events, {
    type: 'card_play',
    actor: actorSide,
    target: targetSide,
    cardId: card.id,
    cardName: def.name,
    slot: card.slot,
    category: def.category,
    rank: card.rank,
    animationArchetype: def.animationArchetype,
    godotMoveSlot: def.godotMoveSlot,
    vfx: def.vfx,
    accentColor: def.accentColor,
    element: attacker.element,
    elementTier: dealsDamage ? elementAdv.tier : 'neutral',
    damage: finalDamage,
    hitDamages: hitDamages.length > 0 ? hitDamages : undefined,
    hits: dealsDamage ? hits : 0,
    isCrit: anyCrit,
    absorbedByShield: shieldRes.absorbed,
    postureDamage: postureRes.postureDamage,
    postureBroken: postureRes.brokePosture,
    healAmount,
    shieldGained,
    cleanse: cleansed,
    ultOrbDelta: card.isUltimate ? -MAX_ULT_ORBS : ultOrbDelta,
    ultOrbsAfter: attacker.ultOrbs,
    catenaTier: catena.tier,
    comboChainStep: catena.comboChainStep,
    ultimateOverdrive: card.isUltimate || card.rank === 3,
    callout: callouts.length > 0 ? callouts.join(' · ') : undefined,
    label: `${attacker.name} gioca ${def.name} ${card.isUltimate ? '[ULTIMA]' : `★${card.rank}`}${finalDamage > 0 ? ` · ${finalDamage} danni` : ''}${callouts.length > 0 ? ` · ${callouts.join(' · ')}` : ''}`,
  });

  // 8. Contrattacco da Stance/Counter del difensore se ancora vivo e non stordito/rotto
  if (
    rawTotalDamage > 0 &&
    defender.hp > 0 &&
    defender.staggeredTurns === 0 &&
    !rankSpec.stun &&
    defender.status.counter
  ) {
    const counterRaw = Math.max(
      3,
      Math.floor(effDefender.attack * defender.status.counter.ratio - effAttacker.defense * 0.35),
    );
    const counterShielded = absorbWithShield(attacker.status, counterRaw);
    if (counterShielded.remainingDmg > 0) {
      attacker.hp = Math.max(0, attacker.hp - counterShielded.remainingDmg);
      attacker.hitsTaken += 1;
    }
    const counterPosture = applyPostureDamage(state, targetSide, actorSide, 10, events);
    pushEv(state, events, {
      type: 'counter_attack',
      actor: targetSide,
      target: actorSide,
      damage: counterShielded.remainingDmg,
      absorbedByShield: counterShielded.absorbed,
      postureDamage: counterPosture.postureDamage,
      postureBroken: counterPosture.brokePosture,
      element: defender.element,
      callout: 'CONTRATTACCO!',
      label: `${defender.name} contrattacca dalla Stance · ${counterShielded.remainingDmg} danni!`,
    });
  }

  // 9. Aggiorna catena turno & barra Assist
  state.turnChain.playedSlots.push(card.slot);
  state.turnChain.playedCategories.push(def.category);
  state.turnChain.cardsPlayedCount += 1;
  if (catena.tier === 'catena_x3' && defender.staggeredTurns > 0) {
    state.turnChain.staggerPunished = true;
  }
  attackerSide.assistGauge = Math.min(ASSIST_GAUGE_MAX, attackerSide.assistGauge + 1);

  // 10. Esce da limbo: Ultima -> exhaustPile, carta normale -> discardPile (resettata a ★1)
  const limboIdx = attackerSide.limbo.findIndex((c) => c.id === card.id);
  if (limboIdx >= 0) attackerSide.limbo.splice(limboIdx, 1);

  if (card.isUltimate) {
    attackerSide.exhaustPile.push(card);
  } else {
    card.rank = 1;
    card.mergedFromIds = undefined;
    attackerSide.discardPile.push(card);
  }

  // 11. Nessuna fusione automatica da gap: le fusioni avvengono solo su scelta diretta del giocatore
  ensureUltimateCardInHand(state, actorSide, events);

  // 12. Verifica KO / Staffetta / Esito scontro
  resolveKoOrVictory(state, events);
  return true;
}

// ============================================================================
// API Pubblica di Esecuzione Azioni, Coda, Cambio Turno & Tag-Assist
// ============================================================================

/** Esegue immediatamente una singola azione (play_card, merge_cards o slide_card) senza passare dalla coda. */
export function executeCardActionNow(
  prev: CardCombatState,
  action: QueuedCardAction,
  options: { autoEndTurn?: boolean } = {},
): { state: CardCombatState; events: CardCombatEvent[]; executed: boolean; turnCompleted: boolean } {
  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];

  if (state.over) {
    return { state, events, executed: false, turnCompleted: false };
  }

  state.queue = [];
  const executed =
    action.type === 'merge_cards'
      ? executeDirectMergeInPlace(state, action.sourceCardId, action.targetCardId, events).merged
      : action.type === 'slide_card'
        ? executeSlideInPlace(state, action.fromIndex, action.toIndex, events)
        : executePlayCardInPlace(state, action.cardId, events);

  if (!executed) {
    return { state: prev, events: [], executed: false, turnCompleted: false };
  }

  let turnCompleted = false;
  if (!state.over && options.autoEndTurn && state.actionsRemaining <= 0) {
    const ended = endActiveTurnInternal(state, events);
    turnCompleted = ended;
  }

  return { state, events, executed: true, turnCompleted };
}

/** Esegue UN passo dalla testa della coda (ideale per animazioni sequenziali in Battle.tsx / Godot). */
export function executeQueuedActionStep(
  prev: CardCombatState,
  options: { autoEndTurnWhenEmpty?: boolean } = {},
): {
  state: CardCombatState;
  events: CardCombatEvent[];
  executed: boolean;
  queueRemaining: number;
  turnCompleted: boolean;
} {
  if (prev.over || prev.queue.length === 0) {
    return {
      state: prev,
      events: [],
      executed: false,
      queueRemaining: prev.queue.length,
      turnCompleted: false,
    };
  }

  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];
  const nextAction = state.queue.shift()!;

  const executed =
    nextAction.type === 'merge_cards'
      ? executeDirectMergeInPlace(state, nextAction.sourceCardId, nextAction.targetCardId, events).merged
      : nextAction.type === 'slide_card'
        ? executeSlideInPlace(state, nextAction.fromIndex, nextAction.toIndex, events)
        : executePlayCardInPlace(state, nextAction.cardId, events);

  if (!executed) {
    state.queue = [];
    return {
      state,
      events,
      executed: false,
      queueRemaining: 0,
      turnCompleted: false,
    };
  }

  let turnCompleted = false;
  if (
    !state.over &&
    options.autoEndTurnWhenEmpty &&
    state.queue.length === 0 &&
    state.actionsRemaining <= 0
  ) {
    turnCompleted = endActiveTurnInternal(state, events);
  }

  return {
    state,
    events,
    executed: true,
    queueRemaining: state.queue.length,
    turnCompleted,
  };
}

/** Esegue l'intera coda sequenzialmente (o tutte le azioni passate) fino a svuotamento o fine scontro. */
export function executeActionQueue(
  prev: CardCombatState,
  options: { autoEndTurn?: boolean; forceEndTurn?: boolean } = { autoEndTurn: true },
): {
  state: CardCombatState;
  events: CardCombatEvent[];
  executedCount: number;
  turnCompleted: boolean;
} {
  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];
  let executedCount = 0;

  while (!state.over && state.queue.length > 0 && state.actionsRemaining > 0) {
    const nextAction = state.queue.shift()!;
    const ok =
      nextAction.type === 'merge_cards'
        ? executeDirectMergeInPlace(state, nextAction.sourceCardId, nextAction.targetCardId, events).merged
        : nextAction.type === 'slide_card'
          ? executeSlideInPlace(state, nextAction.fromIndex, nextAction.toIndex, events)
          : executePlayCardInPlace(state, nextAction.cardId, events);
    if (!ok) {
      state.queue = [];
      break;
    }
    executedCount += 1;
  }

  let turnCompleted = false;
  const activeHandEmpty = getSide(state, state.activeSide).hand.length === 0;
  const shouldEnd =
    Boolean(options.forceEndTurn) ||
    (Boolean(options.autoEndTurn) && (state.actionsRemaining <= 0 || activeHandEmpty));
  if (!state.over && shouldEnd) {
    turnCompleted = endActiveTurnInternal(state, events);
  }

  return { state, events, executedCount, turnCompleted };
}

function endActiveTurnInternal(state: CardCombatState, events: CardCombatEvent[]): boolean {
  if (state.over) return false;

  // Se il lato uscente stava scontando il turno ROTTO! (azioni = 0), ora recupera l'Equilibrio!
  const outgoingSide = getSide(state, state.activeSide);
  if (outgoingSide.active.staggeredTurns > 0 && state.actionsRemaining === 0) {
    outgoingSide.active.staggeredTurns = Math.max(0, outgoingSide.active.staggeredTurns - 1);
    if (outgoingSide.active.staggeredTurns === 0) {
      outgoingSide.active.posture = outgoingSide.active.maxPosture;
    }
  }

  const nextSide = otherSide(state.activeSide);
  state.activeSide = nextSide;
  state.turn += 1;
  state.completedTurnActions = [];
  state.queue = [];
  state.turnChain = createEmptyTurnChain();

  const nextSideState = getSide(state, nextSide);
  const nextActive = nextSideState.active;

  // 1. Risolve status inizio turno (Sanguinamento, Ustione, durata buff/debuff, Stordimento)
  const tick = resolveTurnStartStatus(nextActive.status, nextActive.hp);
  nextActive.hp = tick.hpAfter;
  if (tick.dotDamage > 0 || tick.stunned) {
    pushEv(state, events, {
      type: 'status_tick',
      actor: nextSide,
      damage: tick.dotDamage,
      callout: tick.callouts.join(' · '),
      label: `${nextActive.name}: ${tick.callouts.join(' · ')}`,
    });
  }

  if (resolveKoOrVictory(state, events)) {
    return true;
  }

  // 2. Ricarica mano fino a HAND_CAP (6) + fusioni automatiche
  refillHandToCap(state, nextSide, events);

  // 3. Budget azioni del nuovo turno
  const budget = getActionBudget(countLivingFighters(nextSideState));
  state.actionBudget = budget;

  // 4. Controlla stato ROTTO! (Stagger) o Stordito: annulla il turno (recupera Equilibrio a fine turno saltato)
  if (nextActive.staggeredTurns > 0) {
    state.actionsRemaining = 0;
    pushEv(state, events, {
      type: 'stagger_skip',
      actor: nextSide,
      postureBroken: true,
      callout: 'ROTTO! TURNO SALTATO',
      label: `${nextActive.name} è ROTTO! Perde il turno e poi recupera l’Equilibrio.`,
    });
    return true;
  }

  if (tick.stunned) {
    state.actionsRemaining = 0;
    pushEv(state, events, {
      type: 'stun_skip',
      actor: nextSide,
      callout: 'STORDITO!',
      label: `${nextActive.name} è stordito e salta il turno!`,
    });
    return true;
  }

  state.actionsRemaining = budget;
  pushEv(state, events, {
    type: 'turn_start',
    actor: nextSide,
    label: `Turno ${state.turn} · Tocca a ${nextActive.name} (${budget} azioni).`,
  });
  return true;
}

/** Termina il turno attivo, passa all'avversario, risolve status inizio turno e ricarica la mano. */
export function endActiveTurn(prev: CardCombatState): {
  state: CardCombatState;
  events: CardCombatEvent[];
} {
  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];
  endActiveTurnInternal(state, events);
  return { state, events };
}

// ============================================================================
// ATTACCO LEGATO! (Tag-Assist dalla panchina — azione bonus gratuita!)
// ============================================================================

export function pickBestAssistBenchIndex(
  state: CardCombatState,
  side: Side = state.activeSide,
): number | null {
  const sideState = getSide(state, side);
  const defender = getSide(state, otherSide(side)).active;
  let bestIdx: number | null = null;
  let bestScore = -1;

  for (let i = 0; i < sideState.bench.length; i++) {
    const ally = sideState.bench[i];
    if (ally.hp <= 0) continue;
    const bond = getTagAssistBonus(sideState.active.name, ally.name);
    const adv = getElementAdvantage(ally.element, defender.element);
    const score =
      (bond.isLinked ? 1000 : 0) +
      adv.damageMult * 200 +
      ally.baseStats.attack;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function canTriggerTagAssist(
  state: CardCombatState,
  side: Side = state.activeSide,
  benchIndex?: number,
): boolean {
  if (state.over || side !== state.activeSide) return false;
  const sideState = getSide(state, side);
  if (sideState.assistGauge < ASSIST_GAUGE_MAX) return false;
  if (benchIndex !== undefined) {
    return (
      Number.isInteger(benchIndex) &&
      benchIndex >= 0 &&
      benchIndex < sideState.bench.length &&
      sideState.bench[benchIndex].hp > 0
    );
  }
  return sideState.bench.some((b) => b.hp > 0);
}

/**
 * Attiva il Tag-Assist gratuito dalla panchina ('ATTACCO LEGATO!' se c'è un Legame attivo).
 * Non consuma actionsRemaining!
 */
export function triggerTagAssist(
  prev: CardCombatState,
  benchIndex?: number,
): { state: CardCombatState; events: CardCombatEvent[]; triggered: boolean } {
  const actorSide = prev.activeSide;
  const targetSide = otherSide(actorSide);
  const chosenIdx = benchIndex ?? pickBestAssistBenchIndex(prev, actorSide);
  if (chosenIdx === null || !canTriggerTagAssist(prev, actorSide, chosenIdx)) {
    return { state: prev, events: [], triggered: false };
  }

  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];
  const attackerSide = getSide(state, actorSide);
  const defenderSide = getSide(state, targetSide);
  const active = attackerSide.active;
  const ally = attackerSide.bench[chosenIdx];
  const defender = defenderSide.active;

  const bond = getTagAssistBonus(active.name, ally.name);
  const elementAdv = getElementAdvantage(ally.element, defender.element);
  const effAlly = computeEffectiveFighterStats(ally, attackerSide.synergy);
  const effDef = computeEffectiveFighterStats(defender, defenderSide.synergy);

  const rolled = calcDamage(
    effAlly.attack,
    effDef.defense,
    () => nextStateRng(state),
    bond.isLinked, // Attacco Legato premia con colpo critico scenografico!
    effAlly.critChance,
  );

  const dmgMult =
    ASSIST_BASE_DAMAGE_MULT *
    bond.damageMultiplier *
    (1 + attackerSide.synergy.totals.assistDamagePct) *
    elementAdv.damageMult *
    (defender.staggeredTurns > 0 ? POSTURE_BREAK_DAMAGE_MULT : 1);

  const rawDamage = Math.max(4, Math.round(rolled.dmg * dmgMult));
  const shieldRes = absorbWithShield(defender.status, rawDamage);
  const finalDamage = shieldRes.remainingDmg;

  if (finalDamage > 0) {
    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.hitsTaken += 1;
  }

  const rawPosture =
    (ASSIST_BASE_POSTURE_BREAK +
      bond.extraPostureBreak +
      attackerSide.synergy.totals.assistPostureBonus) *
    elementAdv.postureBreakMult *
    (1 + attackerSide.synergy.totals.postureBreakPct);
  const postureRes = applyPostureDamage(state, actorSide, targetSide, rawPosture, events);

  const totalOrbGain =
    bond.ultOrbGain + (bond.isLinked ? attackerSide.synergy.totals.assistUltOrbBonus : 0);
  const actualOrbGain = grantUltOrbs(state, actorSide, totalOrbGain, events);

  attackerSide.assistGauge = 0;

  pushEv(state, events, {
    type: 'tag_assist',
    actor: actorSide,
    target: targetSide,
    tagAssist: true,
    allyName: ally.name,
    bonded: bond.isLinked,
    bondName: bond.bondName,
    element: ally.element,
    elementTier: elementAdv.tier,
    damage: finalDamage,
    hitDamages: [finalDamage],
    hits: 1,
    isCrit: rolled.isCrit,
    absorbedByShield: shieldRes.absorbed,
    postureDamage: postureRes.postureDamage,
    postureBroken: postureRes.brokePosture,
    ultOrbDelta: actualOrbGain,
    ultOrbsAfter: active.ultOrbs,
    callout: bond.callout,
    label: `${bond.callout} ${ally.name} irrompe al fianco di ${active.name} · ${finalDamage} danni${bond.isLinked ? ` (${bond.bondName ?? 'Legame'} · +${actualOrbGain} Sfera)` : ''}!`,
  });

  resolveKoOrVictory(state, events);
  return { state, events, triggered: true };
}

/** Cambio volontario con un Amico vivo in panchina (costa 1 azione salvo `freeSwitch: true`). */
export function switchActiveFighter(
  prev: CardCombatState,
  benchIndex: number,
  options: { freeSwitch?: boolean } = {},
): { state: CardCombatState; events: CardCombatEvent[]; switched: boolean } {
  const side = prev.activeSide;
  const sideStatePrev = getSide(prev, side);
  if (prev.over) return { state: prev, events: [], switched: false };
  if (!options.freeSwitch && prev.actionsRemaining <= 0) {
    return { state: prev, events: [], switched: false };
  }
  if (!Number.isInteger(benchIndex) || benchIndex < 0 || benchIndex >= sideStatePrev.bench.length) {
    return { state: prev, events: [], switched: false };
  }
  if (sideStatePrev.bench[benchIndex].hp <= 0) {
    return { state: prev, events: [], switched: false };
  }

  const state = cloneState(prev);
  const events: CardCombatEvent[] = [];
  const sideState = getSide(state, side);
  const outgoing = sideState.active;
  const incoming = sideState.bench[benchIndex];

  saveActiveDeckToBenchMap(sideState);
  sideState.bench[benchIndex] = outgoing;
  sideState.active = incoming;
  sideState.tagIns += 1;
  state.queue = [];

  if (!options.freeSwitch) {
    state.actionsRemaining = Math.max(0, state.actionsRemaining - 1);
  }

  loadOrCreateDeckForActive(state, side, incoming.name);
  refillHandToCap(state, side, events);

  pushEv(state, events, {
    type: 'switch_fighter',
    actor: side,
    allyName: incoming.name,
    element: incoming.element,
    label: `Cambio tattico! ${outgoing.name} lascia il campo a ${incoming.name}!`,
  });

  return { state, events, switched: true };
}

// ============================================================================
// Motore Trigger con limite profondità (invariante card-game skill)
// ============================================================================

export interface TriggerEffectNode {
  id: string;
  label: string;
  run: (push: (next: TriggerEffectNode) => void) => void;
}

/** Risolve una coda di trigger con limite MAX_TRIGGER_DEPTH per impedire loop infiniti (A <-> B). */
export function resolveTriggerQueueWithCap(
  initial: readonly TriggerEffectNode[],
  maxDepth = MAX_TRIGGER_DEPTH,
): { executed: number; capped: boolean; logs: string[] } {
  const queue: TriggerEffectNode[] = [...initial];
  const logs: string[] = [];
  let executed = 0;
  let capped = false;

  while (queue.length > 0) {
    if (executed >= maxDepth) {
      capped = true;
      logs.push(`Trigger loop fermato al limite di sicurezza (${maxDepth}).`);
      queue.length = 0;
      break;
    }
    const node = queue.shift()!;
    executed += 1;
    logs.push(node.label);
    node.run((next) => {
      queue.push(next);
    });
  }

  return { executed, capped, logs };
}

// ============================================================================
// IA Tattica Auto-Battle (`chooseAutoTurnActions` & `runAutoTurn`)
// ============================================================================

function findBestDirectMerge(
  state: CardCombatState,
  side: Side,
): { sourceCardId: string; targetCardId: string; targetRank: SkillRank } | null {
  const hand = getSide(state, side).hand;
  if (hand.length < 2 || state.actionsRemaining < 2) return null;

  let best: { sourceCardId: string; targetCardId: string; targetRank: SkillRank; score: number } | null = null;

  for (let i = 0; i < hand.length; i++) {
    for (let j = i + 1; j < hand.length; j++) {
      if (!canCardsMerge(hand[i], hand[j])) continue;
      const targetRank = (hand[i].rank + 1) as SkillRank;
      const def = getSkillCardBySlot(hand[i].ownerName, hand[i].slot);
      const unlocksUlt = getSide(state, side).active.ultOrbs + 1 >= MAX_ULT_ORBS;
      const score = (targetRank === 3 ? 320 : 140) + (def.category === 'attack' ? 35 : 15) + (unlocksUlt ? 160 : 0);
      if (!best || score > best.score) {
        best = { sourceCardId: hand[i].id, targetCardId: hand[j].id, targetRank, score };
      }
    }
  }

  return best ? { sourceCardId: best.sourceCardId, targetCardId: best.targetCardId, targetRank: best.targetRank } : null;
}

function scoreActionSequence(
  state: CardCombatState,
  seq: readonly QueuedCardAction[],
  side: Side,
): number {
  const preview = previewComboQueue(state, seq, side);
  if (!preview.valid || preview.steps.length === 0) return -Infinity;

  const attacker = getSide(state, side).active;
  const defender = getSide(state, otherSide(side)).active;
  const hpRatio = attacker.maxHp > 0 ? attacker.hp / attacker.maxHp : 1;

  let score = 0;

  // 1. Chiusura letale (massima priorità)
  if (preview.totalProjectedDamage >= defender.hp) {
    score += 10_000 - seq.length * 10;
  }

  // 2. Danno e rottura equilibrio
  score += preview.totalProjectedDamage * 2.2;
  score += preview.totalProjectedPostureBreak * 1.4;
  if (preview.willTriggerPostureBreak) {
    score += 240;
  }

  // 3. Catena Amici (premia sequenze Stance/Support -> Attack o Attack A -> Attack B)
  if (preview.highestCatenaTier === 'catena_x3') score += 220;
  else if (preview.highestCatenaTier === 'catena_x2') score += 110;

  // 4. Sfere Ultima & sblocco carta dorata
  score += preview.totalProjectedOrbGain * 35;
  if (preview.willUnlockUltimate) score += 150;

  // 5. Dettaglio per singolo passo
  for (let i = 0; i < preview.steps.length; i++) {
    const step = preview.steps[i];
    if (step.action.type === 'slide_card' || step.action.type === 'merge_cards') {
      score += step.willMergeCount * 85;
      continue;
    }
    const card = step.card;
    const def = step.definition;
    if (!card || !def) continue;
    const rankSpec = def.ranks[card.rank];

    if (card.isUltimate) {
      // L'Ultima brilla ancora di più su nemico ROTTO! o come passo 2/3 in Catena
      score += 260 + (i > 0 ? 55 : 0) + (defender.staggeredTurns > 0 ? 120 : 0);
    }

    // Premia Stance / Buff / Armor Break come passo iniziale prima di un attacco
    if (i === 0 && preview.steps.length > 1) {
      if (rankSpec.atkBuffPct || rankSpec.armorBreak || def.category === 'stance' || def.category === 'support') {
        score += 75;
      }
      if (step.willBreakPosture) {
        score += 180; // Rompere al passo 1 per punire al passo 2!
      }
    }

    // Sopravvivenza se HP sotto il 50%
    if (hpRatio < 0.5) {
      score += step.projectedHeal * 2.6 + step.projectedShield * 2.1;
      if (rankSpec.counterPct || rankSpec.tauntTurns) score += 70;
    } else {
      score += step.projectedHeal * 0.6 + step.projectedShield * 0.9;
    }

    // Purifica se afflitto da DoT/ArmorBreak
    if (
      rankSpec.cleanse &&
      (attacker.status.bleed || attacker.status.burn || attacker.status.armorBreak)
    ) {
      score += 95;
    }

    // Fusione da gap bonus
    score += step.willMergeCount * 40;
    // Rango alto
    score += (card.rank - 1) * 35;
  }

  return score;
}

/**
 * IA tattica deterministica per Auto-Battle, nemici PvE e timeout PvP:
 * sa fondere in ★2/★3, attivare Catena Amici (Stance/Buff -> Attacco),
 * rompere Equilibrio basso, attivare Attacco Legato e scatenare l'Ultima.
 */
export function chooseAutoTurnActions(
  state: CardCombatState,
  side: Side = state.activeSide,
): AutoTurnPlan {
  if (state.over || side !== state.activeSide || state.actionsRemaining <= 0) {
    return {
      triggerTagAssist: false,
      tagAssistBenchIndex: null,
      actions: [],
      rationale: 'Nessuna azione disponibile.',
    };
  }

  const assistIdx = canTriggerTagAssist(state, side) ? pickBestAssistBenchIndex(state, side) : null;
  const triggerAssist = assistIdx !== null;

  const sideState = getSide(state, side);
  const hand = sideState.hand;
  const budget = state.actionsRemaining;

  if (hand.length === 0) {
    return {
      triggerTagAssist: triggerAssist,
      tagAssistBenchIndex: assistIdx,
      actions: [],
      rationale: triggerAssist ? 'Attacco Legato dalla panchina.' : 'Mano vuota.',
    };
  }

  const candidates: Array<{ actions: QueuedCardAction[]; label: string }> = [];

  // Candidato 1: Fusione diretta di due carte identiche + gioco della carta potenziata
  const directMerge = findBestDirectMerge(state, side);
  if (directMerge && budget >= 2) {
    const mergeAction: QueuedCardAction = {
      type: 'merge_cards',
      sourceCardId: directMerge.sourceCardId,
      targetCardId: directMerge.targetCardId,
    };
    const afterMergePreview = previewComboQueue(state, [mergeAction], side);
    // Sceglie la carta migliore dopo la fusione (preferendo la nuova ★3/★2 o l'Ultima)
    const sortedAfter = [...afterMergePreview.projectedHand].sort((a, b) => {
      if (a.isUltimate !== b.isUltimate) return a.isUltimate ? -1 : 1;
      return b.rank - a.rank;
    });
    for (const followCard of sortedAfter.slice(0, 3)) {
      const seq: QueuedCardAction[] = [mergeAction, { type: 'play_card', cardId: followCard.id }];
      if (budget >= 3) {
        const third = sortedAfter.find((c) => c.id !== followCard.id);
        if (third) seq.push({ type: 'play_card', cardId: third.id });
      }
      candidates.push({ actions: seq, label: 'Fusione Diretta + Catena' });
    }
  }

  // Candidato 2: Tutte le combinazioni ordinate di 1..budget carte giocabili (mano max 6 -> max 120 permutazioni)
  const playable = hand.filter(
    (c) => !c.isUltimate || sideState.active.ultOrbs >= MAX_ULT_ORBS,
  );

  if (budget === 1 || playable.length === 1) {
    for (const c1 of playable) {
      candidates.push({ actions: [{ type: 'play_card', cardId: c1.id }], label: 'Giocata singola' });
    }
  } else if (budget === 2 || playable.length === 2) {
    for (let i = 0; i < playable.length; i++) {
      for (let j = 0; j < playable.length; j++) {
        if (i === j) continue;
        candidates.push({
          actions: [
            { type: 'play_card', cardId: playable[i].id },
            { type: 'play_card', cardId: playable[j].id },
          ],
          label: 'Combo 2 carte',
        });
      }
    }
  } else {
    // Budget 3 (solo / ultimo superstite): valuta le sequenze migliori a 3 carte
    for (let i = 0; i < playable.length; i++) {
      for (let j = 0; j < playable.length; j++) {
        if (j === i) continue;
        for (let k = 0; k < playable.length; k++) {
          if (k === i || k === j) continue;
          candidates.push({
            actions: [
              { type: 'play_card', cardId: playable[i].id },
              { type: 'play_card', cardId: playable[j].id },
              { type: 'play_card', cardId: playable[k].id },
            ],
            label: 'Catena x3 Solo',
          });
        }
      }
    }
  }

  let bestSeq: QueuedCardAction[] = [];
  let bestScore = -Infinity;
  let bestRationale = 'Nessuna sequenza valida.';

  for (const cand of candidates) {
    const score = scoreActionSequence(state, cand.actions, side);
    if (score > bestScore) {
      bestScore = score;
      bestSeq = cand.actions;
      bestRationale = cand.label;
    }
  }

  return {
    triggerTagAssist: triggerAssist,
    tagAssistBenchIndex: assistIdx,
    actions: bestSeq,
    rationale: triggerAssist ? `Attacco Legato + ${bestRationale}` : bestRationale,
  };
}

/** Esegue un intero turno automatico del lato attivo (Tag-Assist + azioni AI + chiusura turno). */
export function runAutoTurn(prev: CardCombatState): {
  state: CardCombatState;
  events: CardCombatEvent[];
  plan: AutoTurnPlan;
} {
  let state = cloneState(prev);
  const events: CardCombatEvent[] = [];

  if (state.over) {
    return {
      state,
      events,
      plan: { triggerTagAssist: false, tagAssistBenchIndex: null, actions: [], rationale: 'Scontro terminato.' },
    };
  }

  // Se il combattente attivo ha 0 azioni (stordito o ROTTO!), chiude subito il turno passando il controllo
  if (state.actionsRemaining <= 0) {
    endActiveTurnInternal(state, events);
    return {
      state,
      events,
      plan: { triggerTagAssist: false, tagAssistBenchIndex: null, actions: [], rationale: 'Turno saltato.' },
    };
  }

  const plan = chooseAutoTurnActions(state, state.activeSide);

  if (plan.triggerTagAssist && plan.tagAssistBenchIndex !== null) {
    const assistRes = triggerTagAssist(state, plan.tagAssistBenchIndex);
    state = assistRes.state;
    events.push(...assistRes.events);
  }

  if (!state.over) {
    state.queue = [...plan.actions];
    const execRes = executeActionQueue(state, { autoEndTurn: true, forceEndTurn: true });
    state = execRes.state;
    events.push(...execRes.events);
  }

  return { state, events, plan };
}

// ============================================================================
// Helper di sincronizzazione PvE (engine.ts) & PvP (multiplayer/service.ts)
// ============================================================================

/** Costruisce una vista serializzabile e sicura (non espone la mano nascosta avversaria in PvP). */
export function buildPublicCardHandView(
  state: CardCombatState,
  viewerSide: Side,
): PublicCardCombatView {
  const my = getSide(state, viewerSide);
  const opp = getSide(state, otherSide(viewerSide));
  const isMyTurn = state.activeSide === viewerSide && !state.over;

  const queuedCardPositions = new Map<string, number>();
  if (isMyTurn) {
    state.queue.forEach((a, idx) => {
      if (a.type === 'play_card') queuedCardPositions.set(a.cardId, idx);
    });
  }

  const hand: EnrichedHandCard[] = my.hand.map((instance, handIndex) => {
    const definition = getSkillCardBySlot(instance.ownerName, instance.slot);
    const mergePartnerIds = my.hand
      .filter((other) => canCardsMerge(instance, other))
      .map((other) => other.id);
    return {
      instance: { ...instance },
      definition,
      rankSpec: definition.ranks[instance.rank],
      element: my.active.element,
      handIndex,
      queuedIndex: queuedCardPositions.get(instance.id) ?? null,
      canMergeLeft: handIndex > 0 && canCardsMerge(my.hand[handIndex - 1], instance),
      canMergeRight: handIndex < my.hand.length - 1 && canCardsMerge(instance, my.hand[handIndex + 1]),
      mergePartnerIds,
    };
  });

  const bestAssistIdx = pickBestAssistBenchIndex(state, viewerSide);
  const tagAssistPreview =
    bestAssistIdx !== null ? getTagAssistBonus(my.active.name, my.bench[bestAssistIdx].name) : null;

  return {
    viewerSide,
    turn: state.turn,
    activeSide: state.activeSide,
    isMyTurn,
    actionBudget: state.actionBudget,
    actionsRemaining: isMyTurn ? state.actionsRemaining : 0,
    completedTurnActions: isMyTurn ? state.completedTurnActions.map((a) => ({ ...a })) : [],
    over: state.over,
    winner: state.winner,
    hand,
    queue: isMyTurn ? [...state.queue] : [],
    comboPreview: isMyTurn ? previewComboQueue(state, state.queue, viewerSide) : previewComboQueue(state, [], viewerSide),
    mySide: {
      activeName: my.active.name,
      element: my.active.element,
      hp: my.active.hp,
      maxHp: my.active.maxHp,
      posture: my.active.posture,
      maxPosture: my.active.maxPosture,
      staggeredTurns: my.active.staggeredTurns,
      ultOrbs: my.active.ultOrbs,
      maxUltOrbs: MAX_ULT_ORBS,
      assistGauge: my.assistGauge,
      assistGaugeMax: ASSIST_GAUGE_MAX,
      canTagAssist: canTriggerTagAssist(state, viewerSide),
      tagAssistPreview,
      stanceActive: Boolean(my.active.status.counter || my.active.status.taunt),
      statusIcons: compactStatusIcons(my.active.status),
      synergy: my.synergy,
      bench: my.bench.map((b, benchIndex) => ({
        benchIndex,
        name: b.name,
        element: b.element,
        hp: b.hp,
        maxHp: b.maxHp,
        posture: b.posture,
        maxPosture: b.maxPosture,
        ultOrbs: b.ultOrbs,
        tagAssist: getTagAssistBonus(my.active.name, b.name),
      })),
    },
    opponentSide: {
      activeName: opp.active.name,
      element: opp.active.element,
      hp: opp.active.hp,
      maxHp: opp.active.maxHp,
      posture: opp.active.posture,
      maxPosture: opp.active.maxPosture,
      staggeredTurns: opp.active.staggeredTurns,
      ultOrbs: opp.active.ultOrbs,
      maxUltOrbs: MAX_ULT_ORBS,
      assistGauge: opp.assistGauge,
      assistGaugeMax: ASSIST_GAUGE_MAX,
      handCount: opp.hand.length,
      stanceActive: Boolean(opp.active.status.counter || opp.active.status.taunt),
      statusIcons: compactStatusIcons(opp.active.status),
      synergy: opp.synergy,
      bench: opp.bench.map((b, benchIndex) => ({
        benchIndex,
        name: b.name,
        element: b.element,
        hp: b.hp,
        maxHp: b.maxHp,
      })),
    },
  };
}

/** Crea uno stato Card-Combo partendo direttamente da un `CombatEngineState` (PvE o Multiplayer PvP). */
export function createCardCombatFromEngine(
  engine: CombatEngineState,
  mode: CardCombatMode = 'pvp',
): { state: CardCombatState; events: CardCombatEvent[] } {
  const playerSquad: CardFighterInit[] = [
    {
      name: engine.player.name,
      level: engine.player.level,
      stats: { ...engine.player.baseStats, health: engine.player.maxHp },
      hp: engine.player.hp,
    },
    ...engine.playerBench.map((spec, idx) => {
      const saved = engine.playerBenchStates?.[idx];
      return {
        name: spec.name,
        level: saved?.level ?? spec.level ?? 1,
        stats: { ...(saved?.baseStats ?? spec.stats), health: saved?.maxHp ?? spec.stats.health },
        hp: saved?.hp ?? spec.stats.health,
      };
    }),
  ];

  const enemySquad: CardFighterInit[] = [
    {
      name: engine.enemy.name,
      level: engine.enemy.level,
      stats: { ...engine.enemy.baseStats, health: engine.enemy.maxHp },
      hp: engine.enemy.hp,
      isBoss: engine.isBoss,
    },
    ...engine.enemyBench.map((spec, idx) => {
      const saved = engine.enemyBenchStates?.[idx];
      return {
        name: spec.name,
        level: saved?.level ?? spec.level ?? 1,
        stats: { ...(saved?.baseStats ?? spec.stats), health: saved?.maxHp ?? spec.stats.health },
        hp: saved?.hp ?? spec.stats.health,
      };
    }),
  ];

  return createCardCombatState({
    seed: engine.seed,
    zoneId: engine.zoneId,
    firstSide: engine.activeSide,
    mode,
    isBoss: engine.isBoss,
    playerSquad,
    enemySquad,
  });
}

/**
 * Sincronizza HP, status e statistiche da uno stato esterno (es. passive di Battle.tsx o engine.ts)
 * dentro lo stato Card-Combo senza alterare mano, mazzo o Sfere.
 */
export function syncCardCombatFromExternal(
  prev: CardCombatState,
  patch: {
    playerHp?: number;
    playerMaxHp?: number;
    playerStats?: Partial<PlayerBattleStats>;
    enemyHp?: number;
    enemyMaxHp?: number;
    enemyStats?: Partial<PlayerBattleStats>;
    enemyTelegraph?: boolean;
  },
): CardCombatState {
  const state = cloneState(prev);
  if (patch.playerMaxHp !== undefined && patch.playerMaxHp > 0) {
    state.player.active.maxHp = Math.round(patch.playerMaxHp);
    state.player.active.baseStats.health = state.player.active.maxHp;
  }
  if (patch.playerHp !== undefined) {
    state.player.active.hp = Math.max(0, Math.min(state.player.active.maxHp, Math.round(patch.playerHp)));
  }
  if (patch.playerStats) {
    state.player.active.baseStats = { ...state.player.active.baseStats, ...patch.playerStats };
  }
  if (patch.enemyMaxHp !== undefined && patch.enemyMaxHp > 0) {
    state.enemy.active.maxHp = Math.round(patch.enemyMaxHp);
    state.enemy.active.baseStats.health = state.enemy.active.maxHp;
  }
  if (patch.enemyHp !== undefined) {
    state.enemy.active.hp = Math.max(0, Math.min(state.enemy.active.maxHp, Math.round(patch.enemyHp)));
  }
  if (patch.enemyStats) {
    state.enemy.active.baseStats = { ...state.enemy.active.baseStats, ...patch.enemyStats };
  }
  if (patch.enemyTelegraph !== undefined) {
    state.enemyTelegraph = patch.enemyTelegraph;
  }
  return state;
}

/** Proietta HP, scudo, status ed energia (Sfere × 20) di CardCombatState su un CombatEngineState. */
export function applyCardCombatToEngine(
  cardState: CardCombatState,
  engine: CombatEngineState,
): CombatEngineState {
  const next: CombatEngineState = structuredClone(engine);
  next.turn = cardState.turn;
  next.activeSide = cardState.activeSide;
  next.actionsRemaining = cardState.actionsRemaining;
  next.over = cardState.over;
  next.winner = cardState.winner;
  next.enemyTelegraph = cardState.enemyTelegraph;

  next.player.hp = Math.max(0, Math.min(next.player.maxHp, cardState.player.active.hp));
  next.player.active.energy = Math.min(100, cardState.player.active.ultOrbs * 20);
  next.player.active.status = cloneActiveStatus(cardState.player.active.status);
  next.player.guarding = Boolean(
    cardState.player.active.status.counter || cardState.player.active.status.taunt,
  );

  next.enemy.hp = Math.max(0, Math.min(next.enemy.maxHp, cardState.enemy.active.hp));
  next.enemy.active.energy = Math.min(100, cardState.enemy.active.ultOrbs * 20);
  next.enemy.active.status = cloneActiveStatus(cardState.enemy.active.status);
  next.enemy.guarding = Boolean(
    cardState.enemy.active.status.counter || cardState.enemy.active.status.taunt,
  );

  return next;
}

// ============================================================================
// Verifica Invarianti di Zona e Stato (usata nei test da 1.000+ turni)
// ============================================================================

export function validateCardCombatInvariants(state: CardCombatState): CardInvariantCheck {
  const errors: string[] = [];
  const seen = new Set<string>();

  const collectZone = (label: string, cards: readonly CardInstance[]) => {
    for (const c of cards) {
      if (!c.id) {
        errors.push(`${label}: istanza carta priva di ID.`);
        continue;
      }
      if (seen.has(c.id)) {
        errors.push(`ID duplicato tra zone: ${c.id} (trovato anche in ${label}).`);
      } else {
        seen.add(c.id);
      }
      if (c.rank < 1 || c.rank > 3) {
        errors.push(`${label}: rango fuori scala (${c.rank}) per ${c.id}.`);
      }
    }
  };

  for (const side of ['player', 'enemy'] as const) {
    const s = getSide(state, side);
    if (s.hand.length > HAND_CAP) {
      errors.push(`${side}: mano sopra HAND_CAP (${s.hand.length}/${HAND_CAP}).`);
    }
    if (s.limbo.length !== 0) {
      errors.push(`${side}: limbo non vuoto a riposo (${s.limbo.length}).`);
    }
    const ultInHand = s.hand.filter((c) => c.isUltimate).length;
    if (ultInHand > 1) {
      errors.push(`${side}: più di una carta ULTIMA in mano (${ultInHand}).`);
    }
    if (s.active.ultOrbs < 0 || s.active.ultOrbs > MAX_ULT_ORBS) {
      errors.push(`${side}: ultOrbs fuori scala (${s.active.ultOrbs}).`);
    }
    if (s.assistGauge < 0 || s.assistGauge > ASSIST_GAUGE_MAX) {
      errors.push(`${side}: assistGauge fuori scala (${s.assistGauge}).`);
    }
    if (s.active.posture < 0 || s.active.posture > s.active.maxPosture) {
      errors.push(`${side}: posture fuori scala (${s.active.posture}/${s.active.maxPosture}).`);
    }
    if (s.active.hp < 0 || s.active.hp > s.active.maxHp) {
      errors.push(`${side}: hp fuori scala (${s.active.hp}/${s.active.maxHp}).`);
    }

    collectZone(`${side}.drawPile`, s.drawPile);
    collectZone(`${side}.hand`, s.hand);
    collectZone(`${side}.limbo`, s.limbo);
    collectZone(`${side}.discardPile`, s.discardPile);
    collectZone(`${side}.exhaustPile`, s.exhaustPile);

    for (const [owner, deck] of Object.entries(s.savedDecks)) {
      collectZone(`${side}.saved[${owner}].drawPile`, deck.drawPile);
      collectZone(`${side}.saved[${owner}].hand`, deck.hand);
      collectZone(`${side}.saved[${owner}].limbo`, deck.limbo);
      collectZone(`${side}.saved[${owner}].discardPile`, deck.discardPile);
      collectZone(`${side}.saved[${owner}].exhaustPile`, deck.exhaustPile);
    }
  }

  if (seen.size !== state.nextCardSeq) {
    errors.push(
      `Conteggio globale ID carte non coerente: presenti ${seen.size}, creati ${state.nextCardSeq}.`,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    totalCardIds: seen.size,
    playerHandCount: state.player.hand.length,
    enemyHandCount: state.enemy.hand.length,
  };
}
