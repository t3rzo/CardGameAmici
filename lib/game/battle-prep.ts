import { imageUrl } from '../assets';
import type { Enemy } from '../data/enemies';
import { squadCost, SQUAD_MAX_SIZE } from './squad';

export interface DropProjection {
  ok: boolean;
  nextSquad: string[];
  totalCost: number;
  costCap: number | null;
  error?: string;
}

/** Risolve l'URL reale della foto nemico (supporta anche le squadre fantasma). */
export function resolveEnemyPhotoUrl(enemy: Pick<Enemy, 'nome' | 'img'> & { portraitUrl?: string }): string {
  if (enemy.portraitUrl) return enemy.portraitUrl;
  if (enemy.img) return `/images/${encodeURIComponent(enemy.img)}`;
  return imageUrl(enemy.nome);
}

/**
 * Calcola il risultato di un drop nella griglia squadra (slot 0 = Titolare, 1-2 = Staffetta)
 * verificando il limite di budget (es. 10) senza mai duplicare carte.
 */
export function projectedDropResult(
  squadNames: readonly string[],
  targetSlot: number,
  droppedCardName: string,
  options: { costCap: number | null; maxSize?: number },
): DropProjection {
  const maxSize = options.maxSize ?? SQUAD_MAX_SIZE;
  const clampedSlot = Math.max(0, Math.min(maxSize - 1, targetSlot));
  const nextSquad = [...squadNames];
  const existingIndex = nextSquad.indexOf(droppedCardName);

  if (existingIndex !== -1) {
    if (clampedSlot < nextSquad.length) {
      const displaced = nextSquad[clampedSlot];
      nextSquad[clampedSlot] = droppedCardName;
      nextSquad[existingIndex] = displaced;
    } else {
      nextSquad.splice(existingIndex, 1);
      nextSquad.push(droppedCardName);
    }
  } else if (clampedSlot < nextSquad.length) {
    nextSquad[clampedSlot] = droppedCardName;
  } else if (nextSquad.length < maxSize) {
    nextSquad.push(droppedCardName);
  }

  const totalCost = squadCost(nextSquad);
  const costCap = options.costCap;
  const exceedsCap = costCap !== null && totalCost > costCap;

  return {
    ok: !exceedsCap,
    nextSquad,
    totalCost,
    costCap,
    error: exceedsCap
      ? `Budget ${costCap} superato: ${droppedCardName} porta il costo a ${totalCost}/${costCap}. Libera uno slot o sostituisci una carta più costosa.`
      : undefined,
  };
}

/** Rimuove una carta di riserva (slot > 0) lasciando sempre almeno il Titolare. */
export function removeSquadSlot(squadNames: readonly string[], slotIndex: number): string[] {
  if (slotIndex <= 0 || slotIndex >= squadNames.length) return [...squadNames];
  return squadNames.filter((_, idx) => idx !== slotIndex);
}
