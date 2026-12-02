import { calcDamage, HP_MULTIPLIER } from './battle';
import type { Rng } from './gacha';
import {
  beginRosterPlayerTurn,
  createRosterPassives,
  resolveRosterAttack,
  resolveRosterResponse,
  resolveRosterTurnEnd,
  rosterStats,
  type RosterEvent,
  type RosterState,
} from './roster-passives';
import type { Stats } from './stats';

export type PvpSide = 'a' | 'b';

export interface PvpFighterInput {
  name: string;
  stats: Stats;
  critChance?: number;
}

export interface PvpFighterState {
  name: string;
  hp: number;
  maxHp: number;
  baseStats: Stats;
  critChance: number;
  roster: RosterState | null;
}

export interface PvpTurnLog {
  turn: number;
  side: PvpSide;
  type: 'attack' | 'forfeit';
  damage: number;
  critical: boolean;
  reflected: number;
  healed: number;
  events: readonly RosterEvent[];
}

export interface PvpMatchState {
  status: 'active' | 'finished';
  turn: number;
  activeSide: PvpSide;
  winner: PvpSide | null;
  reason: 'ko' | 'double-ko' | 'forfeit' | null;
  fighters: Record<PvpSide, PvpFighterState>;
  log: readonly PvpTurnLog[];
}

export type PvpAction =
  | { side: PvpSide; type: 'attack' }
  | { side: PvpSide; type: 'forfeit' };

export interface PvpStepResult {
  accepted: boolean;
  state: PvpMatchState;
}

function initFighter(input: PvpFighterInput): PvpFighterState {
  const maxHp = Math.max(1, Math.floor(input.stats.health * HP_MULTIPLIER));
  return {
    name: input.name,
    hp: maxHp,
    maxHp,
    baseStats: { ...input.stats },
    critChance: Math.min(1, Math.max(0, input.critChance ?? 0.1)),
    roster: createRosterPassives(input.name),
  };
}

export function createPvpMatch(a: PvpFighterInput, b: PvpFighterInput): PvpMatchState {
  const fighterA = initFighter(a);
  const fighterB = initFighter(b);
  const activeSide: PvpSide = fighterA.baseStats.speed >= fighterB.baseStats.speed ? 'a' : 'b';
  return {
    status: 'active',
    turn: 1,
    activeSide,
    winner: null,
    reason: null,
    fighters: { a: fighterA, b: fighterB },
    log: [],
  };
}

export function stepPvpTurn(
  match: PvpMatchState,
  action: PvpAction,
  rng: Rng = () => 0.5,
): PvpStepResult {
  if (match.status !== 'active' || action.side !== match.activeSide) {
    return { accepted: false, state: match };
  }

  const side = action.side;
  const other: PvpSide = side === 'a' ? 'b' : 'a';

  if (action.type === 'forfeit') {
    const entry: PvpTurnLog = {
      turn: match.turn,
      side,
      type: 'forfeit',
      damage: 0,
      critical: false,
      reflected: 0,
      healed: 0,
      events: [],
    };
    return {
      accepted: true,
      state: {
        ...match,
        status: 'finished',
        winner: other,
        reason: 'forfeit',
        log: [...match.log, entry],
      },
    };
  }

  const attacker = match.fighters[side];
  const defender = match.fighters[other];

  const attackerRoster = beginRosterPlayerTurn(attacker.roster);
  const atkStats = rosterStats(attacker.baseStats, attackerRoster);
  const defStats = rosterStats(defender.baseStats, defender.roster);

  const hit = calcDamage(atkStats.attack, defStats.defense, rng, false, attacker.critChance);
  const atkRes = resolveRosterAttack(
    attackerRoster,
    hit.dmg,
    attacker.hp,
    defender.hp,
    attacker.maxHp,
    defender.maxHp,
  );

  let nextAtkHp = atkRes.playerHp;
  let nextDefHp = atkRes.enemyHp;
  let nextAtkRoster = atkRes.state;
  let nextDefRoster = defender.roster;
  let reflected = 0;
  let healed = atkRes.healed;
  const events: RosterEvent[] = [...atkRes.events];

  if (defender.hp > 0) {
    const defRes = resolveRosterResponse(
      defender.roster,
      atkRes.damage,
      defender.hp,
      nextAtkHp,
      defender.maxHp,
    );
    nextDefRoster = defRes.state;
    nextDefHp = defRes.playerHp;
    nextAtkHp = defRes.enemyHp;
    reflected = defRes.reflected;
    events.push(...defRes.events);
  }

  let endDamage = 0;
  if (nextAtkHp > 0 && nextDefHp > 0 && nextAtkRoster) {
    const turnEnd = resolveRosterTurnEnd(nextAtkRoster, nextAtkHp, nextDefHp, attacker.maxHp);
    if (turnEnd.events.length > 0) {
      nextAtkRoster = turnEnd.state;
      nextAtkHp = turnEnd.playerHp;
      nextDefHp = turnEnd.enemyHp;
      healed += turnEnd.healed;
      endDamage = turnEnd.damage;
      events.push(...turnEnd.events);
    }
  }

  const nextAttacker: PvpFighterState = { ...attacker, hp: nextAtkHp, roster: nextAtkRoster };
  const nextDefender: PvpFighterState = { ...defender, hp: nextDefHp, roster: nextDefRoster };

  const bothDown = nextAtkHp <= 0 && nextDefHp <= 0;
  const finished = bothDown || nextAtkHp <= 0 || nextDefHp <= 0;
  const winner: PvpSide | null = bothDown ? null : nextDefHp <= 0 ? side : nextAtkHp <= 0 ? other : null;
  const reason: PvpMatchState['reason'] = bothDown ? 'double-ko' : finished ? 'ko' : null;

  const entry: PvpTurnLog = {
    turn: match.turn,
    side,
    type: 'attack',
    damage: atkRes.damage + endDamage,
    critical: hit.isCrit,
    reflected,
    healed,
    events,
  };

  return {
    accepted: true,
    state: {
      status: finished ? 'finished' : 'active',
      turn: finished ? match.turn : match.turn + 1,
      activeSide: finished ? side : other,
      winner,
      reason,
      fighters: side === 'a'
        ? { a: nextAttacker, b: nextDefender }
        : { a: nextDefender, b: nextAttacker },
      log: [...match.log, entry],
    },
  };
}
