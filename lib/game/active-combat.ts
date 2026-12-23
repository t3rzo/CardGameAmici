/**
 * Motore puro e deterministico per il kit attivo a 4 mosse:
 * - Energia (0..100) generata da Attacco (+25), Guardia (+20), Skill (+15) e danni subiti (+15)
 * - Ricarica Skill Firma
 * - Effetti tattici: Scudo, Sanguinamento, Ustione, Rottura Difesa, Buff ATT, Stordimento
 */
import type { CharacterActiveMove, SkillVfxKind } from '../data/character-skills';
import { calcDamage } from './battle';
import type { Rng } from './gacha';
import type { Stats } from './stats';

export const MAX_ENERGY = 100;
export const ENERGY_ON_ATTACK = 25;
export const ENERGY_ON_GUARD = 20;
export const ENERGY_ON_SKILL = 15;
export const ENERGY_ON_HIT_TAKEN = 15;

export interface ActiveStatusState {
  shield: number;
  bleed: { dmg: number; turns: number } | null;
  burn: { dmg: number; turns: number } | null;
  armorBreak: { ratio: number; turns: number } | null;
  atkBuff: { ratio: number; turns: number } | null;
  defBuff?: { ratio: number; turns: number } | null;
  counter?: { ratio: number; turns: number } | null;
  taunt?: { turns: number; reduction: number } | null;
  stunned: boolean;
}

export interface ActiveSkillRuntime {
  energy: number;
  skillCooldown: number;
  status: ActiveStatusState;
}

export function createActiveStatus(): ActiveStatusState {
  return {
    shield: 0,
    bleed: null,
    burn: null,
    armorBreak: null,
    atkBuff: null,
    stunned: false,
  };
}

export function createActiveSkillRuntime(): ActiveSkillRuntime {
  return {
    energy: 0,
    skillCooldown: 0,
    status: createActiveStatus(),
  };
}

export function cloneActiveStatus(status: ActiveStatusState): ActiveStatusState {
  const cloned: ActiveStatusState = {
    shield: status.shield,
    bleed: status.bleed ? { ...status.bleed } : null,
    burn: status.burn ? { ...status.burn } : null,
    armorBreak: status.armorBreak ? { ...status.armorBreak } : null,
    atkBuff: status.atkBuff ? { ...status.atkBuff } : null,
    stunned: status.stunned,
  };
  if (status.defBuff !== undefined) cloned.defBuff = status.defBuff ? { ...status.defBuff } : null;
  if (status.counter !== undefined) cloned.counter = status.counter ? { ...status.counter } : null;
  if (status.taunt !== undefined) cloned.taunt = status.taunt ? { ...status.taunt } : null;
  return cloned;
}

export function cloneActiveRuntime(rt: ActiveSkillRuntime): ActiveSkillRuntime {
  return {
    energy: rt.energy,
    skillCooldown: rt.skillCooldown,
    status: cloneActiveStatus(rt.status),
  };
}

export function addEnergy(rt: ActiveSkillRuntime, delta: number): number {
  const safe = Number.isFinite(delta) ? Math.round(delta) : 0;
  rt.energy = Math.min(MAX_ENERGY, Math.max(0, rt.energy + safe));
  return rt.energy;
}

export function canUseSignatureSkill(rt: ActiveSkillRuntime): boolean {
  return rt.skillCooldown <= 0;
}

export function canUseUltimate(rt: ActiveSkillRuntime): boolean {
  return rt.energy >= MAX_ENERGY;
}

export function tickSkillCooldown(rt: ActiveSkillRuntime): void {
  if (rt.skillCooldown > 0) rt.skillCooldown = Math.max(0, rt.skillCooldown - 1);
}

/** Applica Buff ATT/DIF e Rottura Difesa alle statistiche effettive di combattimento. */
export function effectiveActiveStats<T extends Stats>(base: T, status: ActiveStatusState): T {
  const atkMult = status.atkBuff ? 1 + status.atkBuff.ratio : 1;
  const defBreakMult = status.armorBreak ? Math.max(0.25, 1 - status.armorBreak.ratio) : 1;
  const defBuffMult = status.defBuff ? 1 + status.defBuff.ratio : 1;
  return {
    ...base,
    attack: Math.max(1, Math.round(base.attack * atkMult * 10) / 10),
    defense: Math.max(0, Math.round(base.defense * defBreakMult * defBuffMult * 10) / 10),
  };
}

/** Assorbe il danno in ingresso tramite lo Scudo attivo prima di intaccare gli HP. */
export function absorbWithShield(
  status: ActiveStatusState,
  incomingDmg: number,
): { remainingDmg: number; absorbed: number } {
  if (incomingDmg <= 0 || status.shield <= 0) {
    return { remainingDmg: Math.max(0, incomingDmg), absorbed: 0 };
  }
  const absorbed = Math.min(status.shield, incomingDmg);
  status.shield = Math.max(0, status.shield - absorbed);
  return { remainingDmg: Math.max(0, incomingDmg - absorbed), absorbed };
}

export interface TurnStartStatusResult {
  hpAfter: number;
  dotDamage: number;
  bleedDamage: number;
  burnDamage: number;
  stunned: boolean;
  callouts: string[];
}

/** Risolve Sanguinamento, Ustione, durata buff/debuff e Stordimento a inizio turno del combattente. */
export function resolveTurnStartStatus(
  status: ActiveStatusState,
  currentHp: number,
): TurnStartStatusResult {
  let hp = Math.max(0, currentHp);
  let bleedDamage = 0;
  let burnDamage = 0;
  const callouts: string[] = [];

  if (status.bleed && status.bleed.turns > 0 && hp > 0) {
    bleedDamage = Math.min(hp, Math.max(1, status.bleed.dmg));
    hp = Math.max(0, hp - bleedDamage);
    callouts.push(`🩸 −${bleedDamage}`);
    status.bleed.turns -= 1;
    if (status.bleed.turns <= 0) status.bleed = null;
  }

  if (status.burn && status.burn.turns > 0 && hp > 0) {
    burnDamage = Math.min(hp, Math.max(1, status.burn.dmg));
    hp = Math.max(0, hp - burnDamage);
    callouts.push(`🔥 −${burnDamage}`);
    status.burn.turns -= 1;
    if (status.burn.turns <= 0) status.burn = null;
  }

  if (status.armorBreak) {
    status.armorBreak.turns -= 1;
    if (status.armorBreak.turns <= 0) status.armorBreak = null;
  }
  if (status.atkBuff) {
    status.atkBuff.turns -= 1;
    if (status.atkBuff.turns <= 0) status.atkBuff = null;
  }
  if (status.defBuff) {
    status.defBuff.turns -= 1;
    if (status.defBuff.turns <= 0) status.defBuff = null;
  }
  if (status.counter) {
    status.counter.turns -= 1;
    if (status.counter.turns <= 0) status.counter = null;
  }
  if (status.taunt) {
    status.taunt.turns -= 1;
    if (status.taunt.turns <= 0) status.taunt = null;
  }

  const stunned = status.stunned;
  if (stunned) {
    status.stunned = false;
    callouts.push('⚡ STORDITO!');
  }

  return {
    hpAfter: hp,
    dotDamage: bleedDamage + burnDamage,
    bleedDamage,
    burnDamage,
    stunned,
    callouts,
  };
}

export interface SkillExecutionInput {
  move: CharacterActiveMove;
  casterStats: Stats;
  targetStats: Stats;
  casterMaxHp: number;
  targetMaxHp: number;
  casterStatus: ActiveStatusState;
  targetStatus: ActiveStatusState;
  critChance: number;
  damageBonusMult?: number;
  rng?: Rng;
}

export interface SkillExecutionOutcome {
  totalDamage: number;
  hitDamages: number[];
  isCrit: boolean;
  absorbedByShield: number;
  healAmount: number;
  shieldGained: number;
  appliedStun: boolean;
  appliedBreak: boolean;
  appliedDot: 'bleed' | 'burn' | null;
  appliedAtkBuff: boolean;
  vfx: SkillVfxKind;
  accentColor: string;
  callouts: string[];
}

/** Esegue una Skill Firma o Ultima in modo deterministico, aggiornando gli status di caster e bersaglio. */
export function resolveActiveMoveExecution(input: SkillExecutionInput): SkillExecutionOutcome {
  const {
    move,
    casterMaxHp,
    targetMaxHp,
    casterStatus,
    targetStatus,
    critChance,
    damageBonusMult = 1,
    rng = Math.random,
  } = input;

  const callouts: string[] = [];

  // Applica eventuali buff offensivi prima del calcolo danno se la mossa colpisce
  let appliedAtkBuff = false;
  if (move.atkBuff) {
    casterStatus.atkBuff = { ratio: move.atkBuff.ratio, turns: move.atkBuff.turns };
    appliedAtkBuff = true;
    callouts.push(`⬆️ ATT +${Math.round(move.atkBuff.ratio * 100)}%`);
  }

  const effCaster = effectiveActiveStats(input.casterStats, casterStatus);
  const effTarget = effectiveActiveStats(input.targetStats, targetStatus);

  const hits = Math.max(1, move.hits ?? 1);
  const hitDamages: number[] = [];
  let rawTotal = 0;
  let anyCrit = false;

  if (move.damageMultiplier > 0) {
    const perHitMult = (move.damageMultiplier * damageBonusMult) / hits;
    for (let i = 0; i < hits; i++) {
      const rolled = calcDamage(
        effCaster.attack,
        effTarget.defense,
        rng,
        Boolean(move.guaranteedCrit && i === hits - 1),
        critChance,
      );
      const hitDmg = Math.max(2, Math.round(rolled.dmg * perHitMult));
      hitDamages.push(hitDmg);
      rawTotal += hitDmg;
      if (rolled.isCrit) anyCrit = true;
    }
  }

  const { remainingDmg, absorbed } = absorbWithShield(targetStatus, rawTotal);

  let healAmount = 0;
  if (move.healPctMaxHp && move.healPctMaxHp > 0) {
    healAmount += Math.max(1, Math.round(casterMaxHp * move.healPctMaxHp));
  }
  if (move.lifestealPct && move.lifestealPct > 0 && remainingDmg > 0) {
    healAmount += Math.max(1, Math.round(remainingDmg * move.lifestealPct));
  }
  if (healAmount > 0) {
    callouts.push(`+${healAmount} HP`);
  }

  let shieldGained = 0;
  if (move.shieldPctMaxHp && move.shieldPctMaxHp > 0) {
    shieldGained = Math.max(5, Math.round(casterMaxHp * move.shieldPctMaxHp));
    casterStatus.shield = Math.min(Math.round(casterMaxHp * 0.65), casterStatus.shield + shieldGained);
    callouts.push(`🛡️ +${shieldGained}`);
  }

  let appliedBreak = false;
  if (move.armorBreak) {
    targetStatus.armorBreak = { ratio: move.armorBreak.ratio, turns: move.armorBreak.turns };
    appliedBreak = true;
    callouts.push('💔 DIF −');
  }

  let appliedDot: 'bleed' | 'burn' | null = null;
  if (move.dot) {
    const capBase = Math.min(targetMaxHp, Math.max(casterMaxHp * 2.5, 400));
    const tickDmg = Math.max(4, Math.round(capBase * move.dot.pctMaxHp));
    if (move.dot.kind === 'bleed') {
      targetStatus.bleed = { dmg: tickDmg, turns: move.dot.turns };
      callouts.push('🩸 SANGUINA');
    } else {
      targetStatus.burn = { dmg: tickDmg, turns: move.dot.turns };
      callouts.push('🔥 USTIONE');
    }
    appliedDot = move.dot.kind;
  }

  let appliedStun = false;
  if (move.stun) {
    targetStatus.stunned = true;
    appliedStun = true;
    callouts.push('⚡ STUN!');
  }

  return {
    totalDamage: remainingDmg,
    hitDamages,
    isCrit: anyCrit,
    absorbedByShield: absorbed,
    healAmount,
    shieldGained,
    appliedStun,
    appliedBreak,
    appliedDot,
    appliedAtkBuff,
    vfx: move.vfx,
    accentColor: move.accentColor,
    callouts,
  };
}

export interface CompactStatusIcon {
  id: string;
  icon: string;
  value?: string;
  tone: 'shield' | 'bleed' | 'burn' | 'break' | 'buff' | 'stun' | 'def' | 'counter' | 'taunt';
}

/** Icone compatte non discorsive per l'HUD dentro la mappa. */
export function compactStatusIcons(status: ActiveStatusState): CompactStatusIcon[] {
  const out: CompactStatusIcon[] = [];
  if (status.shield > 0) out.push({ id: 'shield', icon: '🛡️', value: `${status.shield}`, tone: 'shield' });
  if (status.atkBuff) out.push({ id: 'buff', icon: '⬆️', value: `${status.atkBuff.turns}`, tone: 'buff' });
  if (status.defBuff) out.push({ id: 'def', icon: '🔷', value: `${status.defBuff.turns}`, tone: 'def' });
  if (status.counter) out.push({ id: 'counter', icon: '⚔️', value: `${status.counter.turns}`, tone: 'counter' });
  if (status.taunt) out.push({ id: 'taunt', icon: '🎯', value: `${status.taunt.turns}`, tone: 'taunt' });
  if (status.armorBreak) out.push({ id: 'break', icon: '💔', value: `${status.armorBreak.turns}`, tone: 'break' });
  if (status.bleed) out.push({ id: 'bleed', icon: '🩸', value: `${status.bleed.turns}`, tone: 'bleed' });
  if (status.burn) out.push({ id: 'burn', icon: '🔥', value: `${status.burn.turns}`, tone: 'burn' });
  if (status.stunned) out.push({ id: 'stun', icon: '⚡', tone: 'stun' });
  return out;
}
