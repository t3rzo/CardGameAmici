import type { Stats } from './stats';

export const ANTONIO_IMAGE = '/images/antonio-rinforzi.jpg';
export const CANINE_TRANSFORMATION_MS = 3000;
export interface AntonioPassives {
  skillStep: 0 | 1;
  reinforcements: 'ready' | 'charging' | 'active' | 'spent';
  turnsRemaining: number;
  reinforcedTurn: boolean;
  rapidityPending: boolean;
  bleedReady: boolean;
  bleedTurns: number;
}

/** Stato esclusivo dello scontro, mai trasferito al salvataggio o ai duo. */
export function createAntonioPassives(name: string): AntonioPassives | null {
  return name === 'Antonio Marino' ? { skillStep: 0, reinforcements: 'ready', turnsRemaining: 0, reinforcedTurn: false, rapidityPending: false, bleedReady: false, bleedTurns: 0 } : null;
}

/** Bonus additivi sull'ATK equipaggiato; lettura innocua anche per le anteprime. */
export function antonioStats<T extends Stats>(base: T, state: AntonioPassives | null, offensive = false): T {
  if (!state) return base;
  const percent = (state.reinforcements === 'active' ? 30 : 0) + (offensive ? 15 * (state.skillStep + 1) : 0);
  return percent ? { ...base, attack: base.attack * (100 + percent) / 100 } : base;
}

/** Solo dopo una skill offensiva effettivamente eseguita, mai per normali o supporto. */
export function consumePopolano(state: AntonioPassives | null): AntonioPassives | null {
  return state && { ...state, skillStep: state.skillStep === 0 ? 1 : 0 };
}

export function checkCanineActivation(state: AntonioPassives | null, playerHp: number, enemyHp: number, maxHp: number, damageTaken: number) {
  const activated = !!state && state.reinforcements === 'ready' && damageTaken > 0 && playerHp > 0 && enemyHp > 0 && playerHp * 100 < maxHp * 30;
  return { activated, state: activated ? { ...state!, reinforcements: 'charging' as const, turnsRemaining: 2, rapidityPending: true, bleedReady: true } : state };
}

export function completeCanineActivation(state: AntonioPassives | null): AntonioPassives | null {
  return state?.reinforcements === 'charging' ? { ...state, reinforcements: 'active' } : state;
}

export function beginAntonioTurn(state: AntonioPassives | null) {
  const active = state?.reinforcements === 'active';
  return { rapidity: !!active && !!state?.rapidityPending, state: state && { ...state, reinforcedTurn: active, rapidityPending: active ? false : state.rapidityPending } };
}

/** Una chiusura per turno, dopo l'ultima azione, mai fra le due azioni di Rapidità. */
export function endAntonioTurn(state: AntonioPassives | null): AntonioPassives | null {
  if (!state?.reinforcedTurn) return state;
  const turnsRemaining = Math.max(0, state.turnsRemaining - 1);
  return { ...state, reinforcedTurn: false, turnsRemaining, reinforcements: turnsRemaining ? 'active' : 'spent', bleedReady: turnsRemaining > 0 && state.bleedReady };
}

export function applyCanineBleed(state: AntonioPassives | null, playerHp: number, enemyHp: number): AntonioPassives | null {
  return state?.reinforcements === 'active' && state.bleedReady && playerHp > 0 && enemyHp > 0 ? { ...state, bleedReady: false, bleedTurns: 3 } : state;
}

export function canineEnemyAttack(attack: number, state: AntonioPassives | null) {
  return state && state.bleedTurns > 0 ? attack * 90 / 100 : attack;
}

/** Chiamare dopo attacco nemico e riflessi, anche se Antonio è caduto: doppio KO resta sconfitta. */
export function resolveCanineBleed(state: AntonioPassives | null, enemyHp: number, maxHp: number) {
  if (!state || state.bleedTurns <= 0) return { state, enemyHp, damage: 0 };
  const damage = enemyHp > 0 ? Math.floor(Math.min(maxHp * 5 / 100, 15)) : 0;
  return { state: { ...state, bleedTurns: state.bleedTurns - 1 }, enemyHp: enemyHp - damage, damage };
}

export function clearAntonioEffects(state: AntonioPassives | null): AntonioPassives | null {
  return state && { ...state, skillStep: 0, reinforcements: state.reinforcements === 'ready' ? 'ready' : 'spent', turnsRemaining: 0, reinforcedTurn: false, rapidityPending: false, bleedReady: false, bleedTurns: 0 };
}
