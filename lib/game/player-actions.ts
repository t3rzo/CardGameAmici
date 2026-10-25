/** Decide il seguito di un'azione senza programmare timer o assegnare ricompense. */
export function resolvePlayerAction(actionsRemaining: number, enemyHp: number, flee = false) {
  if (enemyHp <= 0) return { actionsRemaining: 0, next: 'victory' as const };
  const remaining = flee ? 0 : Math.max(0, actionsRemaining - 1);
  return { actionsRemaining: remaining, next: remaining > 0 ? 'player' as const : 'enemy' as const };
}
