import { NextResponse } from 'next/server';
import { normalizeRoomCode, roomService, toRoomView } from '@/lib/multiplayer/service';
import type { MultiplayerActionPayload } from '@/lib/multiplayer/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const STREAM_MAX_LIFETIME_MS = 25_000;
const HEARTBEAT_MS = 1_000;

function readToken(request: Request, bodyToken?: unknown): string | null {
  const fromHeader = request.headers.get('x-player-token');
  if (fromHeader) return fromHeader;
  if (typeof bodyToken === 'string' && bodyToken) return bodyToken;
  const url = new URL(request.url);
  return url.searchParams.get('token');
}

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

async function handleEventsStream(request: Request, rawCode: string) {
  const code = normalizeRoomCode(rawCode);
  const token = readToken(request);

  const initial = await roomService.getRoom(code, token);
  if (!initial.ok) {
    return noStoreJson({ ok: false, code: initial.code, error: initial.error }, initial.status);
  }

  const encoder = new TextEncoder();
  let lastVersion = initial.data.room.version;
  let closed = false;
  let unsubscribe: (() => void) | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let lifetimeTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (unsubscribe) {
      unsubscribe();
      unsubscribe = null;
    }
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (lifetimeTimer) {
      clearTimeout(lifetimeTimer);
      lifetimeTimer = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          cleanup();
        }
      };

      sendEvent('room', initial.data.room);

      unsubscribe = roomService.store.subscribe(code, (updatedRecord) => {
        if (closed) return;
        if (updatedRecord.version <= lastVersion) return;
        lastVersion = updatedRecord.version;
        sendEvent('room', toRoomView(updatedRecord, token, Date.now()));
      });

      heartbeatTimer = setInterval(() => {
        if (closed) return;
        void (async () => {
          const refreshed = await roomService.getRoom(code, token);
          if (closed) return;
          if (!refreshed.ok) {
            sendEvent('closed', { code: refreshed.code, error: refreshed.error });
            cleanup();
            try {
              controller.close();
            } catch {
              // già chiuso
            }
            return;
          }
          if (refreshed.data.room.version > lastVersion) {
            lastVersion = refreshed.data.room.version;
            sendEvent('room', refreshed.data.room);
          } else {
            try {
              controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
            } catch {
              cleanup();
            }
          }
        })();
      }, HEARTBEAT_MS);

      lifetimeTimer = setTimeout(() => {
        cleanup();
        try {
          controller.close();
        } catch {
          // già chiuso
        }
      }, STREAM_MAX_LIFETIME_MS);

      request.signal.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // già chiuso
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ segments?: string[] }> },
) {
  const { segments = [] } = await context.params;

  if (segments.length === 1) {
    const [code] = segments;
    const result = await roomService.getRoom(code, readToken(request));
    if (!result.ok) {
      return noStoreJson(
        { ok: false, code: result.code, error: result.error, errors: result.errors },
        result.status,
      );
    }
    return noStoreJson({ ok: true, store: roomService.store.kind, ...result.data }, 200);
  }

  if (segments.length === 2 && segments[1] === 'events') {
    return handleEventsStream(request, segments[0]);
  }

  return noStoreJson({ ok: false, code: 'not-found', error: 'Endpoint stanza non trovato.' }, 404);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ segments?: string[] }> },
) {
  const { segments = [] } = await context.params;

  let body: Record<string, unknown> = {};
  try {
    const raw = await request.text();
    if (raw.trim()) body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return noStoreJson({ ok: false, code: 'invalid-json', error: 'Corpo JSON non valido.' }, 400);
  }

  // POST /api/multiplayer/rooms -> crea stanza
  if (segments.length === 0) {
    const result = await roomService.createRoom({
      playerName: body.playerName,
      zoneId: body.zoneId,
      normalizeStats: body.normalizeStats,
      turnTimeoutMs: body.turnTimeoutMs,
    });
    if (!result.ok) {
      return noStoreJson(
        { ok: false, code: result.code, error: result.error, errors: result.errors },
        result.status,
      );
    }
    return noStoreJson({ ok: true, store: roomService.store.kind, ...result.data }, result.status);
  }

  // POST /api/multiplayer/rooms/[code]/join -> entra o riconnetti
  if (segments.length === 2 && segments[1] === 'join') {
    const result = await roomService.joinRoom(segments[0], {
      playerName: body.playerName,
      existingToken: readToken(request, body.playerToken),
    });
    if (!result.ok) {
      return noStoreJson(
        { ok: false, code: result.code, error: result.error, errors: result.errors },
        result.status,
      );
    }
    return noStoreJson({ ok: true, store: roomService.store.kind, ...result.data }, 200);
  }

  // POST /api/multiplayer/rooms/[code]/action -> esegui azione di stanza/turno
  if (segments.length === 2 && segments[1] === 'action') {
    if (typeof body.type !== 'string') {
      return noStoreJson({ ok: false, code: 'missing-action', error: 'Specifica un tipo di azione valido.' }, 400);
    }
    const result = await roomService.applyAction(
      segments[0],
      readToken(request, body.playerToken),
      body as unknown as MultiplayerActionPayload,
    );
    if (!result.ok) {
      return noStoreJson(
        { ok: false, code: result.code, error: result.error, errors: result.errors },
        result.status,
      );
    }
    return noStoreJson(
      { ok: true, idempotent: Boolean(result.idempotent), store: roomService.store.kind, ...result.data },
      200,
    );
  }

  return noStoreJson({ ok: false, code: 'not-found', error: 'Endpoint stanza non trovato.' }, 404);
}
