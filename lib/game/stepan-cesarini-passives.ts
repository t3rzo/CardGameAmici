export interface StepanCesariniPassives {
  attacks: number;
  reunionUsed: boolean;
}

/** Solo questo duo: stato locale, ricreato per ogni incontro e mai salvato. */
export function createStepanCesariniPassives(name: string): StepanCesariniPassives | null {
  return name === 'Stepan e Cesarini' ? { attacks: 0, reunionUsed: false } : null;
}

/** Solo attacchi diretti validi, dopo Furia e critico. Nessuna cura prima dell'autodanno. */
export function resolveStepanAttack(state: StepanCesariniPassives | null, finalDamage: number, playerHp: number, enemyHp: number) {
  const empowered = !!state && state.attacks < 3;
  const damage = empowered ? Math.floor(finalDamage * 150 / 100) : finalDamage;
  const hpLost = Math.min(Math.max(0, enemyHp), Math.max(0, damage));
  const selfDamage = empowered ? Math.floor(hpLost * 15 / 100) : 0;
  return {
    state: state && { ...state, attacks: Math.min(3, state.attacks + 1) },
    damage, selfDamage, empowered,
    enemyHp: enemyHp - damage,
    playerHp: playerHp - selfDamage,
  };
}

/** Una verifica dopo TUTTI i danni dell'azione; l'esito precede sempre il recupero. */
export function resolveRimpatriata(state: StepanCesariniPassives | null, playerHp: number, enemyHp: number, maxHp: number, damageTaken: number) {
  const outcome = playerHp <= 0 ? 'defeat' as const : enemyHp <= 0 ? 'victory' as const : null;
  const activated = !!state && !state.reunionUsed && !outcome && damageTaken > 0 && playerHp * 2 < maxHp;
  const nextHp = activated ? Math.min(maxHp, playerHp + Math.floor(maxHp * 30 / 100)) : playerHp;
  return {
    state: state && { ...state, reunionUsed: state.reunionUsed || activated },
    playerHp: nextHp, healed: nextHp - playerHp, activated, outcome,
  };
}
