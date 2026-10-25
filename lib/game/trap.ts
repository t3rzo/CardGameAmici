/** Usa il danno finale già calcolato; nessun nuovo critico, difesa o limite agli HP residui. */
export function resolveTrap(damage: number, playerHp: number, enemyHp: number, trap: number | null) {
  const reflected = trap === null ? 0 : Math.floor(damage * trap);
  const nextPlayerHp = playerHp - damage;
  const nextEnemyHp = enemyHp - reflected;
  const outcome = nextPlayerHp <= 0 ? 'defeat' as const : nextEnemyHp <= 0 ? 'victory' as const : null;
  return { playerHp: nextPlayerHp, enemyHp: nextEnemyHp, reflected, trap: null, outcome };
}
