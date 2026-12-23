import { randomBytes } from 'node:crypto';
import { resolveActiveTerrain, suddenDeathForTurn } from '../game/arena-rules';
import {
  createCombatEngine,
  normalizeSeed,
  stepCombatGuard,
  stepCombatSkill,
  stepCombatSwitch,
  stepCombatTurn,
  type CombatEngineState,
  type FighterState,
  type Side,
} from '../game/engine';
import { compactStatusIcons } from '../game/active-combat';
import {
  applyCardCombatToEngine,
  buildPublicCardHandView,
  createCardCombatFromEngine,
  endActiveTurn,
  executeActionQueue,
  mergeCardsNow,
  queueCardAction,
  switchActiveFighter,
  syncCardCombatFromExternal,
  triggerTagAssist,
  type CardCombatEvent,
  type QueuedCardAction,
} from '../game/card-combat';
import { clampCardLevel } from '../game/card-mastery';
import { buildPvpFighterSpecs, PVP_COST_CAP, type PvpMatchSetup } from '../game/pvp-rules';
import { squadCost, SQUAD_MAX_SIZE, validateSquad } from '../game/squad';
import { isUgoDomain, isUgoJackpot, ugoPhase } from '../game/ugo-cesarini-passives';
import { isMarcoRageActive, rosterPassiveStatus } from '../game/roster-passives';
import { ROSTER_PASSIVES } from '../data/roster-passives';
import { getRoomStore, type RoomStore } from './store';
import {
  DEFAULT_TURN_TIMEOUT_MS,
  DISCONNECT_GRACE_MS,
  FORFEIT_DISCONNECT_MS,
  isValidArenaId,
  MAX_FINISHED_VIEW_EVENTS,
  MAX_LIVE_VIEW_EVENTS,
  MAX_PROCESSED_ACTION_IDS,
  MAX_TURN_TIMEOUT_MS,
  MIN_TURN_TIMEOUT_MS,
  PRESENCE_PERSIST_INTERVAL_MS,
  ROOM_IDLE_TTL_MS,
  seatToSide,
  sideToSeat,
  type FighterPassivePip,
  type FighterVisualForm,
  type MultiplayerActionPayload,
  type PublicFighterView,
  type PublicMatchView,
  type PublicPlayerView,
  type RoomArenaId,
  type RoomPlayerRecord,
  type RoomRecord,
  type RoomView,
  type Seat,
  type ServiceResult,
} from './types';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 6;
const MAX_CAS_RETRIES = 8;

export interface RoomServiceOptions {
  clock?: () => number;
  randomHex?: (bytes: number) => string;
  disconnectGraceMs?: number;
  forfeitDisconnectMs?: number;
  roomIdleTtlMs?: number;
}

function defaultRandomHex(bytes: number): string {
  return randomBytes(bytes).toString('hex');
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidRoomCode(code: string): boolean {
  return /^[A-Z2-9]{6}$/.test(code);
}

function sanitizePlayerName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampTurnTimeoutMs(raw: unknown, fallback = DEFAULT_TURN_TIMEOUT_MS): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(MIN_TURN_TIMEOUT_MS, Math.min(MAX_TURN_TIMEOUT_MS, Math.round(raw)));
}

function generateRoomCode(randomHex: (bytes: number) => string): string {
  const hex = randomHex(ROOM_CODE_LENGTH);
  let out = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const byte = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    out += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return out;
}

function sanitizeSquadLevels(raw: unknown): Record<string, number> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      out[k] = clampCardLevel(v);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function validateRawSquadPayload(raw: unknown): { ok: true; squad: string[] } | { ok: false; errors: string[] } {
  if (!Array.isArray(raw)) {
    return { ok: false, errors: ['La squadra deve essere un elenco valido di nomi carta.'] };
  }
  if (raw.some((item) => typeof item !== 'string')) {
    return { ok: false, errors: ['Payload squadra non valido: sono accettati solo nomi carta del catalogo.'] };
  }
  const check = validateSquad(raw as string[], {
    costCap: PVP_COST_CAP,
    maxSize: SQUAD_MAX_SIZE,
  });
  if (!check.ok) {
    return { ok: false, errors: check.errors };
  }
  return { ok: true, squad: check.cards.map((c) => c.name) };
}

function fighterVisualForm(f: FighterState): FighterVisualForm {
  if (f.michele?.form === 'ssj3') return 'ssj3';
  if (f.antonio?.reinforcements === 'active') return 'canine';
  if (isMarcoRageActive(f.roster)) return 'rage';
  if (f.ugo) {
    if (isUgoJackpot(f.ugo)) return 'jackpot';
    if (isUgoDomain(f.ugo)) return 'domain';
  }
  return 'base';
}

function buildFighterPips(f: FighterState): FighterPassivePip[] {
  const pips: FighterPassivePip[] = [];
  if (f.michele) {
    pips.push({
      label: `Il Terzo ${f.michele.attacks}/3`,
      state: f.michele.attacks === 2 ? 'ready' : 'active',
    });
    pips.push({
      label:
        f.michele.form === 'ssj3'
          ? 'Risveglio attivo'
          : f.michele.founderUsed
            ? 'Fondatore usato'
            : 'Fondatore pronto',
      state: f.michele.form === 'ssj3' ? 'active' : f.michele.founderUsed ? 'spent' : 'ready',
    });
  } else if (f.antonio) {
    pips.push({
      label: `Popolano +${15 * (f.antonio.skillStep + 1)}%`,
      state: 'active',
    });
    pips.push({
      label:
        f.antonio.reinforcements === 'active'
          ? `Rinforzi (${f.antonio.turnsRemaining}t)`
          : f.antonio.reinforcements === 'spent'
            ? 'Rinforzi usati'
            : 'Rinforzi pronti',
      state:
        f.antonio.reinforcements === 'active'
          ? 'active'
          : f.antonio.reinforcements === 'spent'
            ? 'spent'
            : 'ready',
    });
    if (f.antonio.bleedTurns > 0) {
      pips.push({ label: `Sanguinamento ${f.antonio.bleedTurns}t`, state: 'active' });
    }
  } else if (f.duo) {
    pips.push({
      label: f.duo.completed ? 'Compiti +20%' : `Compiti ${f.duo.normalAttacks}/3`,
      state: f.duo.completed ? 'active' : 'ready',
    });
    pips.push({
      label: f.duo.pendingHeal ? `Brezza +${f.duo.pendingHeal}` : 'Brezza pronta',
      state: f.duo.pendingHeal ? 'active' : 'ready',
    });
  } else if (f.stepan) {
    pips.push({
      label: f.stepan.attacks < 3 ? `Combo ${f.stepan.attacks}/3 (+50%)` : 'Combo conclusa',
      state: f.stepan.attacks < 3 ? 'active' : 'spent',
    });
    pips.push({
      label: f.stepan.reunionUsed ? 'Rimpatriata usata' : 'Rimpatriata pronta',
      state: f.stepan.reunionUsed ? 'spent' : 'ready',
    });
  } else if (f.ugo) {
    const phase = ugoPhase(f.ugo);
    pips.push({
      label:
        phase === 'jackpot'
          ? 'JACKPOT'
          : phase === 'domain'
            ? 'Dominio attivo'
            : `Fortuna ${f.ugo.luck}%`,
      state: phase === 'jackpot' || phase === 'domain' ? 'active' : 'ready',
    });
    pips.push({
      label: f.ugo.used ? 'Ultima usata' : `ATK +${f.ugo.attackBonus}%`,
      state: f.ugo.used ? 'spent' : f.ugo.attackBonus > 0 ? 'active' : 'ready',
    });
  } else if (f.roster) {
    const defs = ROSTER_PASSIVES[f.roster.name] ?? [];
    for (const def of defs) {
      const status = rosterPassiveStatus(f.roster, def.id);
      pips.push({
        label: status ? `${def.name}: ${status}` : def.name,
        state: status === 'Consumata' || status === 'Conclusa' ? 'spent' : 'active',
      });
    }
  }
  return pips;
}

function toPublicFighter(
  f: FighterState,
  bench: CombatEngineState['playerBench'],
  benchStates: CombatEngineState['playerBenchStates'],
  tagIns: number,
): PublicFighterView {
  return {
    name: f.name,
    level: clampCardLevel(f.level),
    hp: f.hp,
    maxHp: f.maxHp,
    attack: Math.round(f.baseStats.attack),
    defense: Math.round(f.baseStats.defense),
    speed: Math.round(f.baseStats.speed),
    critChance: f.critChance,
    attacksMade: f.attacksMade,
    hitsTaken: f.hitsTaken,
    guarding: f.guarding,
    guardCooldown: f.guardCooldown,
    energy: f.active?.energy ?? 0,
    skillCooldown: f.active?.skillCooldown ?? 0,
    shield: f.active?.status?.shield ?? 0,
    stunned: Boolean(f.active?.status?.stunned),
    statusIcons: f.active?.status ? compactStatusIcons(f.active.status) : [],
    bench: bench.map((b) => b.name),
    benchDetails: bench.map((b, idx) => {
      const saved = benchStates?.[idx];
      return {
        benchIndex: idx,
        name: b.name,
        hp: saved ? saved.hp : Math.round(b.stats.health),
        maxHp: saved ? saved.maxHp : Math.round(b.stats.health),
        form: saved ? fighterVisualForm(saved) : 'base',
      };
    }),
    tagIns,
    form: fighterVisualForm(f),
    pips: buildFighterPips(f),
  };
}

function toPublicPlayer(p: RoomPlayerRecord, now: number, hideSquad: boolean): PublicPlayerView {
  return {
    seat: p.seat,
    name: p.name,
    squad: hideSquad ? [] : [...p.squad],
    squadCost: hideSquad ? 0 : squadCost(p.squad),
    squadCount: p.squad.length,
    squadHidden: hideSquad,
    ready: p.ready,
    autoMode: p.autoMode,
    connected: p.connected,
    disconnectedMs: p.disconnectedAt ? Math.max(0, now - p.disconnectedAt) : 0,
    rematchRequested: p.rematchRequested,
  };
}

function domainOverrideForEngine(engine: CombatEngineState): { owner: Side; label: string } | null {
  const p1Dom = Boolean(engine.player.ugo && isUgoDomain(engine.player.ugo));
  const p2Dom = Boolean(engine.enemy.ugo && isUgoDomain(engine.enemy.ugo));
  if (p1Dom && p2Dom) return { owner: engine.activeSide, label: 'Dominio di Ugo e Cesarini' };
  if (p1Dom) return { owner: 'player', label: 'Dominio di Ugo e Cesarini' };
  if (p2Dom) return { owner: 'enemy', label: 'Dominio di Ugo e Cesarini' };
  return null;
}

export function toRoomView(room: RoomRecord, viewerToken: string | null, now: number): RoomView {
  let you: Seat | null = null;
  if (viewerToken) {
    if (room.players.p1.token === viewerToken) you = 'p1';
    else if (room.players.p2?.token === viewerToken) you = 'p2';
  }

  let matchView: PublicMatchView | null = null;
  let replaySetup: PvpMatchSetup | null = null;

  if (room.match) {
    const m = room.match;
    const eng = m.engine;
    const domain = domainOverrideForEngine(eng);
    const activeTerrain = resolveActiveTerrain({ baseTerrain: eng.terrain, domainOverride: domain });
    const suddenDeath = suddenDeathForTurn(eng.turn);
    const winnerSeat: Seat | 'draw' | null =
      m.forfeitWinner ??
      (eng.winner === 'draw' ? 'draw' : eng.winner ? sideToSeat(eng.winner) : null);

    const isOver = eng.over || m.forfeitWinner !== null;
    const eventLimit = isOver ? MAX_FINISHED_VIEW_EVENTS : MAX_LIVE_VIEW_EVENTS;
    const visibleEvents = m.events.length > eventLimit ? m.events.slice(-eventLimit) : m.events;
    const visibleCardEvents = m.cardEvents
      ? m.cardEvents.length > 48
        ? m.cardEvents.slice(-48)
        : m.cardEvents
      : [];
    const viewerSide = you ? seatToSide(you) : 'player';
    const cardCombatView = m.cardCombat ? buildPublicCardHandView(m.cardCombat, viewerSide) : null;

    matchView = {
      matchNumber: m.matchNumber,
      seed: m.seed,
      firstSide: m.firstSide,
      turn: eng.turn,
      activeSeat: sideToSeat(eng.activeSide),
      actionsRemaining: eng.actionsRemaining,
      over: isOver,
      winnerSeat,
      forfeitReason: m.forfeitReason,
      timeoutTurns: m.timeoutTurns,
      turnDeadlineAt: m.turnDeadlineAt,
      turnRemainingMs: isOver ? 0 : Math.max(0, m.turnDeadlineAt - now),
      terrain: eng.terrain,
      activeTerrainLabel: activeTerrain.label,
      domainOverrideLabel: domain?.label ?? null,
      suddenDeath,
      fighters: {
        p1: toPublicFighter(eng.player, eng.playerBench, eng.playerBenchStates, eng.playerTagIns),
        p2: toPublicFighter(eng.enemy, eng.enemyBench, eng.enemyBenchStates, eng.enemyTagIns),
      },
      cardCombat: cardCombatView,
      cardEvents: visibleCardEvents,
      events: visibleEvents,
      impact: {
        p1: eng.impact.player,
        p2: eng.impact.enemy,
      },
    };

    if (room.players.p2) {
      replaySetup = {
        seed: m.seed,
        zoneId: room.settings.zoneId,
        costCap: room.settings.costCap,
        playerSquad: [...room.players.p1.squad],
        opponentSquad: [...room.players.p2.squad],
        normalizeStats: room.settings.normalizeStats,
        firstSide: m.firstSide,
      };
    }
  }

  const hideP1Squad = room.phase === 'lobby' && you !== 'p1';
  const hideP2Squad = room.phase === 'lobby' && you !== 'p2';

  return {
    code: room.code,
    version: room.version,
    phase: room.phase,
    serverNow: now,
    you,
    settings: { ...room.settings },
    players: {
      p1: toPublicPlayer(room.players.p1, now, hideP1Squad),
      p2: room.players.p2 ? toPublicPlayer(room.players.p2, now, hideP2Squad) : null,
    },
    match: matchView,
    replaySetup,
  };
}

function chooseFirstSide(p1Speed: number, p2Speed: number, seed: string): Side {
  if (p1Speed > p2Speed) return 'player';
  if (p2Speed > p1Speed) return 'enemy';
  return normalizeSeed(seed) % 2 === 0 ? 'player' : 'enemy';
}

function startMatchOnRoom(
  room: RoomRecord,
  now: number,
  randomHex: (bytes: number) => string,
): { ok: true } | { ok: false; errors: string[] } {
  if (!room.players.p2) {
    return { ok: false, errors: ['In attesa del secondo giocatore.'] };
  }
  const v1 = validateSquad(room.players.p1.squad, { costCap: PVP_COST_CAP, maxSize: SQUAD_MAX_SIZE });
  const v2 = validateSquad(room.players.p2.squad, { costCap: PVP_COST_CAP, maxSize: SQUAD_MAX_SIZE });
  if (!v1.ok || !v2.ok) {
    return {
      ok: false,
      errors: [
        ...v1.errors.map((e) => `Giocatore 1: ${e}`),
        ...v2.errors.map((e) => `Giocatore 2: ${e}`),
      ],
    };
  }

  const p1Specs = buildPvpFighterSpecs(
    v1.cards.map((c) => c.name),
    room.settings.normalizeStats,
    room.players.p1.squadLevels,
  );
  const p2Specs = buildPvpFighterSpecs(
    v2.cards.map((c) => c.name),
    room.settings.normalizeStats,
    room.players.p2.squadLevels,
  );
  const matchNumber = (room.match?.matchNumber ?? 0) + 1;
  const seed = `mp-${room.code}-m${matchNumber}-${randomHex(4)}`;
  const firstSide = chooseFirstSide(p1Specs[0].stats.speed, p2Specs[0].stats.speed, seed);

  const { state, events } = createCombatEngine({
    seed,
    zoneId: room.settings.zoneId,
    player: p1Specs[0],
    playerBench: p1Specs.slice(1),
    enemy: p2Specs[0],
    enemyBench: p2Specs.slice(1),
    firstSide,
  });
  const cardInit = createCardCombatFromEngine(state, 'pvp');

  room.phase = 'playing';
  room.players.p1.rematchRequested = false;
  room.players.p2.rematchRequested = false;
  room.match = {
    matchNumber,
    seed,
    firstSide,
    startedAt: now,
    turnDeadlineAt: now + room.settings.turnTimeoutMs,
    engine: state,
    cardCombat: cardInit.state,
    cardEvents: [...cardInit.events],
    events: [...events],
    processedActionIds: [],
    timeoutTurns: 0,
    forfeitWinner: null,
    forfeitReason: null,
  };
  return { ok: true };
}

export function createRoomService(store: RoomStore = getRoomStore(), options: RoomServiceOptions = {}) {
  const clock = options.clock ?? (() => Date.now());
  const randomHex = options.randomHex ?? defaultRandomHex;
  const disconnectGraceMs = options.disconnectGraceMs ?? DISCONNECT_GRACE_MS;
  const forfeitDisconnectMs = options.forfeitDisconnectMs ?? FORFEIT_DISCONNECT_MS;
  const roomIdleTtlMs = options.roomIdleTtlMs ?? ROOM_IDLE_TTL_MS;
  const presencePersistMs = Math.min(
    PRESENCE_PERSIST_INTERVAL_MS,
    Math.max(1_000, Math.floor(disconnectGraceMs / 2)),
  );

  function findSeat(room: RoomRecord, token: string | null): Seat | null {
    if (!token) return null;
    if (room.players.p1.token === token) return 'p1';
    if (room.players.p2?.token === token) return 'p2';
    return null;
  }

  function touchPlayer(player: RoomPlayerRecord, now: number): boolean {
    const changed =
      !player.connected ||
      player.disconnectedAt !== null ||
      now - player.lastSeenAt >= presencePersistMs;
    player.lastSeenAt = now;
    player.connected = true;
    player.disconnectedAt = null;
    return changed;
  }

  function needsReconcile(room: RoomRecord, viewerToken: string | null, now: number): boolean {
    const viewerSeat = findSeat(room, viewerToken);
    if (viewerSeat) {
      const vp = room.players[viewerSeat];
      if (vp && (!vp.connected || vp.disconnectedAt !== null || now - vp.lastSeenAt >= presencePersistMs)) {
        return true;
      }
    }
    for (const seat of ['p1', 'p2'] as const) {
      const p = room.players[seat];
      if (!p) continue;
      if (p.connected && now - p.lastSeenAt > disconnectGraceMs) return true;
    }
    if (room.phase === 'playing' && room.match && !room.match.engine.over && !room.match.forfeitWinner) {
      if (now >= room.match.turnDeadlineAt) return true;
      const p1 = room.players.p1;
      const p2 = room.players.p2;
      if (p2) {
        const p1TimedOut = !p1.connected && p1.disconnectedAt !== null && now - p1.disconnectedAt >= forfeitDisconnectMs;
        const p2TimedOut = !p2.connected && p2.disconnectedAt !== null && now - p2.disconnectedAt >= forfeitDisconnectMs;
        if (p1TimedOut !== p2TimedOut) return true;
      }
    }
    return false;
  }

  /** Aggiorna presenza, timeout turno automatico e forfeit per disconnessione prolungata. */
  function reconcileRoom(room: RoomRecord, now: number): boolean {
    let dirty = false;

    for (const seat of ['p1', 'p2'] as const) {
      const p = room.players[seat];
      if (!p) continue;
      if (p.connected && now - p.lastSeenAt > disconnectGraceMs) {
        p.connected = false;
        p.disconnectedAt = p.lastSeenAt + disconnectGraceMs;
        dirty = true;
      }
    }

    if (room.phase === 'playing' && room.match && !room.match.engine.over && !room.match.forfeitWinner) {
      const p1 = room.players.p1;
      const p2 = room.players.p2;
      if (p2) {
        const p1TimedOut = !p1.connected && p1.disconnectedAt !== null && now - p1.disconnectedAt >= forfeitDisconnectMs;
        const p2TimedOut = !p2.connected && p2.disconnectedAt !== null && now - p2.disconnectedAt >= forfeitDisconnectMs;
        if (p1TimedOut !== p2TimedOut) {
          const winner: Seat = p1TimedOut ? 'p2' : 'p1';
          const loserName = p1TimedOut ? p1.name : p2.name;
          room.match.forfeitWinner = winner;
          room.match.forfeitReason = 'disconnect-timeout';
          room.match.engine.over = true;
          room.match.engine.winner = seatToSide(winner);
          room.match.events.push({
            seq: ++room.match.engine.seq,
            turn: room.match.engine.turn,
            window: 'onKO',
            type: 'outcome',
            winner: seatToSide(winner),
            label: `${loserName} disconnesso troppo a lungo: vittoria a tavolino per ${room.players[winner]?.name ?? winner}.`,
          });
          room.phase = 'finished';
          return true;
        }
      }

      // Attacco automatico allo scadere del timer turno (massimo 4 turni catch-up per chiamata)
      let autoSteps = 0;
      while (
        !room.match.engine.over &&
        now >= room.match.turnDeadlineAt &&
        autoSteps < 4
      ) {
        const activeSide = room.match.engine.activeSide;
        const activeFighter = activeSide === 'player' ? room.match.engine.player : room.match.engine.enemy;
        room.match.events.push({
          seq: ++room.match.engine.seq,
          turn: room.match.engine.turn,
          window: 'onBeforeAttack',
          type: 'passive-trigger',
          actor: activeSide,
          label: `Tempo scaduto · attacco automatico di ${activeFighter.name}`,
        });
        const step = stepCombatTurn(room.match.engine);
        room.match.engine = step.state;
        room.match.events.push(...step.events);
        room.match.timeoutTurns += 1;
        room.match.turnDeadlineAt = room.match.turnDeadlineAt + room.settings.turnTimeoutMs;
        if (room.match.turnDeadlineAt <= now && autoSteps === 3) {
          room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
        }
        autoSteps += 1;
        dirty = true;
        if (room.match.engine.over) {
          room.phase = 'finished';
          break;
        }
      }
    }

    return dirty;
  }

  async function mutateRoom(
    rawCode: string,
    mutator: (
      room: RoomRecord,
      now: number,
    ) =>
      | { ok: true; changed: boolean; idempotent?: boolean; meta?: Record<string, unknown> }
      | { ok: false; status: number; code: string; error: string; errors?: string[] },
  ): Promise<ServiceResult<{ room: RoomRecord; meta?: Record<string, unknown> }>> {
    const code = normalizeRoomCode(rawCode);
    if (!isValidRoomCode(code)) {
      return { ok: false, status: 400, code: 'invalid-code', error: 'Codice stanza non valido (6 caratteri).' };
    }

    for (let attempt = 0; attempt < MAX_CAS_RETRIES; attempt++) {
      const now = clock();
      const current = await store.get(code);
      if (!current || current.expiresAt <= now) {
        if (current) await store.delete(code);
        return { ok: false, status: 404, code: 'room-not-found', error: 'Stanza non trovata o scaduta.' };
      }

      const working = structuredClone(current);
      const reconciled = reconcileRoom(working, now);
      const result = mutator(working, now);
      if (!result.ok) {
        // Se reconcile ha chiuso/avanzato un turno prima del rifiuto, persistiamo l'avanzamento.
        if (reconciled) {
          working.version = current.version + 1;
          working.updatedAt = now;
          await store.compareAndSwap(code, current.version, working);
        }
        return result;
      }

      if (!reconciled && !result.changed) {
        return { ok: true, status: 200, data: { room: working, meta: result.meta }, idempotent: result.idempotent };
      }

      working.version = current.version + 1;
      working.updatedAt = now;
      working.expiresAt = now + roomIdleTtlMs;
      const swapped = await store.compareAndSwap(code, current.version, working);
      if (swapped) {
        return { ok: true, status: 200, data: { room: working, meta: result.meta }, idempotent: result.idempotent };
      }
    }

    return {
      ok: false,
      status: 409,
      code: 'concurrency-conflict',
      error: 'Conflitto momentaneo di sincronizzazione. Riprova.',
    };
  }

  return {
    store,

    async createRoom(input: {
      playerName?: unknown;
      zoneId?: unknown;
      normalizeStats?: unknown;
      turnTimeoutMs?: unknown;
    } = {}): Promise<ServiceResult<{ room: RoomView; playerToken: string; seat: Seat; invitePath: string }>> {
      const now = clock();
      await store.cleanupExpired(now);

      const zoneId: RoomArenaId =
        typeof input.zoneId === 'string' && isValidArenaId(input.zoneId) ? input.zoneId : 'prova';
      const normalizeStats = typeof input.normalizeStats === 'boolean' ? input.normalizeStats : true;
      const turnTimeoutMs = clampTurnTimeoutMs(input.turnTimeoutMs, DEFAULT_TURN_TIMEOUT_MS);
      const playerName = sanitizePlayerName(input.playerName, 'Giocatore 1');
      const playerToken = randomHex(18);

      for (let attempt = 0; attempt < 12; attempt++) {
        const code = generateRoomCode(randomHex);
        const record: RoomRecord = {
          code,
          version: 1,
          phase: 'lobby',
          createdAt: now,
          updatedAt: now,
          expiresAt: now + roomIdleTtlMs,
          settings: {
            zoneId,
            normalizeStats,
            turnTimeoutMs,
            costCap: PVP_COST_CAP,
          },
          players: {
            p1: {
              seat: 'p1',
              token: playerToken,
              name: playerName,
              squad: [],
              ready: false,
              autoMode: false,
              connected: true,
              lastSeenAt: now,
              disconnectedAt: null,
              rematchRequested: false,
            },
            p2: null,
          },
          match: null,
        };
        const created = await store.create(record);
        if (created) {
          return {
            ok: true,
            status: 201,
            data: {
              room: toRoomView(record, playerToken, now),
              playerToken,
              seat: 'p1',
              invitePath: `/multiplayer?room=${code}`,
            },
          };
        }
      }

      return {
        ok: false,
        status: 503,
        code: 'code-generation-failed',
        error: 'Impossibile generare un codice stanza libero. Riprova.',
      };
    },

    async getRoom(rawCode: string, viewerToken: string | null): Promise<ServiceResult<{ room: RoomView }>> {
      const res = await mutateRoom(rawCode, (room, now) => {
        const seat = findSeat(room, viewerToken);
        let changed = false;
        if (seat && room.players[seat]) {
          changed = touchPlayer(room.players[seat]!, now);
        }
        return { ok: true, changed };
      });
      if (!res.ok) return res;
      return {
        ok: true,
        status: 200,
        data: { room: toRoomView(res.data.room, viewerToken, clock()) },
      };
    },

    /** Fast-path in sola lettura per i tick SSE: evita structuredClone/CAS/toRoomView quando la stanza non è cambiata. */
    async peekRoomForStream(
      rawCode: string,
      viewerToken: string | null,
      lastVersion: number,
    ): Promise<
      | { kind: 'unchanged' }
      | { kind: 'updated'; room: RoomView }
      | { kind: 'closed'; code: string; error: string }
    > {
      const code = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(code)) {
        return { kind: 'closed', code: 'invalid-code', error: 'Codice stanza non valido (6 caratteri).' };
      }
      const now = clock();
      const current = await store.get(code);
      if (!current || current.expiresAt <= now) {
        if (current) await store.delete(code);
        return { kind: 'closed', code: 'room-not-found', error: 'Stanza non trovata o scaduta.' };
      }
      if (!needsReconcile(current, viewerToken, now)) {
        if (current.version <= lastVersion) {
          return { kind: 'unchanged' };
        }
        return { kind: 'updated', room: toRoomView(current, viewerToken, now) };
      }
      const refreshed = await this.getRoom(code, viewerToken);
      if (!refreshed.ok) {
        return { kind: 'closed', code: refreshed.code, error: refreshed.error };
      }
      if (refreshed.data.room.version <= lastVersion) {
        return { kind: 'unchanged' };
      }
      return { kind: 'updated', room: refreshed.data.room };
    },

    async joinRoom(
      rawCode: string,
      input: { playerName?: unknown; existingToken?: string | null } = {},
    ): Promise<ServiceResult<{ room: RoomView; playerToken: string; seat: Seat; reconnected: boolean }>> {
      const res = await mutateRoom(rawCode, (room, now) => {
        const existingSeat = findSeat(room, input.existingToken ?? null);
        if (existingSeat && room.players[existingSeat]) {
          const player = room.players[existingSeat]!;
          if (typeof input.playerName === 'string' && input.playerName.trim()) {
            player.name = sanitizePlayerName(input.playerName, player.name);
          }
          touchPlayer(player, now);
          return {
            ok: true,
            changed: true,
            meta: { seat: existingSeat, playerToken: player.token, reconnected: true },
          };
        }

        if (room.players.p2 !== null) {
          return {
            ok: false,
            status: 409,
            code: 'room-full',
            error: 'La stanza è già al completo (2/2 giocatori).',
          };
        }

        if (room.phase !== 'lobby') {
          return {
            ok: false,
            status: 409,
            code: 'match-in-progress',
            error: 'Lo scontro è già iniziato.',
          };
        }

        const token = randomHex(18);
        room.players.p2 = {
          seat: 'p2',
          token,
          name: sanitizePlayerName(input.playerName, 'Giocatore 2'),
          squad: [],
          ready: false,
          autoMode: false,
          connected: true,
          lastSeenAt: now,
          disconnectedAt: null,
          rematchRequested: false,
        };
        return {
          ok: true,
          changed: true,
          meta: { seat: 'p2' as Seat, playerToken: token, reconnected: false },
        };
      });

      if (!res.ok) return res;
      const seat = res.data.meta!.seat as Seat;
      const playerToken = res.data.meta!.playerToken as string;
      const reconnected = Boolean(res.data.meta!.reconnected);
      return {
        ok: true,
        status: 200,
        data: {
          room: toRoomView(res.data.room, playerToken, clock()),
          playerToken,
          seat,
          reconnected,
        },
      };
    },

    async applyAction(
      rawCode: string,
      playerToken: string | null,
      payload: MultiplayerActionPayload,
    ): Promise<ServiceResult<{ room: RoomView }>> {
      const res = await mutateRoom(rawCode, (room, now) => {
        const seat = findSeat(room, playerToken);
        if (!seat || !room.players[seat]) {
          return {
            ok: false,
            status: 401,
            code: 'unauthorized',
            error: 'Sessione giocatore non riconosciuta per questa stanza.',
          };
        }
        const player = room.players[seat]!;
        const presenceChanged = touchPlayer(player, now);

        switch (payload.type) {
          case 'ping':
          case 'tick_timeout': {
            return { ok: true, changed: presenceChanged };
          }

          case 'set_settings': {
            if (room.phase !== 'lobby') {
              return { ok: false, status: 409, code: 'not-in-lobby', error: 'Le impostazioni si modificano solo in lobby.' };
            }
            if (seat !== 'p1') {
              return { ok: false, status: 403, code: 'host-only', error: 'Solo il Giocatore 1 può cambiare arena o regole.' };
            }
            if (payload.zoneId !== undefined) {
              if (typeof payload.zoneId !== 'string' || !isValidArenaId(payload.zoneId)) {
                return { ok: false, status: 400, code: 'invalid-arena', error: 'Arena selezionata non valida.' };
              }
              room.settings.zoneId = payload.zoneId;
            }
            if (typeof payload.normalizeStats === 'boolean') {
              room.settings.normalizeStats = payload.normalizeStats;
            }
            if (payload.turnTimeoutMs !== undefined) {
              room.settings.turnTimeoutMs = clampTurnTimeoutMs(payload.turnTimeoutMs, room.settings.turnTimeoutMs);
            }
            room.settings.costCap = PVP_COST_CAP;
            // Reset ready su cambio regole per evitare sorprese
            room.players.p1.ready = false;
            if (room.players.p2) room.players.p2.ready = false;
            return { ok: true, changed: true };
          }

          case 'set_squad': {
            if (room.phase !== 'lobby') {
              return { ok: false, status: 409, code: 'not-in-lobby', error: 'Puoi modificare la squadra solo in lobby.' };
            }
            const validated = validateRawSquadPayload(payload.squad);
            if (!validated.ok) {
              return {
                ok: false,
                status: 400,
                code: 'invalid-squad',
                error: validated.errors[0] ?? 'Squadra non valida.',
                errors: validated.errors,
              };
            }
            player.squad = validated.squad;
            const parsedLevels = sanitizeSquadLevels(payload.squadLevels);
            if (parsedLevels) player.squadLevels = parsedLevels;
            player.ready = false;
            if (payload.playerName !== undefined) {
              player.name = sanitizePlayerName(payload.playerName, player.name);
            }
            return { ok: true, changed: true };
          }

          case 'set_ready': {
            if (room.phase !== 'lobby') {
              return { ok: false, status: 409, code: 'not-in-lobby', error: 'Lo scontro è già avviato.' };
            }
            if (payload.squad !== undefined) {
              const validated = validateRawSquadPayload(payload.squad);
              if (!validated.ok) {
                return {
                  ok: false,
                  status: 400,
                  code: 'invalid-squad',
                  error: validated.errors[0] ?? 'Squadra non valida.',
                  errors: validated.errors,
                };
              }
              player.squad = validated.squad;
            }
            const readyLevels = sanitizeSquadLevels(payload.squadLevels);
            if (readyLevels) player.squadLevels = readyLevels;
            if (payload.ready) {
              const check = validateSquad(player.squad, { costCap: PVP_COST_CAP, maxSize: SQUAD_MAX_SIZE });
              if (!check.ok) {
                return {
                  ok: false,
                  status: 400,
                  code: 'invalid-squad',
                  error: check.errors[0] ?? 'Configura una squadra valida entro Budget 10 prima di confermare.',
                  errors: check.errors,
                };
              }
              player.squad = check.cards.map((c) => c.name);
              player.ready = true;
            } else {
              player.ready = false;
            }

            if (room.players.p1.ready && room.players.p2?.ready) {
              const started = startMatchOnRoom(room, now, randomHex);
              if (!started.ok) {
                player.ready = false;
                return {
                  ok: false,
                  status: 400,
                  code: 'start-validation-failed',
                  error: started.errors[0] ?? 'Impossibile avviare lo scontro.',
                  errors: started.errors,
                };
              }
            }
            return { ok: true, changed: true };
          }

          case 'attack': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            const actionId =
              typeof payload.actionId === 'string' && payload.actionId.trim().length > 0
                ? payload.actionId.trim().slice(0, 64)
                : null;
            if (actionId && room.match.processedActionIds.includes(actionId)) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            if (typeof payload.expectedTurn === 'number' && payload.expectedTurn !== room.match.engine.turn) {
              return {
                ok: false,
                status: 409,
                code: 'stale-turn',
                error: 'Turno già risolto: stato riallineato.',
              };
            }

            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }

            const step = stepCombatTurn(room.match.engine);
            room.match.engine = step.state;
            room.match.events.push(...step.events);
            if (actionId) {
              room.match.processedActionIds.push(actionId);
              if (room.match.processedActionIds.length > MAX_PROCESSED_ACTION_IDS) {
                room.match.processedActionIds = room.match.processedActionIds.slice(-MAX_PROCESSED_ACTION_IDS);
              }
            }
            if (room.match.engine.over) {
              room.phase = 'finished';
              room.match.turnDeadlineAt = now;
            } else {
              room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
            }
            return { ok: true, changed: true };
          }

          case 'signature_skill':
          case 'ultimate': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            const actionId =
              typeof payload.actionId === 'string' && payload.actionId.trim().length > 0
                ? payload.actionId.trim().slice(0, 64)
                : null;
            if (actionId && room.match.processedActionIds.includes(actionId)) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            if (typeof payload.expectedTurn === 'number' && payload.expectedTurn !== room.match.engine.turn) {
              return {
                ok: false,
                status: 409,
                code: 'stale-turn',
                error: 'Turno già risolto: stato riallineato.',
              };
            }

            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }

            const kind = payload.type === 'ultimate' ? 'ultimate' : 'signature';
            const step = stepCombatSkill(room.match.engine, kind);
            if (!step.executed) {
              return {
                ok: false,
                status: 409,
                code: kind === 'ultimate' ? 'ultimate-not-ready' : 'skill-on-cooldown',
                error: kind === 'ultimate' ? 'Energia insufficiente per l’Ultima.' : 'Skill Firma ancora in ricarica.',
              };
            }
            room.match.engine = step.state;
            room.match.events.push(...step.events);
            if (actionId) {
              room.match.processedActionIds.push(actionId);
              if (room.match.processedActionIds.length > MAX_PROCESSED_ACTION_IDS) {
                room.match.processedActionIds = room.match.processedActionIds.slice(-MAX_PROCESSED_ACTION_IDS);
              }
            }
            if (room.match.engine.over) {
              room.phase = 'finished';
              room.match.turnDeadlineAt = now;
            } else {
              room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
            }
            return { ok: true, changed: true };
          }

          case 'guard': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            const actionId =
              typeof payload.actionId === 'string' && payload.actionId.trim().length > 0
                ? payload.actionId.trim().slice(0, 64)
                : null;
            if (actionId && room.match.processedActionIds.includes(actionId)) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            if (typeof payload.expectedTurn === 'number' && payload.expectedTurn !== room.match.engine.turn) {
              return {
                ok: false,
                status: 409,
                code: 'stale-turn',
                error: 'Turno già risolto: stato riallineato.',
              };
            }

            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }

            const step = stepCombatGuard(room.match.engine);
            if (!step.guarded) {
              return {
                ok: false,
                status: 409,
                code: 'guard-cooldown',
                error: 'Guardia in ricarica: attendi 1 turno prima di usarla di nuovo.',
              };
            }

            room.match.engine = step.state;
            room.match.events.push(...step.events);
            if (actionId) {
              room.match.processedActionIds.push(actionId);
              if (room.match.processedActionIds.length > MAX_PROCESSED_ACTION_IDS) {
                room.match.processedActionIds = room.match.processedActionIds.slice(-MAX_PROCESSED_ACTION_IDS);
              }
            }
            room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
            return { ok: true, changed: true };
          }

          case 'switch_fighter': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            const actionId =
              typeof payload.actionId === 'string' && payload.actionId.trim().length > 0
                ? payload.actionId.trim().slice(0, 64)
                : null;
            if (actionId && room.match.processedActionIds.includes(actionId)) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            if (typeof payload.expectedTurn === 'number' && payload.expectedTurn !== room.match.engine.turn) {
              return {
                ok: false,
                status: 409,
                code: 'stale-turn',
                error: 'Turno già risolto: stato riallineato.',
              };
            }

            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }

            const benchIndex = typeof payload.benchIndex === 'number' ? payload.benchIndex : -1;
            const step = stepCombatSwitch(room.match.engine, benchIndex);
            if (!step.switched) {
              return {
                ok: false,
                status: 400,
                code: 'invalid-switch',
                error: 'Nessun Amico disponibile in quello slot per il cambio.',
              };
            }

            room.match.engine = step.state;
            room.match.events.push(...step.events);
            if (room.match.cardCombat) {
              const swCard = switchActiveFighter(room.match.cardCombat, benchIndex);
              if (swCard.switched) {
                room.match.cardCombat = syncCardCombatFromExternal(swCard.state, {
                  playerHp: room.match.engine.player.hp,
                  playerMaxHp: room.match.engine.player.maxHp,
                  enemyHp: room.match.engine.enemy.hp,
                  enemyMaxHp: room.match.engine.enemy.maxHp,
                });
                room.match.cardEvents = [...(room.match.cardEvents ?? []), ...swCard.events];
              }
            }
            if (actionId) {
              room.match.processedActionIds.push(actionId);
              if (room.match.processedActionIds.length > MAX_PROCESSED_ACTION_IDS) {
                room.match.processedActionIds = room.match.processedActionIds.slice(-MAX_PROCESSED_ACTION_IDS);
              }
            }
            room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
            return { ok: true, changed: true };
          }

          case 'card_turn': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            const actionId =
              typeof payload.actionId === 'string' && payload.actionId.trim().length > 0
                ? payload.actionId.trim().slice(0, 64)
                : null;
            if (actionId && room.match.processedActionIds.includes(actionId)) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }

            if (typeof payload.expectedTurn === 'number' && payload.expectedTurn !== room.match.engine.turn) {
              return {
                ok: false,
                status: 409,
                code: 'stale-turn',
                error: 'Turno già risolto: stato riallineato.',
              };
            }

            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }

            const rawActions = Array.isArray(payload.actions) ? payload.actions : [];
            if (rawActions.length === 0) {
              return { ok: false, status: 400, code: 'empty-queue', error: 'Seleziona almeno una carta prima di eseguire.' };
            }

            let cc = room.match.cardCombat ?? createCardCombatFromEngine(room.match.engine, 'pvp').state;
            cc = syncCardCombatFromExternal(cc, {
              playerHp: room.match.engine.player.hp,
              playerMaxHp: room.match.engine.player.maxHp,
              enemyHp: room.match.engine.enemy.hp,
              enemyMaxHp: room.match.engine.enemy.maxHp,
            });
            cc = { ...cc, queue: [] };

            for (const act of rawActions as QueuedCardAction[]) {
              const q = queueCardAction(cc, act);
              if (q.queued) cc = q.state;
            }
            if (cc.queue.length === 0) {
              return { ok: false, status: 409, code: 'invalid-card-action', error: 'Azione carta non valida per la mano corrente.' };
            }

            const execRes = executeActionQueue(cc, { autoEndTurn: true, forceEndTurn: true });
            let nextCc = execRes.state;
            const emittedCardEvents: CardCombatEvent[] = [...execRes.events];

            // Se l'avversario è ROTTO! o stordito (actionsRemaining === 0), chiude automaticamente il turno saltato
            if (!nextCc.over && nextCc.actionsRemaining <= 0) {
              const skipRes = endActiveTurn(nextCc);
              nextCc = skipRes.state;
              emittedCardEvents.push(...skipRes.events);
            }

            room.match.cardCombat = nextCc;
            room.match.cardEvents = [...(room.match.cardEvents ?? []), ...emittedCardEvents];
            room.match.engine = applyCardCombatToEngine(nextCc, room.match.engine);

            // Aggiorna nomi/panchine in caso di staffetta KO automatica dal motore Card-Combo
            if (nextCc.player.active.name !== room.match.engine.player.name) {
              const idx = room.match.engine.playerBench.findIndex((b) => b.name === nextCc.player.active.name);
              if (idx >= 0) {
                const switched = stepCombatSwitch(
                  { ...room.match.engine, activeSide: 'player' },
                  idx,
                );
                if (switched.switched) {
                  room.match.engine = applyCardCombatToEngine(nextCc, switched.state);
                }
              }
            }
            if (nextCc.enemy.active.name !== room.match.engine.enemy.name) {
              const idx = room.match.engine.enemyBench.findIndex((b) => b.name === nextCc.enemy.active.name);
              if (idx >= 0) {
                const switched = stepCombatSwitch(
                  { ...room.match.engine, activeSide: 'enemy' },
                  idx,
                );
                if (switched.switched) {
                  room.match.engine = applyCardCombatToEngine(nextCc, switched.state);
                }
              }
            }

            // Registra gli eventi leggibili anche nel registro standard di combattimento
            for (const cev of emittedCardEvents) {
              if (
                cev.type === 'card_play' ||
                cev.type === 'posture_break' ||
                cev.type === 'catena_trigger' ||
                cev.type === 'card_merge' ||
                cev.type === 'slide_card' ||
                cev.type === 'ko' ||
                cev.type === 'outcome'
              ) {
                room.match.events.push({
                  seq: ++room.match.engine.seq,
                  turn: cev.turn,
                  window: cev.type === 'ko' || cev.type === 'outcome' ? 'onKO' : 'onAfterDamaged',
                  type:
                    cev.type === 'outcome'
                      ? 'outcome'
                      : cev.type === 'ko'
                        ? 'ko'
                        : cev.type === 'card_play'
                          ? cev.slot === 'ultimate'
                            ? 'ultimate'
                            : 'skill'
                          : 'passive-trigger',
                  actor: cev.actor,
                  target: cev.target,
                  amount: cev.damage ?? cev.healAmount,
                  critical: cev.isCrit,
                  vfx: cev.vfx,
                  accentColor: cev.accentColor,
                  moveName: cev.cardName,
                  hits: cev.hits,
                  hitDamages: cev.hitDamages,
                  callout: cev.callout,
                  winner: cev.winner,
                  label: cev.label,
                });
              }
            }

            if (actionId) {
              room.match.processedActionIds.push(actionId);
              if (room.match.processedActionIds.length > MAX_PROCESSED_ACTION_IDS) {
                room.match.processedActionIds = room.match.processedActionIds.slice(-MAX_PROCESSED_ACTION_IDS);
              }
            }
            if (room.match.engine.over) {
              room.phase = 'finished';
              room.match.turnDeadlineAt = now;
            } else {
              room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
            }
            return { ok: true, changed: true };
          }

          case 'card_merge': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }
            const actionId =
              typeof payload.actionId === 'string' && payload.actionId.trim().length > 0
                ? payload.actionId.trim().slice(0, 64)
                : null;
            if (actionId && room.match.processedActionIds.includes(actionId)) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }
            if (typeof payload.expectedTurn === 'number' && payload.expectedTurn !== room.match.engine.turn) {
              return {
                ok: false,
                status: 409,
                code: 'stale-turn',
                error: 'Turno già risolto: stato riallineato.',
              };
            }
            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }

            let cc = room.match.cardCombat ?? createCardCombatFromEngine(room.match.engine, 'pvp').state;
            cc = syncCardCombatFromExternal(cc, {
              playerHp: room.match.engine.player.hp,
              playerMaxHp: room.match.engine.player.maxHp,
              enemyHp: room.match.engine.enemy.hp,
              enemyMaxHp: room.match.engine.enemy.maxHp,
            });
            cc = { ...cc, queue: [] };

            const mergeRes = mergeCardsNow(cc, payload.sourceCardId, payload.targetCardId);
            if (!mergeRes.merged) {
              return {
                ok: false,
                status: 409,
                code: 'invalid-merge',
                error: 'Puoi fondere solo due carte identiche dello stesso rango.',
              };
            }

            let nextCc = mergeRes.state;
            const emittedCardEvents: CardCombatEvent[] = [...mergeRes.events];

            // Se ha esaurito tutti e 3 gli slot azione del turno solo con fusioni, passa il turno
            if (!nextCc.over && nextCc.actionsRemaining <= 0) {
              const turnEndRes = endActiveTurn(nextCc);
              nextCc = turnEndRes.state;
              emittedCardEvents.push(...turnEndRes.events);
              if (!nextCc.over && nextCc.actionsRemaining <= 0) {
                const skipRes = endActiveTurn(nextCc);
                nextCc = skipRes.state;
                emittedCardEvents.push(...skipRes.events);
              }
            }

            room.match.cardCombat = nextCc;
            room.match.cardEvents = [...(room.match.cardEvents ?? []), ...emittedCardEvents];
            room.match.engine = applyCardCombatToEngine(nextCc, room.match.engine);

            for (const cev of emittedCardEvents) {
              if (cev.type === 'card_merge' || cev.type === 'ult_card_spawn') {
                room.match.events.push({
                  seq: ++room.match.engine.seq,
                  turn: cev.turn,
                  window: 'onAfterDamaged',
                  type: 'passive-trigger',
                  actor: cev.actor,
                  moveName: cev.cardName,
                  callout: cev.callout,
                  label: cev.label,
                });
              }
            }

            if (actionId) {
              room.match.processedActionIds.push(actionId);
              if (room.match.processedActionIds.length > MAX_PROCESSED_ACTION_IDS) {
                room.match.processedActionIds = room.match.processedActionIds.slice(-MAX_PROCESSED_ACTION_IDS);
              }
            }
            if (room.match.engine.over) {
              room.phase = 'finished';
              room.match.turnDeadlineAt = now;
            } else {
              room.match.turnDeadlineAt = now + room.settings.turnTimeoutMs;
            }
            return { ok: true, changed: true };
          }

          case 'tag_assist': {
            if (room.phase !== 'playing' || !room.match) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo.' };
            }
            if (room.match.engine.over || room.match.forfeitWinner) {
              return { ok: true, changed: presenceChanged, idempotent: true };
            }
            const activeSeat = sideToSeat(room.match.engine.activeSide);
            if (activeSeat !== seat) {
              return { ok: false, status: 409, code: 'not-your-turn', error: 'Non è il tuo turno.' };
            }
            const cc = room.match.cardCombat;
            if (!cc) {
              return { ok: false, status: 409, code: 'no-card-state', error: 'Attacco Legato non disponibile.' };
            }
            const res = triggerTagAssist(cc, typeof payload.benchIndex === 'number' ? payload.benchIndex : undefined);
            if (!res.triggered) {
              return { ok: false, status: 409, code: 'assist-not-ready', error: 'Barra Attacco Legato non ancora piena.' };
            }
            room.match.cardCombat = res.state;
            room.match.cardEvents = [...(room.match.cardEvents ?? []), ...res.events];
            room.match.engine = applyCardCombatToEngine(res.state, room.match.engine);
            for (const cev of res.events) {
              if (cev.type === 'tag_assist' || cev.type === 'posture_break' || cev.type === 'ko' || cev.type === 'outcome') {
                room.match.events.push({
                  seq: ++room.match.engine.seq,
                  turn: cev.turn,
                  window: cev.type === 'ko' || cev.type === 'outcome' ? 'onKO' : 'onAfterDamaged',
                  type: cev.type === 'outcome' ? 'outcome' : cev.type === 'ko' ? 'ko' : 'passive-trigger',
                  actor: cev.actor,
                  target: cev.target,
                  amount: cev.damage,
                  critical: cev.isCrit,
                  callout: cev.callout,
                  winner: cev.winner,
                  label: cev.label,
                });
              }
            }
            if (room.match.engine.over) {
              room.phase = 'finished';
              room.match.turnDeadlineAt = now;
            }
            return { ok: true, changed: true };
          }

          case 'set_auto': {
            player.autoMode = Boolean(payload.enabled);
            return { ok: true, changed: true };
          }

          case 'rematch': {
            if (room.phase !== 'finished' || !room.players.p2) {
              return { ok: false, status: 409, code: 'not-finished', error: 'La rivincita è disponibile solo a fine scontro.' };
            }
            player.rematchRequested = true;
            if (room.players.p1.rematchRequested && room.players.p2.rematchRequested) {
              const started = startMatchOnRoom(room, now, randomHex);
              if (!started.ok) {
                return {
                  ok: false,
                  status: 400,
                  code: 'rematch-failed',
                  error: started.errors[0] ?? 'Impossibile avviare la rivincita.',
                  errors: started.errors,
                };
              }
            }
            return { ok: true, changed: true };
          }

          case 'swap_squad': {
            if (room.phase !== 'finished') {
              return { ok: false, status: 409, code: 'not-finished', error: 'Puoi cambiare squadra solo a fine scontro.' };
            }
            room.phase = 'lobby';
            room.players.p1.ready = false;
            room.players.p1.rematchRequested = false;
            if (room.players.p2) {
              room.players.p2.ready = false;
              room.players.p2.rematchRequested = false;
            }
            return { ok: true, changed: true };
          }

          case 'forfeit': {
            if (room.phase !== 'playing' || !room.match || room.match.engine.over) {
              return { ok: false, status: 409, code: 'not-playing', error: 'Nessuno scontro attivo da abbandonare.' };
            }
            const winner: Seat = seat === 'p1' ? 'p2' : 'p1';
            room.match.forfeitWinner = winner;
            room.match.forfeitReason = 'forfeit';
            room.match.engine.over = true;
            room.match.engine.winner = seatToSide(winner);
            room.match.events.push({
              seq: ++room.match.engine.seq,
              turn: room.match.engine.turn,
              window: 'onKO',
              type: 'outcome',
              winner: seatToSide(winner),
              label: `${player.name} si ritira: vittoria per ${room.players[winner]?.name ?? winner}.`,
            });
            room.phase = 'finished';
            return { ok: true, changed: true };
          }

          case 'leave': {
            if (room.phase === 'playing' && room.match && !room.match.engine.over) {
              const winner: Seat = seat === 'p1' ? 'p2' : 'p1';
              room.match.forfeitWinner = winner;
              room.match.forfeitReason = 'forfeit';
              room.match.engine.over = true;
              room.match.engine.winner = seatToSide(winner);
              room.match.events.push({
                seq: ++room.match.engine.seq,
                turn: room.match.engine.turn,
                window: 'onKO',
                type: 'outcome',
                winner: seatToSide(winner),
                label: `${player.name} ha lasciato la stanza.`,
              });
              room.phase = 'finished';
            } else if (room.phase === 'lobby' && seat === 'p2') {
              room.players.p2 = null;
              room.players.p1.ready = false;
            }
            return { ok: true, changed: true };
          }

          default:
            return { ok: false, status: 400, code: 'unknown-action', error: 'Azione multiplayer non riconosciuta.' };
        }
      });

      if (!res.ok) return res;
      return {
        ok: true,
        status: 200,
        idempotent: res.idempotent,
        data: { room: toRoomView(res.data.room, playerToken, clock()) },
      };
    },

    async cleanupExpired(): Promise<number> {
      return store.cleanupExpired(clock());
    },
  };
}

export const roomService = createRoomService();
