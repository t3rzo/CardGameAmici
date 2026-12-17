/**
 * Regole tattiche condivise (PvE, Sandbox di prova e PvP Multiplayer):
 * - Guardia & Contrattacco (Guard-Counter) con ricarica di 1 turno anti-stallo
 * - Telegrafia Carica Letale dei Boss (avviso con 1 turno di anticipo, colpo ×1.5)
 */

export const GUARD_DAMAGE_REDUCTION = 0.5;
export const GUARD_COUNTER_ATK_RATIO = 0.6;
export const GUARD_COUNTER_DEF_RATIO = 0.35;
export const GUARD_COOLDOWN_TURNS = 1;

export const BOSS_TELEGRAPH_MULTIPLIER = 1.5;
export const BOSS_TELEGRAPH_CYCLE = 3;
export const BOSS_TELEGRAPH_HP_THRESHOLD = 0.5;

export function canUseGuard(guardCooldown: number): boolean {
  return guardCooldown <= 0;
}

export function tickGuardCooldown(guardCooldown: number): number {
  return Math.max(0, Math.floor(guardCooldown) - 1);
}

/** Riduce il danno in ingresso del 50% quando il difensore è in posizione di Guardia. */
export function computeGuardedDamage(incomingDmg: number): { dmg: number; mitigated: number } {
  if (incomingDmg <= 0) return { dmg: 0, mitigated: 0 };
  const dmg = Math.max(1, Math.floor(incomingDmg * (1 - GUARD_DAMAGE_REDUCTION)));
  const mitigated = Math.max(0, incomingDmg - dmg);
  return { dmg, mitigated };
}

/** Calcola il danno del contrattacco deterministico (~60% ATK contro difesa attenuata). */
export function computeGuardCounterDamage(defenderAttack: number, attackerDefense: number): number {
  return Math.max(
    3,
    Math.floor(defenderAttack * GUARD_COUNTER_ATK_RATIO - attackerDefense * GUARD_COUNTER_DEF_RATIO),
  );
}

export interface BossTelegraphCheck {
  isBoss: boolean;
  /** Numero del prossimo attacco nemico (1-indexed, es. 3, 6, 9...). */
  nextEnemyAttackNumber: number;
  enemyHp: number;
  enemyMaxHp: number;
  thresholdTelegraphUsed: boolean;
  forcedTelegraph?: boolean;
}

export interface BossTelegraphDecision {
  active: boolean;
  reason: 'cycle' | 'threshold' | 'sandbox' | null;
  consumesThreshold: boolean;
}

/** Determina se il boss (o il manichino in modalità prova) telegrafa una Carica Letale per il turno successivo. */
export function evaluateBossTelegraph(opts: BossTelegraphCheck): BossTelegraphDecision {
  if (opts.enemyHp <= 0) {
    return { active: false, reason: null, consumesThreshold: false };
  }
  if (opts.forcedTelegraph) {
    return { active: true, reason: 'sandbox', consumesThreshold: false };
  }
  if (!opts.isBoss) {
    return { active: false, reason: null, consumesThreshold: false };
  }
  if (
    !opts.thresholdTelegraphUsed &&
    opts.enemyMaxHp > 0 &&
    opts.enemyHp <= opts.enemyMaxHp * BOSS_TELEGRAPH_HP_THRESHOLD
  ) {
    return { active: true, reason: 'threshold', consumesThreshold: true };
  }
  if (opts.nextEnemyAttackNumber >= BOSS_TELEGRAPH_CYCLE && opts.nextEnemyAttackNumber % BOSS_TELEGRAPH_CYCLE === 0) {
    return { active: true, reason: 'cycle', consumesThreshold: false };
  }
  return { active: false, reason: null, consumesThreshold: false };
}

/** Applica il moltiplicatore ×1.5 di una Carica Letale telegrafata. */
export function applyTelegraphMultiplier(dmg: number, telegraphed: boolean): { dmg: number; bonus: number } {
  if (!telegraphed || dmg <= 0) return { dmg, bonus: 0 };
  const boosted = Math.max(dmg + 1, Math.floor(dmg * BOSS_TELEGRAPH_MULTIPLIER));
  return { dmg: boosted, bonus: boosted - dmg };
}
