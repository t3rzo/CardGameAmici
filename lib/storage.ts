/** Accesso a localStorage. Solo lato client: chiamare da effetti o handler, mai durante il render server. */
import { LEGACY_KEYS, migrateLegacy, type LegacyRaw, type MigrationReport } from './migrate';
import { parseSave, serializeSave, defaultSave, newGameSave, type GameSaveV1 } from './save';

export const KEYS = {
  save: 'cardGameSave',
  collection: 'cardGameCollection',
  currency: 'gachaCurrency',
  items: 'equippedItems',
  tasks: 'dailyTasks',
  welcome: 'welcomeBonus',
} as const;

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch (err) {
    console.error(`Lettura di "${key}" fallita, uso il valore predefinito`, err);
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`Scrittura di "${key}" fallita`, err);
    return false;
  }
}

export function readInt(key: string, fallback = 0): number {
  const n = parseInt(window.localStorage.getItem(key) ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

export function writeInt(key: string, value: number): boolean {
  return writeJSON(key, value);
}

export function readFlag(key: string): boolean {
  return window.localStorage.getItem(key) !== null;
}

export function writeFlag(key: string): boolean {
  try {
    window.localStorage.setItem(key, 'true');
    return true;
  } catch (err) {
    console.error(`Scrittura di "${key}" fallita`, err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// Salvataggio canonico (schema v1). Non ancora collegato a GameProvider:
// il collegamento arriva dopo la migrazione dei salvataggi legacy (task 1.4/1.6).
// ---------------------------------------------------------------------------

export const SAVE_KEY = 'cardGame';

type KeyValueStore = Pick<Storage, 'getItem' | 'setItem'>;

export interface SaveSession {
  status: 'missing' | 'ok' | 'corrupt' | 'unsupported' | 'unavailable';
  save: GameSaveV1;
  /** Campi riparati durante la lettura, solo per diagnosi. */
  issues: string[];
  /** false = il salvataggio su disco non va toccato (versione non supportata, storage illeggibile, backup fallito). */
  writable: boolean;
  /** Scrive lo stato; non fa nulla e restituisce false se la sessione non è scrivibile. */
  persist(next: GameSaveV1): boolean;
}

/**
 * Legge il salvataggio. Un contenuto illeggibile viene copiato in `cardGame.backup.<ora>`
 * prima di poter essere sovrascritto; se la copia fallisce, la sessione resta non scrivibile.
 */
export function loadGameSave(storage: KeyValueStore, clock: () => number = Date.now): SaveSession {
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
    persist(next) {
      if (!writable) return false;
      try {
        storage.setItem(SAVE_KEY, serializeSave(next, clock()));
        return true;
      } catch (err) {
        console.error('Scrittura del salvataggio fallita', err);
        return false;
      }
    },
  });

  const now = clock();
  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch (err) {
    console.error('Lettura del salvataggio fallita', err);
    return session('unavailable', defaultSave(now), [], false);
  }

  const result = parseSave(raw, now);
  switch (result.status) {
    case 'missing':
      return session('missing', result.save, [], true);
    case 'ok':
      return session('ok', result.save, result.issues, true);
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
// Avvio con migrazione (task 1.4). Non ancora collegato a GameProvider (task 1.6).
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

function readLegacy(storage: KeyValueStore): LegacyRaw | null {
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
export function loadOrMigrate(storage: KeyValueStore, clock: () => number = Date.now): LoadedGame {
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
