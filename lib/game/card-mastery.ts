import type { GameSaveV1 } from '../save';

export const MAX_CARD_MASTERY_LEVEL = 50;
export const MAX_CARD_LEVEL = MAX_CARD_MASTERY_LEVEL;
export const LEVEL_ATK_BONUS_PER_LEVEL = 0.04;
export const LEVEL_HP_DEF_BONUS_PER_LEVEL = 0.03;

/** Clamp sicuro del livello carta nell'intervallo 1..50. */
export function clampCardLevel(level: number | undefined): number {
  if (typeof level !== 'number' || !Number.isFinite(level)) return 1;
  return Math.min(MAX_CARD_MASTERY_LEVEL, Math.max(1, Math.floor(level)));
}

/** Moltiplicatori reali di combattimento per il livello della carta (+4% ATT, +3% HP/DIF per livello oltre il Lv. 1). */
export function cardLevelMultipliers(level: number | undefined): { attack: number; health: number; defense: number } {
  const lv = clampCardLevel(level);
  const delta = lv - 1;
  return {
    attack: 1 + delta * LEVEL_ATK_BONUS_PER_LEVEL,
    health: 1 + delta * LEVEL_HP_DEF_BONUS_PER_LEVEL,
    defense: 1 + delta * LEVEL_HP_DEF_BONUS_PER_LEVEL,
  };
}

/** Costo di potenziamento diretto in Collezione per salire di 1 livello (in Fragment oppure Polvere di Risonanza). */
export function cardLevelUpCost(currentLevel: number): { fragments: number; dust: number } | null {
  const lv = clampCardLevel(currentLevel);
  if (lv >= MAX_CARD_MASTERY_LEVEL) return null;
  return {
    fragments: 25 + (lv - 1) * 12,
    dust: 8 + (lv - 1) * 4,
  };
}

/** Legge il livello corrente della carta dalla collezione salvata (default 1). */
export function getCardLevel(collection: Readonly<Record<string, { level?: number }>> | undefined, cardName: string): number {
  if (!collection || !Object.hasOwn(collection, cardName)) return 1;
  return clampCardLevel(collection[cardName]?.level);
}

/** XP necessari per passare dal livello corrente al successivo. */
export function cardMasteryXpNeeded(level: number): number {
  const safe = Math.max(1, Math.floor(level));
  return safe * 50;
}

/** Titolo del grado della carta in base al livello. */
export function cardMasteryTitle(level: number): string {
  if (level >= 40) return 'Leggenda';
  if (level >= 25) return 'Mito';
  if (level >= 15) return 'Campione';
  if (level >= 10) return 'Maestro';
  if (level >= 6) return 'Veterano';
  if (level >= 3) return 'Rodato';
  return 'Esordiente';
}

export type LevelUpCurrency = 'fragments' | 'dust';

export type PowerUpCardResult =
  | { ok: true; save: GameSaveV1; levelBefore: number; levelAfter: number; cost: number; currency: LevelUpCurrency }
  | { ok: false; save: GameSaveV1; reason: 'not-owned' | 'max-level' | 'insufficient-funds' };

/**
 * Potenzia di +1 livello una carta posseduta spendendo Fragment o Polvere di Risonanza.
 * Retrocompatibile con `GameSaveV1.collection` senza migrazioni distruttive.
 */
export function powerUpCardLevel(
  save: GameSaveV1,
  cardName: string,
  currency: LevelUpCurrency = 'fragments',
): PowerUpCardResult {
  if (!Object.hasOwn(save.collection, cardName)) {
    return { ok: false, save, reason: 'not-owned' };
  }
  const entry = save.collection[cardName];
  const levelBefore = clampCardLevel(entry.level);
  const costs = cardLevelUpCost(levelBefore);
  if (!costs) {
    return { ok: false, save, reason: 'max-level' };
  }
  const cost = currency === 'dust' ? costs.dust : costs.fragments;
  if (currency === 'dust') {
    const dust = Math.max(0, save.resonanceDust ?? 0);
    if (dust < cost) return { ok: false, save, reason: 'insufficient-funds' };
    const levelAfter = levelBefore + 1;
    const nextXp = levelAfter >= MAX_CARD_MASTERY_LEVEL ? 0 : Math.min(Math.max(0, entry.xp), cardMasteryXpNeeded(levelAfter) - 1);
    return {
      ok: true,
      levelBefore,
      levelAfter,
      cost,
      currency,
      save: {
        ...save,
        resonanceDust: dust - cost,
        collection: { ...save.collection, [cardName]: { ...entry, level: levelAfter, xp: nextXp } },
      },
    };
  }
  const fragments = Math.max(0, save.currency.fragments);
  if (fragments < cost) return { ok: false, save, reason: 'insufficient-funds' };
  const levelAfter = levelBefore + 1;
  const nextXp = levelAfter >= MAX_CARD_MASTERY_LEVEL ? 0 : Math.min(Math.max(0, entry.xp), cardMasteryXpNeeded(levelAfter) - 1);
  return {
    ok: true,
    levelBefore,
    levelAfter,
    cost,
    currency,
    save: {
      ...save,
      currency: { ...save.currency, fragments: fragments - cost },
      collection: { ...save.collection, [cardName]: { ...entry, level: levelAfter, xp: nextXp } },
    },
  };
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
