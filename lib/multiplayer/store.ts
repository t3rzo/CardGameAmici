import { getCache } from '@vercel/functions';
import type { RoomRecord } from './types';

export interface RoomStore {
  readonly kind: 'memory' | 'vercel-runtime-cache' | 'upstash-rest';
  get(code: string): Promise<RoomRecord | null>;
  create(room: RoomRecord): Promise<boolean>;
  compareAndSwap(code: string, expectedVersion: number, nextRoom: RoomRecord): Promise<boolean>;
  delete(code: string): Promise<void>;
  cleanupExpired(now: number): Promise<number>;
  subscribe(code: string, listener: (room: RoomRecord) => void): () => void;
}

type Listener = (room: RoomRecord) => void;

export class MemoryRoomStore implements RoomStore {
  readonly kind = 'memory' as const;
  private readonly rooms = new Map<string, RoomRecord>();
  private readonly listeners = new Map<string, Set<Listener>>();

  private emit(room: RoomRecord) {
    const subs = this.listeners.get(room.code);
    if (!subs || subs.size === 0) return;
    for (const fn of subs) {
      try {
        fn(structuredClone(room));
      } catch {
        // Isola eventuali listener disconnessi
      }
    }
  }

  async get(code: string): Promise<RoomRecord | null> {
    const found = this.rooms.get(code);
    return found ? structuredClone(found) : null;
  }

  async create(room: RoomRecord): Promise<boolean> {
    if (this.rooms.has(room.code)) return false;
    const copy = structuredClone(room);
    this.rooms.set(room.code, copy);
    this.emit(copy);
    return true;
  }

  async compareAndSwap(code: string, expectedVersion: number, nextRoom: RoomRecord): Promise<boolean> {
    const current = this.rooms.get(code);
    if (!current || current.version !== expectedVersion) return false;
    const copy = structuredClone(nextRoom);
    this.rooms.set(code, copy);
    this.emit(copy);
    return true;
  }

  async delete(code: string): Promise<void> {
    this.rooms.delete(code);
    this.listeners.delete(code);
  }

  async cleanupExpired(now: number): Promise<number> {
    let removed = 0;
    for (const [code, room] of this.rooms.entries()) {
      if (room.expiresAt <= now) {
        this.rooms.delete(code);
        this.listeners.delete(code);
        removed += 1;
      }
    }
    return removed;
  }

  subscribe(code: string, listener: Listener): () => void {
    let subs = this.listeners.get(code);
    if (!subs) {
      subs = new Set();
      this.listeners.set(code, subs);
    }
    subs.add(listener);
    return () => {
      const current = this.listeners.get(code);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.listeners.delete(code);
    };
  }
}

/**
 * Adattatore nativo Vercel Runtime Cache (@vercel/functions):
 * condivide le stanze fra tutte le istanze serverless della regione senza richiedere database o env esterni.
 * Mantiene uno specchio in memoria locale per ridurre la latenza e notificare subito i subscriber SSE locali.
 */
export class VercelRuntimeCacheRoomStore implements RoomStore {
  readonly kind = 'vercel-runtime-cache' as const;
  private readonly local = new Map<string, RoomRecord>();
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly cache = getCache({ namespace: 'cga-mp-rooms' });

  private key(code: string): string {
    return `room:${code}`;
  }

  private emitLocal(room: RoomRecord) {
    const subs = this.listeners.get(room.code);
    if (!subs || subs.size === 0) return;
    for (const fn of subs) {
      try {
        fn(structuredClone(room));
      } catch {
        // Ignora listener chiusi
      }
    }
  }

  private async readRemote(code: string): Promise<RoomRecord | null> {
    try {
      const raw = await this.cache.get(this.key(code));
      if (!raw) return null;
      if (typeof raw === 'string') return JSON.parse(raw) as RoomRecord;
      if (typeof raw === 'object' && 'code' in raw && 'version' in raw) {
        return raw as RoomRecord;
      }
      return null;
    } catch {
      return null;
    }
  }

  private async writeRemote(room: RoomRecord): Promise<void> {
    const ttl = Math.max(60, Math.ceil((room.expiresAt - Date.now()) / 1000));
    try {
      await this.cache.set(this.key(room.code), room, {
        ttl,
        tags: ['mp-rooms', `mp-room:${room.code}`],
        name: `mp-room-${room.code}`,
      });
    } catch {
      // Se Runtime Cache è temporaneamente indisponibile, lo specchio locale continua a servire l'istanza corrente.
    }
  }

  async get(code: string): Promise<RoomRecord | null> {
    const remote = await this.readRemote(code);
    const local = this.local.get(code) ?? null;
    if (remote && (!local || remote.version >= local.version)) {
      const copy = structuredClone(remote);
      this.local.set(code, copy);
      return structuredClone(copy);
    }
    return local ? structuredClone(local) : null;
  }

  async create(room: RoomRecord): Promise<boolean> {
    const existing = await this.get(room.code);
    if (existing && existing.expiresAt > Date.now()) return false;
    const copy = structuredClone(room);
    this.local.set(room.code, copy);
    await this.writeRemote(copy);
    this.emitLocal(copy);
    return true;
  }

  async compareAndSwap(code: string, expectedVersion: number, nextRoom: RoomRecord): Promise<boolean> {
    const current = await this.get(code);
    if (!current || current.version !== expectedVersion) return false;
    const copy = structuredClone(nextRoom);
    this.local.set(code, copy);
    await this.writeRemote(copy);
    this.emitLocal(copy);
    return true;
  }

  async delete(code: string): Promise<void> {
    this.local.delete(code);
    this.listeners.delete(code);
    try {
      await this.cache.delete(this.key(code));
    } catch {
      // ignora
    }
  }

  async cleanupExpired(now: number): Promise<number> {
    let removed = 0;
    for (const [code, room] of this.local.entries()) {
      if (room.expiresAt <= now) {
        this.local.delete(code);
        this.listeners.delete(code);
        removed += 1;
      }
    }
    return removed;
  }

  subscribe(code: string, listener: Listener): () => void {
    let subs = this.listeners.get(code);
    if (!subs) {
      subs = new Set();
      this.listeners.set(code, subs);
    }
    subs.add(listener);
    return () => {
      const current = this.listeners.get(code);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.listeners.delete(code);
    };
  }
}

const UPSTASH_CAS_LUA = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 0 end
local decoded = cjson.decode(raw)
if tonumber(decoded.version) ~= tonumber(ARGV[1]) then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'PX', tonumber(ARGV[3]))
return 1
`;

/**
 * Adattatore persistente zero-dipendenze compatibile con Vercel Serverless (Upstash Redis REST / Vercel KV REST).
 * Richiede UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN (oppure KV_REST_API_URL + KV_REST_API_TOKEN).
 */
export class UpstashRestRoomStore implements RoomStore {
  readonly kind = 'upstash-rest' as const;
  private readonly url: string;
  private readonly token: string;
  private readonly prefix: string;
  private readonly localListeners = new Map<string, Set<Listener>>();

  constructor(options: { url: string; token: string; prefix?: string }) {
    this.url = options.url.replace(/\/+$/, '');
    this.token = options.token;
    this.prefix = options.prefix ?? 'cga:mp:room:';
  }

  private key(code: string): string {
    return `${this.prefix}${code}`;
  }

  private emitLocal(room: RoomRecord) {
    const subs = this.localListeners.get(room.code);
    if (!subs) return;
    for (const fn of subs) {
      try {
        fn(structuredClone(room));
      } catch {
        // Ignora listener chiusi
      }
    }
  }

  private async command<T = unknown>(args: Array<string | number>): Promise<T> {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Upstash REST error HTTP ${res.status}`);
    }
    const json = (await res.json()) as { result?: T; error?: string };
    if (json.error) {
      throw new Error(`Upstash REST command error: ${json.error}`);
    }
    return json.result as T;
  }

  async get(code: string): Promise<RoomRecord | null> {
    const raw = await this.command<string | null>(['GET', this.key(code)]);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as RoomRecord;
    } catch {
      return null;
    }
  }

  async create(room: RoomRecord): Promise<boolean> {
    const ttlMs = Math.max(60_000, room.expiresAt - Date.now());
    const result = await this.command<string | null>([
      'SET',
      this.key(room.code),
      JSON.stringify(room),
      'NX',
      'PX',
      ttlMs,
    ]);
    const ok = result === 'OK';
    if (ok) this.emitLocal(room);
    return ok;
  }

  async compareAndSwap(code: string, expectedVersion: number, nextRoom: RoomRecord): Promise<boolean> {
    const ttlMs = Math.max(60_000, nextRoom.expiresAt - Date.now());
    const res = await this.command<number>([
      'EVAL',
      UPSTASH_CAS_LUA,
      1,
      this.key(code),
      expectedVersion,
      JSON.stringify(nextRoom),
      ttlMs,
    ]);
    const ok = Number(res) === 1;
    if (ok) this.emitLocal(nextRoom);
    return ok;
  }

  async delete(code: string): Promise<void> {
    await this.command(['DEL', this.key(code)]);
    this.localListeners.delete(code);
  }

  async cleanupExpired(): Promise<number> {
    // Redis gestisce automaticamente la scadenza tramite TTL PX.
    return 0;
  }

  subscribe(code: string, listener: Listener): () => void {
    let subs = this.localListeners.get(code);
    if (!subs) {
      subs = new Set();
      this.localListeners.set(code, subs);
    }
    subs.add(listener);
    return () => {
      const current = this.localListeners.get(code);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.localListeners.delete(code);
    };
  }
}

export function createMemoryRoomStore(): MemoryRoomStore {
  return new MemoryRoomStore();
}

export function resolveConfiguredRoomStore(): RoomStore {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    return new UpstashRestRoomStore({ url, token });
  }
  if (process.env.VERCEL === '1') {
    return new VercelRuntimeCacheRoomStore();
  }
  return new MemoryRoomStore();
}

const globalForStore = globalThis as typeof globalThis & {
  __cgaMultiplayerRoomStore?: RoomStore;
};

export function getRoomStore(): RoomStore {
  if (!globalForStore.__cgaMultiplayerRoomStore) {
    globalForStore.__cgaMultiplayerRoomStore = resolveConfiguredRoomStore();
  }
  return globalForStore.__cgaMultiplayerRoomStore;
}
