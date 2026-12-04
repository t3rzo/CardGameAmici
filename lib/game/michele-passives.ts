import type { Stats } from './stats';
import { resolveTrap } from './trap';

export const MICHELE_NAME = 'Michele Castaldo';
export const TRANSFORMATION_MS = 5000;
export const SSJ3_IMAGE = '/images/michele-risveglio.png';
export interface MichelePassives {
  attacks: number;
  founderUsed: boolean;
  form: 'base' | 'charging' | 'ssj3';
}

/** Stato temporaneo: mai inserito nel salvataggio, e mai ereditato dai duo. */
export function createMichelePassives(name: string): MichelePassives | null {
  return name === MICHELE_NAME ? { attacks: 0, founderUsed: false, form: 'base' } : null;
}

export function passiveStats<T extends Stats>(base: T, state: MichelePassives | null): T {
  return state?.form === 'ssj3'
    ? { ...base, attack: base.attack * 166 / 100, defense: base.defense * 133 / 100 }
    : base;
}

/** Chiamare solo quando si infligge un attacco diretto, dopo Furia e critico. */
export function resolveMicheleAttack(state: MichelePassives | null, finalDamage: number) {
  if (!state) return { state, damage: finalDamage, empowered: false };
  const empowered = state.attacks === 2;
  return {
    state: { ...state, attacks: empowered ? 0 : state.attacks + 1 },
    damage: empowered ? Math.floor(finalDamage * 133 / 100) : finalDamage,
    empowered,
  };
}

/** Un solo colpo: difesa/critico già risolti. Il riflesso usa il danno intero, anche se Fondatore salva. */
export function resolveMicheleResponse(state: MichelePassives | null, damage: number, playerHp: number, enemyHp: number, maxHp: number, trap: number | null) {
  const hit = resolveTrap(damage, playerHp, enemyHp, trap);
  const founderActivated = !!state && !state.founderUsed && hit.playerHp <= 0 && playerHp > 0;
  const nextHp = founderActivated ? 1 : hit.playerHp;
  const outcome = nextHp <= 0 ? 'defeat' as const : hit.enemyHp <= 0 ? 'victory' as const : null;
  let nextState = state && { ...state, founderUsed: state.founderUsed || founderActivated };
  if (nextState?.form === 'base' && !outcome && nextHp * 100 < maxHp * 33) {
    nextState = { ...nextState, form: 'charging' };
  }
  return { ...hit, playerHp: nextHp, outcome, state: nextState, founderActivated };
}

export function completeMicheleTransformation(state: MichelePassives | null, playerHp: number, maxHp: number) {
  if (state?.form !== 'charging' || playerHp <= 0) return { state, playerHp, healed: 0 };
  const nextHp = Math.min(maxHp, playerHp + Math.floor(maxHp * 63 / 100));
  return { state: { ...state, form: 'ssj3' as const }, playerHp: nextHp, healed: nextHp - playerHp };
}
