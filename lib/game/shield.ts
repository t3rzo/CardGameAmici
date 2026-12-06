import { calcDamage } from './battle';
import type { Rng } from './gacha';

export interface ShieldEffect {
  defenseBonus: number;
  remainingTurns: number;
}

export function shieldDefense(baseDefense: number, shield: ShieldEffect | null): number {
  return shield && shield.remainingTurns > 0 ? baseDefense * (1 + shield.defenseBonus) : baseDefense;
}

/** Una durata corrisponde a una risposta nemica, consumata dopo averne calcolato il danno. */
export function resolveShieldedHit(attack: number, defense: number, shield: ShieldEffect | null, rng: Rng = Math.random, critChance?: number) {
  const hit = calcDamage(attack, shieldDefense(defense, shield), rng, false, critChance);
  const next = shield && shield.remainingTurns > 1
    ? { ...shield, remainingTurns: shield.remainingTurns - 1 }
    : null;
  return { ...hit, shield: next };
}
