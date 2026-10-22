/**
 * Migrazione dei salvataggi legacy (6 chiavi separate) verso lo schema canonico v1.
 * Funzione pura: legge testo grezzo, non tocca lo storage. Mappatura: docs/data-schema.md.
 */
import { SAVE_VERSION, defaultSave, type EquipmentSlotsV1, type GameSaveV1 } from './save';

export interface LegacyRaw {
  gachaCurrency: string | null;
  welcomeBonus: string | null;
  cardGameSave: string | null;
  cardGameCollection: string | null;
  equippedItems: string | null;
}

/** Chiavi legacy che contengono dati migrabili. `dailyTask` e `dailyTasks` non hanno mai contenuto dati e si ignorano. */
export const LEGACY_KEYS = [
  'gachaCurrency',
  'welcomeBonus',
  'cardGameSave',
  'cardGameCollection',
  'equippedItems',
] as const satisfies ReadonlyArray<keyof LegacyRaw>;

export interface MigrationReport {
  migrated: string[];
  skipped: string[];
}

export type MigrationResult =
  | { kind: 'none' }
  | { kind: 'migrated'; save: GameSaveV1; report: MigrationReport };

const EQUIP_SLOTS = ['weapon', 'armor', 'accessory'] as const;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isIntAtLeast = (v: unknown, min: number): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= min;

/** Gli oggetti legacy erano salvati interi; lo schema canonico tiene solo il nome. */
function itemName(v: unknown): string | undefined {
  if (typeof v === 'string' && v !== '') return v;
  if (isRecord(v) && typeof v.nome === 'string' && v.nome !== '') return v.nome;
  return undefined;
}

function parseObject(raw: string, key: string, report: MigrationReport): Record<string, unknown> | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    report.skipped.push(`${key}: JSON non valido`);
    return undefined;
  }
  if (!isRecord(parsed)) {
    report.skipped.push(`${key}: non è un oggetto`);
    return undefined;
  }
  return parsed;
}

export function migrateLegacy(raw: LegacyRaw, now: number): MigrationResult {
  if (LEGACY_KEYS.every((k) => raw[k] === null)) return { kind: 'none' };

  const save: GameSaveV1 = defaultSave(now);
  save.version = SAVE_VERSION;
  const report: MigrationReport = { migrated: [], skipped: [] };

  if (raw.gachaCurrency !== null) {
    const text = raw.gachaCurrency.trim();
    const n = /^\d+$/.test(text) ? Number(text) : NaN;
    if (Number.isSafeInteger(n)) {
      save.currency.fragments = n;
      report.migrated.push('gachaCurrency');
    } else {
      report.skipped.push('gachaCurrency: valore non valido');
    }
  }

  if (raw.welcomeBonus !== null) {
    save.flags.welcomeBonusGranted = true;
    report.migrated.push('welcomeBonus');
  }

  if (raw.cardGameSave !== null) {
    const old = parseObject(raw.cardGameSave, 'cardGameSave', report);
    if (old) {
      if (isIntAtLeast(old.level, 1)) save.player.level = old.level;
      else if (old.level !== undefined) report.skipped.push('cardGameSave.level: valore non valido');
      if (isIntAtLeast(old.xp, 0)) save.player.xp = old.xp;
      else if (old.xp !== undefined) report.skipped.push('cardGameSave.xp: valore non valido');

      if (isRecord(old.equipped)) {
        // fromEntries: una chiave "__proto__" nei dati diventa una proprietà normale, non tocca il prototipo.
        save.equipment = Object.fromEntries(
          Object.entries(old.equipped).map(([card, slots]): [string, EquipmentSlotsV1] => {
            const out: EquipmentSlotsV1 = {};
            if (isRecord(slots)) {
              for (const slot of EQUIP_SLOTS) {
                const name = itemName(slots[slot]);
                if (name) out[slot] = name;
                else if (slots[slot] !== undefined) report.skipped.push(`cardGameSave.equipped["${card}"].${slot}: valore non valido`);
              }
            } else {
              report.skipped.push(`cardGameSave.equipped["${card}"]: voce non valida`);
            }
            return [card, out];
          }),
        );
      } else if (old.equipped !== undefined) {
        report.skipped.push('cardGameSave.equipped: non è un oggetto');
      }
      report.migrated.push('cardGameSave');
    }
  }

  if (raw.cardGameCollection !== null) {
    const old = parseObject(raw.cardGameCollection, 'cardGameCollection', report);
    if (old) {
      // Le voci scritte dal vecchio search.php non hanno level/xp: ricevono 1 e 0. Nessuna carta viene scartata.
      save.collection = Object.fromEntries(
        Object.entries(old).map(([name, entry]) => {
          const e = isRecord(entry) ? entry : {};
          if (!isRecord(entry)) report.skipped.push(`cardGameCollection["${name}"]: voce non valida, ripristinata`);
          return [
            name,
            {
              collectedAt: typeof e.collectedAt === 'number' && Number.isFinite(e.collectedAt) ? e.collectedAt : now,
              level: isIntAtLeast(e.level, 1) ? e.level : 1,
              xp: isIntAtLeast(e.xp, 0) ? e.xp : 0,
            },
          ];
        }),
      );
      report.migrated.push('cardGameCollection');
    }
  }

  if (raw.equippedItems !== null) {
    const old = parseObject(raw.equippedItems, 'equippedItems', report);
    if (old) {
      if (isIntAtLeast(old.potions, 0)) save.inventory.potions = old.potions;
      else if (old.potions !== undefined) report.skipped.push('equippedItems.potions: valore non valido');
      if (Array.isArray(old.inventory)) {
        save.inventory.items = old.inventory.map(itemName).filter((n): n is string => n !== undefined);
        if (save.inventory.items.length !== old.inventory.length) report.skipped.push('equippedItems.inventory: elementi non validi scartati');
      } else if (old.inventory !== undefined) {
        report.skipped.push('equippedItems.inventory: non è un elenco');
      }
      report.migrated.push('equippedItems');
    }
  }

  return { kind: 'migrated', save, report };
}
