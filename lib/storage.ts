/** Accesso a localStorage. Solo lato client: chiamare da effetti o handler, mai durante il render server. */
import { LEGACY_KEYS, migrateLegacy, type LegacyRaw, type MigrationReport } from './migrate';
import { parseSave, serializeSave, defaultSave, newGameSave, type GameSaveV1 } from './save';
import { validateBackup, type BackupValidation } from './backup';

/** Chiave legacy conservata per compatibilità; le giornaliere operative usano il salvataggio canonico. */
export const KEYS = { tasks: 'dailyTasks' } as const;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch (err) {
    console.error(`Lettura di "${key}" fallita, uso il valore predefinito`, err);
    return fallback;
  }
}

// ---------------------------------------------------------------------------
// Salvataggio canonico (schema v1), usato da `lib/game/store.ts`.
// ---------------------------------------------------------------------------

export const SAVE_KEY = 'cardGame';
export const DAILY_HISTORY_MAX_AGE_DAYS = 90;
const BEFORE_IMPORT_KEY_RE = /^cardGame\.beforeImport\.\d+\.\d+$/;
const DAY_MS = 86_400_000;

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'> &
  Partial<Pick<Storage, 'removeItem' | 'length' | 'key'>>;

function pruneDateMap<T>(
  map: Record<string, T> | undefined,
  cutoffMs: number,
): { next: Record<string, T> | undefined; changed: boolean } {
  if (!map) return { next: map, changed: false };
  const entries = Object.entries(map);
  const kept: Array<[string, T]> = [];
  let changed = false;
  for (const [day, value] of entries) {
    const parsed = Date.parse(`${day}T00:00:00Z`);
    if (Number.isFinite(parsed) && parsed < cutoffMs) {
      changed = true;
      continue;
    }
    kept.push([day, value]);
  }
  return changed ? { next: Object.fromEntries(kept), changed: true } : { next: map, changed: false };
}

/** Rimuove le voci giornaliere più vecchie di `maxAgeDays` (default 90g) per mantenere `localStorage` leggero. */
export function pruneStaleDailyHistory(
  save: GameSaveV1,
  now: number,
  maxAgeDays = DAILY_HISTORY_MAX_AGE_DAYS,
): GameSaveV1 {
  const cutoffMs = now - Math.max(1, maxAgeDays) * DAY_MS;
  const tasks = pruneDateMap(save.dailyTasks, cutoffMs);
  const progress = pruneDateMap(save.dailyProgress, cutoffMs);
  const challenge = pruneDateMap(save.dailyChallenge, cutoffMs);
  if (!tasks.changed && !progress.changed && !challenge.changed) return save;
  return {
    ...save,
    dailyTasks: tasks.next ?? {},
    ...(progress.next !== undefined ? { dailyProgress: progress.next } : {}),
    ...(challenge.next !== undefined ? { dailyChallenge: challenge.next } : {}),
  };
}

function cleanupOldBeforeImportKeys(
  storage: KeyValueStore,
  keepKey: string,
  priorKey: string | null,
): void {
  if (typeof storage.removeItem !== 'function') return;
  try {
    const toRemove = new Set<string>();
    if (priorKey && priorKey !== keepKey && BEFORE_IMPORT_KEY_RE.test(priorKey)) {
      toRemove.add(priorKey);
    }
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k !== keepKey && BEFORE_IMPORT_KEY_RE.test(k)) {
          toRemove.add(k);
        }
      }
    }
    for (const k of toRemove) {
      storage.removeItem(k);
    }
  } catch {
    // La pulizia dei vecchi snapshot è best-effort: non deve mai invalidare un import riuscito.
  }
}

export type BackupResult =
  | { ok: true; raw: string }
  | { ok: false; reason: 'unavailable' | 'conflict' | 'invalid' };

export const IMPORT_RECOVERY_KEY = 'cardGame.importRecovery';
export type ImportResult =
  | { ok: true; save: GameSaveV1; recoveryKey: string }
  | { ok: false; reason: Extract<BackupValidation, { ok: false }>['reason'] | 'unavailable' | 'conflict' | 'current-invalid' | 'recovery-failed' | 'write-failed' | 'unsaved-changes' };

/** Anche il getter può lanciare SecurityError, prima di qualsiasi getItem. */
export function getBrowserStorage(source: { readonly localStorage: KeyValueStore }): KeyValueStore | null {
  try {
    return source.localStorage;
  } catch (err) {
    console.error('Accesso al salvataggio locale negato: uso una sessione temporanea', err);
    return null;
  }
}

export interface SaveSession {
  status: 'missing' | 'ok' | 'corrupt' | 'unsupported' | 'unavailable';
  save: GameSaveV1;
  /** Campi riparati durante la lettura, solo per diagnosi. */
  issues: string[];
  /** false = il salvataggio su disco non va toccato (versione non supportata, storage illeggibile, backup fallito). */
  writable: boolean;
  /** Un'altra sessione ha cambiato il testo salvato: serve un nuovo caricamento. */
  hasConflict(): boolean;
  /** Copia solo il testo già salvato; non serializza valori temporanei e non scrive. */
  exportBackup(): BackupResult;
  exportRecovery(): BackupResult;
  importBackup(raw: string): ImportResult;
  /** Scrive lo stato; non fa nulla e restituisce false se la sessione non è scrivibile. */
  persist(next: GameSaveV1): boolean;
}

/**
 * Legge il salvataggio. Un contenuto illeggibile viene copiato in `cardGame.backup.<ora>`
 * prima di poter essere sovrascritto; se la copia fallisce, la sessione resta non scrivibile.
 */
export function loadGameSave(storage: KeyValueStore | null, clock: () => number = Date.now): SaveSession {
  let expectedRaw: string | null = null;
  let conflict = false;
  const session = (
    status: SaveSession['status'],
    save: GameSaveV1,
    issues: string[],
    writable: boolean,
  ): SaveSession => ({
    status,
    save,
    issues,
    writable,
    hasConflict: () => conflict,
    exportRecovery() {
      if (storage === null) return { ok: false, reason: 'unavailable' };
      try {
        const key = storage.getItem(IMPORT_RECOVERY_KEY);
        if (!key || !/^cardGame\.beforeImport\.\d+\.\d+$/.test(key)) return { ok: false, reason: 'invalid' };
        const raw = storage.getItem(key);
        return raw !== null && validateBackup(raw).ok
          ? { ok: true, raw }
          : { ok: false, reason: 'invalid' };
      } catch {
        return { ok: false, reason: 'unavailable' };
      }
    },
    importBackup(raw) {
      const validated = validateBackup(raw);
      if (!validated.ok) return validated;
      if (conflict) return { ok: false, reason: 'conflict' };
      if (!writable || storage === null) return { ok: false, reason: 'unavailable' };
      let previous: string | null;
      try {
        previous = storage.getItem(SAVE_KEY);
        if (previous !== expectedRaw) {
          conflict = true;
          return { ok: false, reason: 'conflict' };
        }
        if (previous === null) return { ok: false, reason: 'unavailable' };
        if (!validateBackup(previous).ok) return { ok: false, reason: 'current-invalid' };
      } catch {
        return { ok: false, reason: 'unavailable' };
      }
      let recoveryKey: string;
      let priorRecoveryKey: string | null = null;
      try {
        priorRecoveryKey = storage.getItem(IMPORT_RECOVERY_KEY);
        const prefix = `${SAVE_KEY}.beforeImport.${clock()}.`;
        let suffix = 0;
        while (storage.getItem(prefix + suffix) !== null) {
          if (++suffix >= 1000) return { ok: false, reason: 'recovery-failed' };
        }
        recoveryKey = prefix + suffix;
        storage.setItem(recoveryKey, previous);
        if (storage.getItem(recoveryKey) !== previous) return { ok: false, reason: 'recovery-failed' };
        storage.setItem(IMPORT_RECOVERY_KEY, recoveryKey);
        if (storage.getItem(IMPORT_RECOVERY_KEY) !== recoveryKey) return { ok: false, reason: 'recovery-failed' };
      } catch {
        return { ok: false, reason: 'recovery-failed' };
      }
      try {
        // Ricontrolla dopo la copia: anche client precedenti potrebbero non rispettare il lock.
        if (storage.getItem(SAVE_KEY) !== previous) {
          conflict = true;
          return { ok: false, reason: 'conflict' };
        }
        storage.setItem(SAVE_KEY, raw);
        expectedRaw = raw;
        cleanupOldBeforeImportKeys(storage, recoveryKey, priorRecoveryKey);
        return { ok: true, save: validated.save, recoveryKey };
      } catch {
        return { ok: false, reason: 'write-failed' };
      }
    },
    exportBackup() {
      if (conflict) return { ok: false, reason: 'conflict' };
      if (!writable || storage === null) return { ok: false, reason: 'unavailable' };
      try {
        const raw = storage.getItem(SAVE_KEY);
        if (raw !== expectedRaw) {
          conflict = true;
          return { ok: false, reason: 'conflict' };
        }
        if (raw === null || parseSave(raw, clock()).status !== 'ok') return { ok: false, reason: 'invalid' };
        return { ok: true, raw };
      } catch (err) {
        console.error('Esportazione del salvataggio fallita', err);
        return { ok: false, reason: 'unavailable' };
      }
    },
    persist(next) {
      if (!writable || conflict || storage === null) return false;
      try {
        if (storage.getItem(SAVE_KEY) !== expectedRaw) {
          conflict = true;
          return false;
        }
        const nowMs = clock();
        const pruned = pruneStaleDailyHistory(next, nowMs);
        const raw = serializeSave(pruned, nowMs);
        storage.setItem(SAVE_KEY, raw);
        expectedRaw = raw;
        return true;
      } catch (err) {
        console.error('Scrittura del salvataggio fallita', err);
        return false;
      }
    },
  });

  const now = clock();
  if (storage === null) return session('unavailable', defaultSave(now), [], false);
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
    expectedRaw = raw;
  } catch (err) {
    console.error('Lettura del salvataggio fallita', err);
    return session('unavailable', defaultSave(now), [], false);
  }

  const result = parseSave(raw, now);
  switch (result.status) {
    case 'missing':
      return session('missing', result.save, [], true);
    case 'ok':
      return session('ok', pruneStaleDailyHistory(result.save, now), result.issues, true);
    case 'unsupported':
      console.error(`Salvataggio con versione non supportata (${String(result.version)}): non viene toccato`);
      return session('unsupported', defaultSave(now), [], false);
    case 'corrupt':
      try {
        storage.setItem(`${SAVE_KEY}.backup.${now}`, result.raw);
      } catch (err) {
        console.error('Copia di sicurezza del salvataggio illeggibile fallita', err);
        return session('corrupt', result.save, [result.reason], false);
      }
      console.error(`Salvataggio illeggibile (${result.reason}): copia conservata in ${SAVE_KEY}.backup.${now}`);
      return session('corrupt', result.save, [result.reason], true);
  }
}

// ---------------------------------------------------------------------------
// Avvio con migrazione (task 1.4).
// ---------------------------------------------------------------------------

export interface LoadedGame {
  session: SaveSession;
  /**
   * existing = salvataggio canonico valido; reset = canonico illeggibile, ripartenza da predefiniti (copia conservata);
   * read-only = non si deve scrivere; migrated = creato dalle chiavi legacy; new-game = nessun dato precedente.
   */
  origin: 'existing' | 'reset' | 'read-only' | 'migrated' | 'new-game';
  report?: MigrationReport;
  /** true solo se questa chiamata ha scritto il salvataggio canonico. Se false dopo una migrazione, al prossimo avvio si ripete senza duplicare nulla. */
  written: boolean;
}

function readLegacy(storage: KeyValueStore | null): LegacyRaw | null {
  if (storage === null) return null;
  try {
    return Object.fromEntries(LEGACY_KEYS.map((k) => [k, storage.getItem(k)])) as unknown as LegacyRaw;
  } catch (err) {
    console.error('Lettura dei dati legacy fallita', err);
    return null;
  }
}

/**
 * Punto d'ingresso unico all'avvio. Le chiavi legacy non vengono mai modificate né cancellate:
 * restano come copia di sicurezza. La migrazione parte solo se `cardGame` non esiste,
 * quindi ripeterla non può duplicare valuta, carte o bonus.
 */
export function loadOrMigrate(storage: KeyValueStore | null, clock: () => number = Date.now): LoadedGame {
  const session = loadGameSave(storage, clock);
  switch (session.status) {
    case 'ok':
      return { session, origin: 'existing', written: false };
    case 'corrupt':
      return { session, origin: session.writable ? 'reset' : 'read-only', written: false };
    case 'unsupported':
    case 'unavailable':
      return { session, origin: 'read-only', written: false };
    case 'missing':
      break;
  }

  const legacy = readLegacy(storage);
  if (!legacy) {
    return { session: { ...session, writable: false, persist: () => false }, origin: 'read-only', written: false };
  }

  const now = clock();
  const result = migrateLegacy(legacy, now);
  if (result.kind === 'none') {
    const save = newGameSave(now);
    const written = session.persist(save);
    return { session: { ...session, status: written ? 'ok' : 'missing', save }, origin: 'new-game', written };
  }
  const written = session.persist(result.save);
  return {
    session: { ...session, status: written ? 'ok' : 'missing', save: result.save },
    origin: 'migrated',
    report: result.report,
    written,
  };
}
