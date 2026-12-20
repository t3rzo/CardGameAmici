/**
 * Fondamenta per PvP 1v1 a turni, Ranked e Sfida Fantasma asincrona (offline-ready, server-authoritative ready).
 * Mantiene il vincolo di combattimento solo attacchi normali + passive automatiche.
 */
import { findCard, type Card } from '../data/cards';
import type { Enemy } from '../data/enemies';
import { imageUrl } from '../assets';
import { playerBattleStats, type PlayerBattleStats } from './battle';
import { cardLevelMultipliers, clampCardLevel } from './card-mastery';
import { runFullCombat, type CombatEngineState, type CombatEvent, type FighterSpec, type Side } from './engine';
import { DEFAULT_COST_CAP, validateSquad } from './squad';

export const PVP_COST_CAP = DEFAULT_COST_CAP;

export interface PvpNormalizedStats extends PlayerBattleStats {
  normalizedFromRarity: Card['rarity'];
}

/**
 * Normalizzazione PvP: porta le statistiche base dentro una curva competitiva bilanciata
 * (preserva l'identità ATK/DEF/HP/SPD e le passive senza lasciare che il solo divario di rarità decida il match).
 */
export function normalizePvpStats(card: Card, cardLevel = 1): PvpNormalizedStats {
  const base = playerBattleStats(card, undefined, 1);
  const statBudget = base.attack + base.defense + base.speed + base.health / 5;
  const targetBudget = 180;
  const scale = statBudget > 0 ? Math.min(1.25, Math.max(0.85, targetBudget / statBudget)) : 1;
  const lv = clampCardLevel(cardLevel);
  const mult = cardLevelMultipliers(lv);
  return {
    attack: Math.max(10, Math.round(base.attack * scale * mult.attack)),
    health: Math.max(120, Math.round(base.health * scale * mult.health)),
    defense: Math.max(5, Math.round(base.defense * scale * mult.defense)),
    speed: Math.max(10, Math.round(base.speed * scale)),
    critChance: base.critChance,
    normalizedFromRarity: card.rarity,
  };
}

export interface PvpMatchSetup {
  seed: number | string;
  zoneId: string;
  costCap: number;
  playerSquad: readonly string[];
  opponentSquad: readonly string[];
  normalizeStats?: boolean;
  firstSide?: Side;
}

export interface PvpReplayResult {
  valid: boolean;
  errors: string[];
  winner: 'player' | 'enemy' | 'draw' | null;
  turns: number;
  events: CombatEvent[];
  finalState?: CombatEngineState;
}

export function buildPvpFighterSpecs(
  names: readonly string[],
  normalize: boolean,
  cardLevels?: Readonly<Record<string, number>>,
): FighterSpec[] {
  return names.flatMap((name) => {
    const card = findCard(name);
    if (!card) return [];
    const level = clampCardLevel(cardLevels?.[card.name]);
    return [{
      name: card.name,
      level,
      stats: normalize ? normalizePvpStats(card, level) : playerBattleStats(card, undefined, level),
      enemyPassives: [],
    }];
  });
}

/** Verifica deterministica lato server/client di un replay 1v1 PvP o Sfida Fantasma. */
export function verifyCombatReplay(setup: PvpMatchSetup): PvpReplayResult {
  const pVal = validateSquad(setup.playerSquad, { costCap: setup.costCap });
  const oVal = validateSquad(setup.opponentSquad, { costCap: setup.costCap });
  const errors = [...pVal.errors.map((e) => `Giocatore: ${e}`), ...oVal.errors.map((e) => `Avversario: ${e}`)];
  if (!pVal.ok || !oVal.ok) {
    return { valid: false, errors, winner: null, turns: 0, events: [] };
  }

  const normalize = setup.normalizeStats ?? true;
  const pSpecs = buildPvpFighterSpecs(setup.playerSquad, normalize);
  const oSpecs = buildPvpFighterSpecs(setup.opponentSquad, normalize);
  const { state, events } = runFullCombat({
    seed: setup.seed,
    zoneId: setup.zoneId,
    player: pSpecs[0],
    playerBench: pSpecs.slice(1),
    enemy: oSpecs[0],
    enemyBench: oSpecs.slice(1),
    firstSide: setup.firstSide,
  });

  return {
    valid: state.over && state.winner !== null,
    errors: state.over ? [] : ['Lo scontro non ha raggiunto un esito entro il limite turni.'],
    winner: state.winner,
    turns: state.turn,
    events,
    finalState: state,
  };
}

/** Archetipi deterministici per la Sfida Fantasma asincrona (offline). */
export interface GhostPvpDeck {
  id: string;
  title: string;
  rating: number;
  squad: readonly string[];
  rewardFragments: number;
  rewardDust: number;
}

export const GHOST_PVP_DECKS: readonly GhostPvpDeck[] = [
  { id: 'ghost-starter', title: 'Rondine di Marzabot', rating: 1000, squad: ['Michele Castaldo', 'Antonio Marino', 'Marco Manna'], rewardFragments: 60, rewardDust: 15 },
  { id: 'ghost-napoli', title: 'Avanguardia di Napoli', rating: 1200, squad: ['Michele e Bruno', 'Antonio e Bruno', 'Marco e Bruno'], rewardFragments: 80, rewardDust: 20 },
  { id: 'ghost-tower', title: 'Custodi della Torre', rating: 1400, squad: ['Stepan Maksyimiv', 'Michele e Ugo', 'Marco Manna'], rewardFragments: 100, rewardDust: 25 },
  { id: 'ghost-ugo', title: 'Scommessa del Lungomare', rating: 1600, squad: ['Ugo e Cesarini', 'Antonio Marino', 'Stepan e Cesarini'], rewardFragments: 130, rewardDust: 35 },
];

export interface GhostFighterEnemy extends Enemy {
  portraitUrl: string;
  critChance: number;
}

export function ghostDeckById(deckId?: string): GhostPvpDeck {
  return GHOST_PVP_DECKS.find((d) => d.id === deckId) ?? GHOST_PVP_DECKS[0];
}

export function cardToGhostEnemy(cardName: string, rating: number): GhostFighterEnemy | null {
  const card = findCard(cardName);
  if (!card) return null;
  const normalized = normalizePvpStats(card);
  const lvl = Math.max(1, Math.round((rating - 800) / 30));
  return {
    nome: card.name,
    lvl,
    img: '',
    portraitUrl: imageUrl(card.name),
    critChance: normalized.critChance,
    xpDrop: 0,
    ffMin: 0,
    ffMax: 0,
    stats: {
      attack: normalized.attack,
      health: normalized.health,
      defense: normalized.defense,
      speed: normalized.speed,
    },
  };
}

export function ghostEncounterForDeck(deckId?: string): {
  deck: GhostPvpDeck;
  lead: GhostFighterEnemy;
  reserves: GhostFighterEnemy[];
} {
  const deck = ghostDeckById(deckId);
  const fighters = deck.squad
    .map((name) => cardToGhostEnemy(name, deck.rating))
    .filter((f): f is GhostFighterEnemy => f !== null);
  return {
    deck,
    lead: fighters[0],
    reserves: fighters.slice(1),
  };
}
