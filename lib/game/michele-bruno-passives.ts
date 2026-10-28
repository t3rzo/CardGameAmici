import type { Stats } from './stats';

export interface MicheleBrunoPassives {
  normalAttacks: number;
  activeSkills: number;
  completed: boolean;
  pendingHeal: number | null;
}

/** Stato esclusivo del duo, creato nuovamente per ogni scontro e mai salvato. */
export function createMicheleBrunoPassives(name: string): MicheleBrunoPassives | null {
  return name === 'Michele e Bruno'
    ? { normalAttacks: 0, activeSkills: 0, completed: false, pendingHeal: null }
    : null;
}

/** Chiamare dopo l'esecuzione di un'azione valida: Furia è soltanto una skill. */
export function recordDuoAction(state: MicheleBrunoPassives | null, action: 'attack' | 'skill'): MicheleBrunoPassives | null {
  if (!state || state.completed) return state;
  const normalAttacks = Math.min(1, state.normalAttacks + Number(action === 'attack'));
  const activeSkills = Math.min(2, state.activeSkills + Number(action === 'skill'));
  return { ...state, normalAttacks, activeSkills, completed: normalAttacks === 1 && activeSkills === 2 };
}

export function duoStats<T extends Stats>(base: T, state: MicheleBrunoPassives | null): T {
  return state?.completed ? { ...base, attack: base.attack * 120 / 100, defense: base.defense * 120 / 100 } : base;
}

/** Solo HP realmente persi per un attacco diretto nemico, dopo difesa e Scudo. */
export function queueBreeze(state: MicheleBrunoPassives | null, damageLost: number, maxHp: number): MicheleBrunoPassives | null {
  return state && { ...state, pendingHeal: Math.floor(Math.min(Math.max(0, damageLost) * 25 / 100, maxHp * 8 / 100)) };
}

/** Una volta a inizio turno, mai fra le azioni di Rapidità e mai dopo un esito. */
export function consumeBreeze(state: MicheleBrunoPassives | null, playerHp: number, maxHp: number, enemyHp: number) {
  const nextHp = playerHp > 0 && enemyHp > 0
    ? Math.min(maxHp, playerHp + (state?.pendingHeal ?? 0)) : playerHp;
  return { state: state && { ...state, pendingHeal: null }, playerHp: nextHp, healed: nextHp - playerHp };
}

export function clearDuoPassives(state: MicheleBrunoPassives | null): MicheleBrunoPassives | null {
  return state && createMicheleBrunoPassives('Michele e Bruno');
}
