import type { GameSaveV1 } from '../save';

export const MAX_CARD_MASTERY_LEVEL = 20;

/** XP necessari per passare dal livello di maestria corrente al successivo. */
export function cardMasteryXpNeeded(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return safe * 50;
}

/** Titolo cosmetico di maestria (non altera le statistiche PvP). */
export function cardMasteryTitle(level: number): string {
  if (level >= 20) return 'Leggenda';
  if (level >= 15) return 'Campione';
  if (level >= 10) return 'Maestro';
  if (level >= 6) return 'Veterano';
  if (level >= 3) return 'Rodato';
  return 'Esordiente';
}

export interface CardMasteryUpdate {
  name: string;
  levelBefore: number;
  levelAfter: number;
  xpAfter: number;
  leveledUp: boolean;
}

/**
 * Assegna XP di Maestria alle carte possedute che hanno partecipato a uno scontro vinto.
 * Puramente cosmetico/di progressione: usa i campi `level` e `xp` già presenti in `GameSaveV1.collection`.
 */
export function awardCardMasteryXp(
  save: GameSaveV1,
  cardNames: readonly string[],
  xpGain: number,
): { save: GameSaveV1; updates: CardMasteryUpdate[] } {
  const amount = Number.isFinite(xpGain) ? Math.floor(xpGain) : 0;
  if (amount <= 0) return { save, updates: [] };

  const unique = [...new Set(cardNames)].filter((name) => Object.hasOwn(save.collection, name));
  if (unique.length === 0) return { save, updates: [] };

  const collection = { ...save.collection };
  const updates: CardMasteryUpdate[] = [];
  let changed = false;

  for (const name of unique) {
    const entry = collection[name];
    const levelBefore = Math.max(1, entry.level);
    let level = levelBefore;
    let xp = Math.max(0, entry.xp);

    if (level >= MAX_CARD_MASTERY_LEVEL) {
      if (xp !== 0) {
        collection[name] = { ...entry, level: MAX_CARD_MASTERY_LEVEL, xp: 0 };
        changed = true;
      }
      updates.push({ name, levelBefore, levelAfter: MAX_CARD_MASTERY_LEVEL, xpAfter: 0, leveledUp: false });
      continue;
    }

    xp += amount;
    while (level < MAX_CARD_MASTERY_LEVEL && xp >= cardMasteryXpNeeded(level)) {
      xp -= cardMasteryXpNeeded(level);
      level += 1;
    }
    if (level >= MAX_CARD_MASTERY_LEVEL) xp = 0;

    collection[name] = { ...entry, level, xp };
    changed = true;
    updates.push({ name, levelBefore, levelAfter: level, xpAfter: xp, leveledUp: level > levelBefore });
  }

  return { save: changed ? { ...save, collection } : save, updates };
}
