import type { Stats } from "./stats";
import {calcDamage} from './battle';
export type SlotKind = "miss" | "pair" | "jackpot";
export interface UgoDie {
  face: number;
  attack: number;
  defense: number;
  luckGain: number;
  positive: boolean;
}
export interface UgoState {
  turn: number;
  luck: number;
  attackBonus: number;
  charge: number;
  negatives: number;
  failedSlots: number;
  domainUntil: number;
  pairUntil: number;
  jackpotUntil: number;
  restUntil: number;
  deathAt: number;
  used: boolean;
  curse: boolean;
  acted: boolean;
  die: UgoDie | null;
}
export interface UgoSlot {
  kind: SlotKind;
  reels: readonly [number, number, number];
}
type Rng = () => number;
const bounded = (value: number) => Math.max(0, Math.min(100, value));
const random = (rng: Rng) => Math.max(0, Math.min(1 - Number.EPSILON, rng()));
const active = (until: number, state: UgoState) =>
  until > 0 && state.turn <= until;
export const isUgoDomain = (s: UgoState) => active(s.domainUntil, s);
export const isUgoJackpot = (s: UgoState) => active(s.jackpotUntil, s);
export const isUgoPair = (s: UgoState) => active(s.pairUntil, s);
export const isUgoRest = (s: UgoState) => active(s.restUntil, s);
export function ugoPhase(
  s: UgoState,
): "normal" | "domain" | "jackpot" | "rest" {
  return isUgoJackpot(s)
    ? "jackpot"
    : isUgoDomain(s)
      ? "domain"
      : isUgoRest(s)
        ? "rest"
        : "normal";
}
export function ugoTurns(s: UgoState) {
  const end = isUgoJackpot(s)
    ? s.jackpotUntil
    : isUgoDomain(s)
      ? s.domainUntil
      : isUgoRest(s)
        ? s.restUntil
        : isUgoPair(s)
          ? s.pairUntil
          : 0;
  return end ? Math.max(0, end - s.turn + 1) : 0;
}
export function createUgoPassives(name: string): UgoState | null {
  return name === "Ugo e Cesarini"
    ? {
        turn: 0,
        luck: 0,
        attackBonus: 0,
        charge: 0,
        negatives: 0,
        failedSlots: 0,
        domainUntil: 0,
        pairUntil: 0,
        jackpotUntil: 0,
        restUntil: 0,
        deathAt: 0,
        used: false,
        curse: false,
        acted: false,
        die: null,
      }
    : null;
}
function heal(hp: number, max: number, fraction: number) {
  return Math.min(max, hp + Math.floor(max * fraction));
}
export function ugoStats<T extends Stats>(base: T, state: UgoState | null): T {
  if (!state) return base;
  const d = isUgoDomain(state),
    p = isUgoPair(state),
    j = isUgoJackpot(state);
  const atk = state.attackBonus + (d ? 15 : 0) + (p ? 20 : 0) + (j ? 80 : 0);
  const def =
    (d ? 20 : 0) + (p ? 20 : 0) + (j ? 40 : 0) - (state.curse ? 15 : 0);
  return {
    ...base,
    attack:
      base.attack * (1 + atk / 100) * (1 + (state.die?.attack ?? 0) / 100),
    defense:
      base.defense * (1 + def / 100) * (1 + (state.die?.defense ?? 0) / 100),
  };
}
export function ugoCritChance(base: number, state: UgoState | null) {
  return Math.min(1, base + (state && isUgoJackpot(state) ? 0.1 : 0));
}
export function slotProbabilities(luck: number) {
  const value = bounded(luck);
  return {
    jackpot: (1 + 0.49 * value) / 100,
    pair: (27 + 0.23 * value) / 100,
    miss: (72 - 0.72 * value) / 100,
  };
}
/** Selezione senza rejection loop: anche un RNG costante termina sempre. */
function otherDigit(rng: Rng, excluded: readonly number[]) {
  let digit = Math.floor(random(rng) * (10 - excluded.length));
  for (const value of [...excluded].sort((a, b) => a - b))
    if (digit >= value) digit++;
  return digit;
}
function drawSlot(luck: number, rng: Rng): UgoSlot {
  const p = slotProbabilities(luck),
    r = random(rng),
    a = Math.floor(random(rng) * 10);
  if (r < p.jackpot) return { kind: "jackpot", reels: [a, a, a] };
  const b = otherDigit(rng, [a]);
  if (r < p.jackpot + p.pair) {
    const position = Math.floor(random(rng) * 3);
    return {
      kind: "pair",
      reels:
        position === 0 ? [b, a, a] : position === 1 ? [a, b, a] : [a, a, b],
    };
  }
  return { kind: "miss", reels: [a, b, otherDigit(rng, [a, b])] };
}
export function beginUgoTurn(
  state: UgoState,
  hp: number,
  max: number,
  enemyHp: number,
  rng: Rng = Math.random,
) {
  if (hp <= 0 || enemyHp <= 0)
    return {
      state,
      playerHp: hp,
      healed: 0,
      slot: null as UgoSlot | null,
      lethal: false,
    };
  let s: UgoState = { ...state, turn: state.turn + 1, die: null, acted: false };
  if (s.deathAt > 0 && s.turn >= s.deathAt)
    return {
      state: s,
      playerHp: 0,
      healed: 0,
      slot: null as UgoSlot | null,
      lethal: true,
    };
  if (s.pairUntil && s.turn > s.pairUntil) s.pairUntil = 0;
  if (s.restUntil && s.turn > s.restUntil) s.restUntil = 0;
  if (s.jackpotUntil && s.turn > s.jackpotUntil) {
    s.jackpotUntil = 0;
    s.restUntil = s.turn;
    s.charge = 0;
  }
  let slot: UgoSlot | null = null,
    playerHp = hp;
  if (s.domainUntil && s.turn > s.domainUntil) {
    s.domainUntil = 0;
    slot = drawSlot(s.luck, rng);
    s.charge = 0;
    if (slot.kind === "miss") {
      s.luck = bounded(s.luck - 20);
      s.failedSlots++;
    }
    if (slot.kind === "pair") {
      s.luck = bounded(s.luck + 15);
      s.pairUntil = s.turn + 1;
      playerHp = heal(hp, max, 0.3);
    }
    if (slot.kind === "jackpot") {
      s.jackpotUntil = s.turn + 1;
      playerHp = heal(hp, max, 0.8);
    }
  }
  return { state: s, playerHp, healed: playerHp - hp, slot, lethal: false };
}
const DICE = [
  [-10, -5, 0],
  [10, 5, 10],
  [-20, -15, 0],
  [20, 15, 15],
  [-40, -25, 0],
  [40, 25, 20],
] as const;
export function rollUgoDie(
  state: UgoState,
  hp: number,
  max: number,
  rng: Rng = Math.random,
) {
  if (state.die)
    return {
      state,
      playerHp: hp,
      healed: 0,
      opened: false,
      failedOpening: false,
      rolled: false,
    };
  const r = random(rng),
    p = isUgoJackpot(state) ? 0.5 + state.luck / 200 : 0.5;
  const face = isUgoJackpot(state)
    ? r < p
      ? 2 * (Math.min(2, Math.floor((r / p) * 3)) + 1)
      : 2 * Math.min(2, Math.floor(((r - p) / (1 - p)) * 3)) + 1
    : Math.floor(r * 6) + 1;
  const s: UgoState = { ...state },
    positive = face % 2 === 0;
  let opened = false,
    failedOpening = false,
    playerHp = hp;
  if (!positive) s.negatives++;
  else if (!isUgoDomain(s) && !isUgoJackpot(s) && !isUgoRest(s)) {
    s.charge++;
    if (s.charge >= 2) {
      s.charge = 0;
      if (random(rng) < 0.5) {
        s.domainUntil = s.turn + 1;
        opened = true;
        playerHp = heal(hp, max, 0.2);
      } else failedOpening = true;
    }
  }
  const row = DICE[face - 1],
    multiplier = positive && isUgoDomain(s) ? 2 : 1;
  s.die = {
    face,
    attack: row[0] * multiplier,
    defense: row[1] * multiplier,
    luckGain: row[2] * multiplier,
    positive,
  };
  s.luck = bounded(s.luck + s.die.luckGain);
  return {
    state: s,
    playerHp,
    healed: playerHp - hp,
    opened,
    failedOpening,
    rolled: true,
  };
}
export function markUgoAction(state: UgoState): UgoState {
  return state.acted ? state : { ...state, acted: true };
}
export function recordUgoHit(
  state: UgoState,
  critical: boolean,
  hp: number,
  max: number,
  enemyHp: number,
) {
  if (hp <= 0)
    return { state, playerHp: hp, healed: 0, attackGain: 0, luckGain: 0 };
  const jackpot = isUgoJackpot(state),
    attackGain = jackpot ? 12 : 3;
  const requestedLuck = jackpot ? (critical ? 24 : 6) : critical ? 6 : 3,
    luck = bounded(state.luck + requestedLuck);
  const playerHp =
    critical && enemyHp > 0 ? heal(hp, max, jackpot ? 0.1 : 0.05) : hp;
  return {
    state: { ...state, attackBonus: state.attackBonus + attackGain, luck },
    playerHp,
    healed: playerHp - hp,
    attackGain,
    luckGain: luck - state.luck,
  };
}
export function recoverUgoDamage(
  state: UgoState,
  before: number,
  after: number,
  max: number,
  enemyHp: number,
  source: "enemy" | "enemy-reflect" | "enemy-dot" | "self",
) {
  const healed =
    isUgoJackpot(state) && source !== "self" && after > 0 && enemyHp > 0
      ? Math.min(
          Math.max(0, max - after),
          Math.floor(Math.max(0, before - after) * 0.9),
        )
      : 0;
  return { playerHp: after + healed, healed };
}
export function canUseUltima(s: UgoState): boolean {
  return (
    !s.used &&
    !s.acted &&
    s.luck >= 60 &&
    s.negatives >= 2 &&
    s.failedSlots >= 1
  );
}
/** Automatic activation must leave positive HP after a possible heads cost. */
export function canAutoUltima(s: UgoState, hp: number, max: number): boolean {
  return (
    canUseUltima(s) &&
    Number.isFinite(hp) &&
    Number.isFinite(max) &&
    max > 0 &&
    hp > 0 &&
    hp <= max &&
    hp > Math.floor(max * 0.4)
  );
}
/** Neutral-die, noncritical estimate; heads replaces domain/pair/current die. */
export function ultimaFinisherWindow(s: UgoState, base: Stats, enemyDefense: number): number {
  if(!Number.isFinite(base.attack)||base.attack<=0||!Number.isFinite(enemyDefense)||enemyDefense<0)return 0;
  const projected=ugoStats(base,{...s,die:null,domainUntil:0,pairUntil:0,restUntil:0,jackpotUntil:s.turn+1});
  const window=2*calcDamage(projected.attack,enemyDefense,()=>1).dmg;
  return Number.isFinite(window)?window:0;
}
export function canAutoUltimaFinisher(s:UgoState,hp:number,max:number,base:Stats,enemyHp:number,enemyDefense:number):boolean {
  const window=ultimaFinisherWindow(s,base,enemyDefense);
  return canAutoUltima(s,hp,max)&&!isUgoJackpot(s)&&Number.isFinite(enemyHp)&&enemyHp>0&&window>0&&enemyHp<=window;
}
export function useUltima(
  state: UgoState,
  hp: number,
  max: number,
  rng: Rng = Math.random,
) {
  if (!canUseUltima(state))
    return {
      state,
      playerHp: hp,
      activated: false,
      heads: false,
      cost: 0,
      healed: 0,
      lethal: false,
    };
  const s = { ...state, used: true, charge: 0 };
  const heads = random(rng) < 0.5;
  if (!heads) {
    s.luck = bounded(s.luck - 40);
    s.curse = true;
    return {
      state: s,
      playerHp: hp,
      activated: true,
      heads,
      cost: 0,
      healed: 0,
      lethal: false,
    };
  }
  s.domainUntil = 0;
  s.pairUntil = 0;
  s.jackpotUntil = 0;
  s.restUntil = 0;
  s.deathAt = 0;
  const cost = Math.floor(max * 0.4),
    paid = Math.max(0, hp - cost);
  if (paid <= 0)
    return {
      state: s,
      playerHp: 0,
      activated: true,
      heads,
      cost,
      healed: 0,
      lethal: true,
    };
  s.jackpotUntil = s.turn + 1;
  s.deathAt = s.turn + 2;
  const playerHp = heal(paid, max, 0.8);
  return {
    state: s,
    playerHp,
    activated: true,
    heads,
    cost,
    healed: playerHp - paid,
    lethal: false,
  };
}
