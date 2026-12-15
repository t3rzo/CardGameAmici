import type { MultiplayerActionPayload, RoomView, Seat } from './types';

const SESSION_PREFIX = 'cga-mp-session-v1:';
const LAST_ROOM_KEY = 'cga-mp-last-room-v1';

export interface SavedRoomSession {
  code: string;
  playerToken: string;
  seat: Seat;
  playerName: string;
  savedAt: number;
}

export function loadRoomSession(code: string): SavedRoomSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_PREFIX}${code.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRoomSession;
    if (!parsed || typeof parsed.playerToken !== 'string' || (parsed.seat !== 'p1' && parsed.seat !== 'p2')) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveRoomSession(session: SavedRoomSession): void {
  if (typeof window === 'undefined') return;
  try {
    const code = session.code.toUpperCase();
    window.sessionStorage.setItem(`${SESSION_PREFIX}${code}`, JSON.stringify({ ...session, code }));
    window.sessionStorage.setItem(LAST_ROOM_KEY, code);
  } catch {
    // sessionStorage può essere bloccato in contesti privati
  }
}

export function loadLastRoomCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(LAST_ROOM_KEY);
  } catch {
    return null;
  }
}

export function clearRoomSession(code: string): void {
  if (typeof window === 'undefined') return;
  try {
    const upper = code.toUpperCase();
    window.sessionStorage.removeItem(`${SESSION_PREFIX}${upper}`);
    if (window.sessionStorage.getItem(LAST_ROOM_KEY) === upper) {
      window.sessionStorage.removeItem(LAST_ROOM_KEY);
    }
  } catch {
    // ignora
  }
}

export type ApiResponse<T> =
  | ({ ok: true } & T)
  | { ok: false; status: number; code: string; error: string; errors?: string[] };

async function parseJsonResponse<T>(res: Response): Promise<ApiResponse<T>> {
  try {
    const data = (await res.json()) as Record<string, unknown>;
    if (res.ok && data.ok === true) {
      return data as { ok: true } & T;
    }
    return {
      ok: false,
      status: res.status,
      code: typeof data.code === 'string' ? data.code : 'request-failed',
      error: typeof data.error === 'string' ? data.error : `Errore richiesta (HTTP ${res.status}).`,
      errors: Array.isArray(data.errors) ? (data.errors as string[]) : undefined,
    };
  } catch {
    return {
      ok: false,
      status: res.status,
      code: 'network-error',
      error: 'Risposta non valida dal server.',
    };
  }
}

export async function createMultiplayerRoom(options: {
  playerName?: string;
  zoneId?: string;
  normalizeStats?: boolean;
  turnTimeoutMs?: number;
}): Promise<ApiResponse<{ room: RoomView; playerToken: string; seat: Seat; invitePath: string }>> {
  try {
    const res = await fetch('/api/multiplayer/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(options),
      cache: 'no-store',
    });
    return parseJsonResponse(res);
  } catch {
    return { ok: false, status: 0, code: 'network-error', error: 'Connessione assente: impossibile creare la stanza.' };
  }
}

export async function joinMultiplayerRoom(
  code: string,
  options: { playerName?: string; playerToken?: string | null },
): Promise<ApiResponse<{ room: RoomView; playerToken: string; seat: Seat; reconnected: boolean }>> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (options.playerToken) headers['x-player-token'] = options.playerToken;
    const res = await fetch(`/api/multiplayer/rooms/${encodeURIComponent(code.toUpperCase())}/join`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ playerName: options.playerName, playerToken: options.playerToken ?? undefined }),
      cache: 'no-store',
    });
    return parseJsonResponse(res);
  } catch {
    return { ok: false, status: 0, code: 'network-error', error: 'Connessione assente: impossibile entrare nella stanza.' };
  }
}

export async function fetchMultiplayerRoom(
  code: string,
  playerToken: string | null,
): Promise<ApiResponse<{ room: RoomView }>> {
  try {
    const headers: Record<string, string> = {};
    if (playerToken) headers['x-player-token'] = playerToken;
    const res = await fetch(`/api/multiplayer/rooms/${encodeURIComponent(code.toUpperCase())}`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });
    return parseJsonResponse(res);
  } catch {
    return { ok: false, status: 0, code: 'network-error', error: 'Connessione temporaneamente persa.' };
  }
}

export async function sendMultiplayerAction(
  code: string,
  playerToken: string,
  payload: MultiplayerActionPayload,
): Promise<ApiResponse<{ room: RoomView; idempotent?: boolean }>> {
  try {
    const res = await fetch(`/api/multiplayer/rooms/${encodeURIComponent(code.toUpperCase())}/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-player-token': playerToken,
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
    return parseJsonResponse(res);
  } catch {
    return { ok: false, status: 0, code: 'network-error', error: 'Azione non recapitata: verifica la connessione.' };
  }
}

export function createActionId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}
