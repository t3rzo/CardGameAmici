import { parseSave, type GameSaveV1 } from './save';

export const MAX_BACKUP_BYTES = 1024 * 1024;
export type BackupValidation =
  | { ok: true; save: GameSaveV1 }
  | { ok: false; reason: 'invalid' | 'unsupported' | 'too-large' };

// L'importazione non deve introdurre default né scartare dati come il caricamento riparatore.
function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  return keys.length === Object.keys(right).length && keys.every((k) => Object.hasOwn(right, k) && sameData(left[k], right[k]));
}

export function validateBackup(raw: string): BackupValidation {
  if (new TextEncoder().encode(raw).byteLength > MAX_BACKUP_BYTES) return { ok: false, reason: 'too-large' };
  try {
    const result = parseSave(raw, 0);
    if (result.status === 'unsupported') return { ok: false, reason: 'unsupported' };
    if (result.status !== 'ok' || result.issues.length || !sameData(JSON.parse(raw), result.save)) {
      return { ok: false, reason: 'invalid' };
    }
    return { ok: true, save: result.save };
  } catch {
    return { ok: false, reason: 'invalid' };
  }
}
