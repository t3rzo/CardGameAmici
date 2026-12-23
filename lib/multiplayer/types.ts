import type { ZoneTerrain, SuddenDeathModifiers } from '../game/arena-rules';
import type {
  CardCombatEvent,
  CardCombatState,
  PublicCardCombatView,
  QueuedCardAction,
} from '../game/card-combat';
import type { CombatEngineState, CombatEvent, PassiveImpactEntry, Side } from '../game/engine';
import type { PvpMatchSetup } from '../game/pvp-rules';

export type Seat = 'p1' | 'p2';
export type RoomPhase = 'lobby' | 'playing' | 'finished';

export const MULTIPLAYER_ARENAS = [
  'prova',
  'foresta',
  'città',
  'torre',
  'lungomare',
  'trono',
] as const;

export type RoomArenaId = (typeof MULTIPLAYER_ARENAS)[number];

export const DEFAULT_TURN_TIMEOUT_MS = 25_000;
export const MIN_TURN_TIMEOUT_MS = 3_000;
export const MAX_TURN_TIMEOUT_MS = 60_000;
export const ROOM_IDLE_TTL_MS = 30 * 60_000;
export const DISCONNECT_GRACE_MS = 18_000;
export const FORFEIT_DISCONNECT_MS = 60_000;
export const PRESENCE_PERSIST_INTERVAL_MS = 10_000;
export const MAX_PROCESSED_ACTION_IDS = 48;
export const MAX_LIVE_VIEW_EVENTS = 60;
export const MAX_FINISHED_VIEW_EVENTS = 240;

export interface RoomSettings {
  zoneId: RoomArenaId;
  normalizeStats: boolean;
  turnTimeoutMs: number;
  costCap: number;
}

export interface RoomPlayerRecord {
  seat: Seat;
  token: string;
  name: string;
  squad: string[];
  squadLevels?: Record<string, number>;
  ready: boolean;
  autoMode: boolean;
  connected: boolean;
  lastSeenAt: number;
  disconnectedAt: number | null;
  rematchRequested: boolean;
}

export interface MultiplayerMatchRecord {
  matchNumber: number;
  seed: string;
  firstSide: Side;
  startedAt: number;
  turnDeadlineAt: number;
  engine: CombatEngineState;
  cardCombat?: CardCombatState;
  cardEvents?: CardCombatEvent[];
  events: CombatEvent[];
  processedActionIds: string[];
  timeoutTurns: number;
  forfeitWinner: Seat | null;
  forfeitReason: 'forfeit' | 'disconnect-timeout' | null;
}

export interface RoomRecord {
  code: string;
  version: number;
  phase: RoomPhase;
  createdAt: number;
  updatedAt: number;
  expiresAt: number;
  settings: RoomSettings;
  players: {
    p1: RoomPlayerRecord;
    p2: RoomPlayerRecord | null;
  };
  match: MultiplayerMatchRecord | null;
}

export interface FighterPassivePip {
  label: string;
  state: 'ready' | 'active' | 'spent';
}

export type FighterVisualForm = 'base' | 'ssj3' | 'canine' | 'jackpot' | 'domain' | 'rage';

export interface BenchFighterPreview {
  benchIndex: number;
  name: string;
  hp: number;
  maxHp: number;
  form: FighterVisualForm;
}

export interface PublicFighterView {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  critChance: number;
  attacksMade: number;
  hitsTaken: number;
  guarding: boolean;
  guardCooldown: number;
  energy: number;
  skillCooldown: number;
  shield: number;
  stunned: boolean;
  statusIcons: Array<{ id: string; icon: string; value?: string; tone: string }>;
  bench: string[];
  benchDetails: BenchFighterPreview[];
  tagIns: number;
  form: FighterVisualForm;
  pips: FighterPassivePip[];
}

export interface PublicPlayerView {
  seat: Seat;
  name: string;
  squad: string[];
  squadCost: number;
  squadCount: number;
  squadHidden: boolean;
  ready: boolean;
  autoMode: boolean;
  connected: boolean;
  disconnectedMs: number;
  rematchRequested: boolean;
}

export interface PublicMatchView {
  matchNumber: number;
  seed: string;
  firstSide: Side;
  turn: number;
  activeSeat: Seat;
  actionsRemaining: number;
  over: boolean;
  winnerSeat: Seat | 'draw' | null;
  forfeitReason: 'forfeit' | 'disconnect-timeout' | null;
  timeoutTurns: number;
  turnDeadlineAt: number;
  turnRemainingMs: number;
  terrain: ZoneTerrain;
  activeTerrainLabel: string;
  domainOverrideLabel: string | null;
  suddenDeath: SuddenDeathModifiers;
  fighters: {
    p1: PublicFighterView;
    p2: PublicFighterView;
  };
  cardCombat?: PublicCardCombatView | null;
  cardEvents?: CardCombatEvent[];
  events: CombatEvent[];
  impact: {
    p1: Record<string, PassiveImpactEntry>;
    p2: Record<string, PassiveImpactEntry>;
  };
}

export interface RoomView {
  code: string;
  version: number;
  phase: RoomPhase;
  serverNow: number;
  you: Seat | null;
  settings: RoomSettings;
  players: {
    p1: PublicPlayerView;
    p2: PublicPlayerView | null;
  };
  match: PublicMatchView | null;
  replaySetup: PvpMatchSetup | null;
}

export type MultiplayerActionPayload =
  | { type: 'set_settings'; zoneId?: string; normalizeStats?: boolean; turnTimeoutMs?: number }
  | { type: 'set_squad'; squad: unknown; squadLevels?: Record<string, number>; playerName?: string }
  | { type: 'set_ready'; ready: boolean; squad?: unknown; squadLevels?: Record<string, number> }
  | { type: 'attack'; expectedTurn?: number; actionId?: string }
  | { type: 'guard'; expectedTurn?: number; actionId?: string }
  | { type: 'signature_skill'; expectedTurn?: number; actionId?: string }
  | { type: 'ultimate'; expectedTurn?: number; actionId?: string }
  | { type: 'card_turn'; actions: QueuedCardAction[]; expectedTurn?: number; actionId?: string }
  | { type: 'card_merge'; sourceCardId: string; targetCardId: string; expectedTurn?: number; actionId?: string }
  | { type: 'tag_assist'; benchIndex?: number; expectedTurn?: number; actionId?: string }
  | { type: 'switch_fighter'; benchIndex: number; expectedTurn?: number; actionId?: string }
  | { type: 'set_auto'; enabled: boolean }
  | { type: 'ping' }
  | { type: 'tick_timeout' }
  | { type: 'rematch' }
  | { type: 'swap_squad' }
  | { type: 'forfeit' }
  | { type: 'leave' };

export interface ServiceSuccess<T> {
  ok: true;
  status: number;
  data: T;
  idempotent?: boolean;
}

export interface ServiceFailure {
  ok: false;
  status: number;
  code: string;
  error: string;
  errors?: string[];
}

export type ServiceResult<T> = ServiceSuccess<T> | ServiceFailure;

export function seatToSide(seat: Seat): Side {
  return seat === 'p1' ? 'player' : 'enemy';
}

export function sideToSeat(side: Side): Seat {
  return side === 'player' ? 'p1' : 'p2';
}

export function isValidArenaId(value: string): value is RoomArenaId {
  return (MULTIPLAYER_ARENAS as readonly string[]).includes(value);
}
