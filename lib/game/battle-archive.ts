import type { PassiveImpactEntry } from './engine';

export type BattleArchiveMode = 'zone' | 'daily' | 'ghost' | 'training';

export interface BattleArchiveEntry {
  id: string;
  timestamp: number;
  mode: BattleArchiveMode;
  zoneName: string;
  playerCard: string;
  enemyName: string;
  victory: boolean;
  turns: number;
  topImpact: PassiveImpactEntry[];
}

export const MAX_ARCHIVE_ENTRIES = 5;
export const ARCHIVE_STORAGE_KEY = 'cga-battle-archive-v1';

type SessionStore = Pick<Storage, 'getItem' | 'setItem'>;

function sanitizeImpact(raw: unknown): PassiveImpactEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: PassiveImpactEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.source !== 'string' || !rec.source.trim()) continue;
    const bonusDamage = typeof rec.bonusDamage === 'number' && Number.isFinite(rec.bonusDamage) && rec.bonusDamage >= 0 ? Math.floor(rec.bonusDamage) : 0;
    const healing = typeof rec.healing === 'number' && Number.isFinite(rec.healing) && rec.healing >= 0 ? Math.floor(rec.healing) : 0;
    const mitigated = typeof rec.mitigated === 'number' && Number.isFinite(rec.mitigated) && rec.mitigated >= 0 ? Math.floor(rec.mitigated) : 0;
    const triggers = typeof rec.triggers === 'number' && Number.isFinite(rec.triggers) && rec.triggers >= 0 ? Math.floor(rec.triggers) : 0;
    out.push({ source: rec.source, bonusDamage, healing, mitigated, triggers });
    if (out.length >= 3) break;
  }
  return out;
}

const VALID_MODES = new Set<BattleArchiveMode>(['zone', 'daily', 'ghost', 'training']);

export function parseBattleArchive(raw: string | null | undefined): BattleArchiveEntry[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const entries: BattleArchiveEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (
        typeof rec.id !== 'string' ||
        typeof rec.timestamp !== 'number' || !Number.isFinite(rec.timestamp) ||
        typeof rec.mode !== 'string' || !VALID_MODES.has(rec.mode as BattleArchiveMode) ||
        typeof rec.zoneName !== 'string' ||
        typeof rec.playerCard !== 'string' ||
        typeof rec.enemyName !== 'string' ||
        typeof rec.victory !== 'boolean' ||
        typeof rec.turns !== 'number' || !Number.isFinite(rec.turns) || rec.turns < 0
      ) continue;
      entries.push({
        id: rec.id,
        timestamp: rec.timestamp,
        mode: rec.mode as BattleArchiveMode,
        zoneName: rec.zoneName,
        playerCard: rec.playerCard,
        enemyName: rec.enemyName,
        victory: rec.victory,
        turns: Math.max(1, Math.floor(rec.turns)),
        topImpact: sanitizeImpact(rec.topImpact),
      });
      if (entries.length >= MAX_ARCHIVE_ENTRIES) break;
    }
    return entries;
  } catch {
    return [];
  }
}

export function recordBattleArchiveEntry(
  entries: readonly BattleArchiveEntry[],
  entry: BattleArchiveEntry,
): BattleArchiveEntry[] {
  const clean: BattleArchiveEntry = {
    ...entry,
    turns: Math.max(1, Math.floor(entry.turns)),
    topImpact: entry.topImpact.slice(0, 3),
  };
  return [clean, ...entries.filter((e) => e.id !== clean.id)].slice(0, MAX_ARCHIVE_ENTRIES);
}

function defaultSessionStore(): SessionStore | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function loadBattleArchive(storage: SessionStore | null = defaultSessionStore()): BattleArchiveEntry[] {
  if (!storage) return [];
  try {
    return parseBattleArchive(storage.getItem(ARCHIVE_STORAGE_KEY));
  } catch {
    return [];
  }
}

export function appendBattleArchive(
  entry: BattleArchiveEntry,
  storage: SessionStore | null = defaultSessionStore(),
): BattleArchiveEntry[] {
  const next = recordBattleArchiveEntry(loadBattleArchive(storage), entry);
  if (storage) {
    try {
      storage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignora errori di quota o storage disabilitato.
    }
  }
  return next;
}
