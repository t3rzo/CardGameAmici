import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { verifyCombatReplay } from '../lib/game/pvp-rules';
import { createGameStore } from '../lib/game/store';
import { FIGHTER_NAME_COOLDOWN_MS } from '../lib/save';
import { createRoomService } from '../lib/multiplayer/service';
import { createMemoryRoomStore } from '../lib/multiplayer/store';
import { FakeStorage } from './fakeStorage';

test('Flusso completo stanza: creazione, join, 3o giocatore bloccato, riconnessione e replay server-authoritative', async () => {
  let now = 1_700_000_000_000;
  const store = createMemoryRoomStore();
  const service = createRoomService(store, { clock: () => now });

  const c = await service.createRoom({ playerName: 'Giocatore Uno', zoneId: 'torre', normalizeStats: true, turnTimeoutMs: 10_000 });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  const code = c.data.room.code;
  const p1Token = c.data.playerToken;
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal(c.data.invitePath, `/multiplayer?room=${code}`);

  const j = await service.joinRoom(code, { playerName: 'Giocatore Due' });
  assert.equal(j.ok, true);
  if (!j.ok) return;
  const p2Token = j.data.playerToken;
  assert.equal(j.data.seat, 'p2');
  assert.equal(j.data.reconnected, false);

  // Terzo giocatore rifiutato
  const third = await service.joinRoom(code, { playerName: 'Intruso' });
  assert.equal(third.ok, false);
  assert.equal(third.status, 409);

  // Riconnessione P2 con token salvato
  const recon = await service.joinRoom(code, { existingToken: p2Token });
  assert.equal(recon.ok, true);
  if (!recon.ok) return;
  assert.equal(recon.data.seat, 'p2');
  assert.equal(recon.data.reconnected, true);

  // Ready simultaneo di P1 e P2 (race condition test)
  const squad1 = ['Michele Castaldo', 'Antonio Marino', 'Marco Manna']; // 6/10
  const squad2 = ['Michele e Bruno', 'Stepan e Cesarini', 'Ugo e Cesarini']; // 8/10
  const [r1, r2] = await Promise.all([
    service.applyAction(code, p1Token, { type: 'set_ready', ready: true, squad: squad1 }),
    service.applyAction(code, p2Token, { type: 'set_ready', ready: true, squad: squad2 }),
  ]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);

  const afterReady = await service.getRoom(code, p1Token);
  assert.equal(afterReady.ok, true);
  if (!afterReady.ok) return;
  assert.equal(afterReady.data.room.phase, 'playing');
  assert.equal(afterReady.data.room.match?.matchNumber, 1);

  // Gioca fino alla fine alternando il giocatore attivo
  let room = afterReady.data.room;
  let guard = 0;
  while (room.phase === 'playing' && room.match && !room.match.over && guard < 220) {
    const activeSeat = room.match.activeSeat;
    const activeToken = activeSeat === 'p1' ? p1Token : p2Token;
    const inactiveToken = activeSeat === 'p1' ? p2Token : p1Token;

    // Verifica rifiuto fuori turno sul primo turno
    if (guard === 0) {
      const wrong = await service.applyAction(code, inactiveToken, {
        type: 'attack',
        expectedTurn: room.match.turn,
      });
      assert.equal(wrong.ok, false);
      assert.equal(wrong.status, 409);
      assert.equal(wrong.code, 'not-your-turn');

      // Verifica idempotenza doppio clic con stesso actionId
      const actionId = 'double-click-id-1';
      const firstHit = await service.applyAction(code, activeToken, {
        type: 'attack',
        expectedTurn: room.match.turn,
        actionId,
      });
      assert.equal(firstHit.ok, true);
      const dupHit = await service.applyAction(code, activeToken, {
        type: 'attack',
        expectedTurn: room.match.turn,
        actionId,
      });
      assert.equal(dupHit.ok, true);
      if (firstHit.ok && dupHit.ok) {
        assert.equal(dupHit.idempotent, true);
        assert.equal(dupHit.data.room.match?.turn, firstHit.data.room.match?.turn);
        room = dupHit.data.room;
      }
      guard += 1;
      continue;
    }

    const res = await service.applyAction(code, activeToken, {
      type: 'attack',
      expectedTurn: room.match.turn,
      actionId: `step-${guard}`,
    });
    assert.equal(res.ok, true);
    if (!res.ok) return;
    room = res.data.room;
    guard += 1;
  }

  assert.equal(room.phase, 'finished');
  assert.ok(room.match?.over);
  assert.ok(room.replaySetup);

  // Verifica parità deterministica totale con verifyCombatReplay
  const replay = verifyCombatReplay(room.replaySetup!);
  assert.equal(replay.valid, true);
  const expectedWinnerSeat =
    replay.winner === 'player' ? 'p1' : replay.winner === 'enemy' ? 'p2' : 'draw';
  assert.equal(room.match!.winnerSeat, expectedWinnerSeat);
  assert.equal(room.match!.turn, replay.turns);
  assert.deepEqual(room.match!.events, replay.events);

  // Rivincita rapida
  const rm1 = await service.applyAction(code, p1Token, { type: 'rematch' });
  assert.equal(rm1.ok, true);
  if (rm1.ok) assert.equal(rm1.data.room.phase, 'finished');
  const rm2 = await service.applyAction(code, p2Token, { type: 'rematch' });
  assert.equal(rm2.ok, true);
  if (rm2.ok) {
    assert.equal(rm2.data.room.phase, 'playing');
    assert.equal(rm2.data.room.match?.matchNumber, 2);
    assert.equal(rm2.data.room.match?.turn, 1);
  }
});

test('Automazione timer scaduto, disconnessione con forfeit, swap squadra e pulizia stanze scadute', async () => {
  let now = 1_700_000_000_000;
  const store = createMemoryRoomStore();
  const service = createRoomService(store, {
    clock: () => now,
    disconnectGraceMs: 5_000,
    forfeitDisconnectMs: 15_000,
    roomIdleTtlMs: 60_000,
  });

  const c = await service.createRoom({ turnTimeoutMs: 4_000 });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  const code = c.data.room.code;
  const p1Token = c.data.playerToken;
  const j = await service.joinRoom(code, {});
  assert.equal(j.ok, true);
  if (!j.ok) return;
  const p2Token = j.data.playerToken;

  await service.applyAction(code, p1Token, { type: 'set_ready', ready: true, squad: ['Michele Castaldo'] });
  const started = await service.applyAction(code, p2Token, { type: 'set_ready', ready: true, squad: ['Marco Manna'] });
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.data.room.phase, 'playing');
  const turnBefore = started.data.room.match!.turn;

  // Avanza il clock oltre il timeout turno (4s) senza che nessuno clicchi: il server risolve automaticamente
  now += 4_500;
  const afterTimeout = await service.getRoom(code, p1Token);
  assert.equal(afterTimeout.ok, true);
  if (!afterTimeout.ok) return;
  assert.ok(afterTimeout.data.room.match!.turn > turnBefore || afterTimeout.data.room.match!.over);
  assert.equal(afterTimeout.data.room.match!.timeoutTurns, 1);
  assert.ok(afterTimeout.data.room.match!.events.some((e) => e.label.includes('Tempo scaduto')));

  // Se il match è ancora in corso, verifica forfeit dopo disconnessione prolungata di P2 mentre P1 resta online
  if (afterTimeout.data.room.phase === 'playing') {
    // P1 continua a inviare ping; P2 sparisce per > 5s (grace) + 15s (forfeit)
    for (let i = 0; i < 6; i++) {
      now += 4_000;
      await service.applyAction(code, p1Token, { type: 'ping' });
    }
    const forfeited = await service.getRoom(code, p1Token);
    assert.equal(forfeited.ok, true);
    if (!forfeited.ok) return;
    assert.equal(forfeited.data.room.phase, 'finished');
    if (forfeited.data.room.match!.forfeitReason) {
      assert.equal(forfeited.data.room.match!.forfeitReason, 'disconnect-timeout');
      assert.equal(forfeited.data.room.match!.winnerSeat, 'p1');
    }
  }

  // Swap squadra riporta in lobby resettando ready
  const swapped = await service.applyAction(code, p1Token, { type: 'swap_squad' });
  assert.equal(swapped.ok, true);
  if (!swapped.ok) return;
  assert.equal(swapped.data.room.phase, 'lobby');
  assert.equal(swapped.data.room.players.p1.ready, false);
  assert.equal(swapped.data.room.players.p2?.ready, false);

  // Scadenza stanza abbandonata
  now += 120_000;
  const cleaned = await service.cleanupExpired();
  assert.equal(cleaned, 1);
  const gone = await service.getRoom(code, p1Token);
  assert.equal(gone.ok, false);
  assert.equal(gone.status, 404);
});

test('Cambio Amico in scontro (switch_fighter): preserva HP, rispetta il turno, idempotenza e rifiuta indici invalidi', async () => {
  let now = 3_000_000;
  const service = createRoomService(createMemoryRoomStore(), { clock: () => now });

  const created = await service.createRoom({ playerName: 'SwitchP1', zoneId: 'prova', normalizeStats: true });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const { code } = created.data.room;
  const p1Token = created.data.playerToken;

  const joined = await service.joinRoom(code, { playerName: 'SwitchP2' });
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const p2Token = joined.data.playerToken;

  await service.applyAction(code, p1Token, {
    type: 'set_ready',
    ready: true,
    squad: ['Michele Castaldo', 'Antonio Marino', 'Marco Manna'],
  });
  const started = await service.applyAction(code, p2Token, {
    type: 'set_ready',
    ready: true,
    squad: ['Michele e Bruno', 'Stepan e Cesarini'],
  });
  assert.equal(started.ok, true);
  if (!started.ok) return;

  const activeSeat = started.data.room.match!.activeSeat;
  const activeToken = activeSeat === 'p1' ? p1Token : p2Token;
  const idleToken = activeSeat === 'p1' ? p2Token : p1Token;

  // Cambio fuori turno -> 409
  const wrongTurn = await service.applyAction(code, idleToken, { type: 'switch_fighter', benchIndex: 0 });
  assert.equal(wrongTurn.ok, false);
  if (!wrongTurn.ok) assert.equal(wrongTurn.status, 409);

  // Indice panchina inesistente -> 400
  const badIdx = await service.applyAction(code, activeToken, { type: 'switch_fighter', benchIndex: 4 });
  assert.equal(badIdx.ok, false);
  if (!badIdx.ok) assert.equal(badIdx.status, 400);

  // Attacco del primo giocatore così l'avversario subisce danno, poi l'avversario cambia Amico preservando HP danneggiati
  const atk1 = await service.applyAction(code, activeToken, {
    type: 'attack',
    expectedTurn: 1,
    actionId: 'sw-atk-1',
  });
  assert.equal(atk1.ok, true);
  if (!atk1.ok) return;

  const secondSeat = atk1.data.room.match!.activeSeat;
  const secondToken = secondSeat === 'p1' ? p1Token : p2Token;
  const damagedBefore = atk1.data.room.match!.fighters[secondSeat];
  assert.ok(damagedBefore.hp < damagedBefore.maxHp, 'il secondo giocatore deve aver subito danno prima del cambio');

  const sw = await service.applyAction(code, secondToken, {
    type: 'switch_fighter',
    benchIndex: 0,
    expectedTurn: atk1.data.room.match!.turn,
    actionId: 'sw-tag-1',
  });
  assert.equal(sw.ok, true);
  if (!sw.ok) return;

  const afterSwitchFighter = sw.data.room.match!.fighters[secondSeat];
  assert.notEqual(afterSwitchFighter.name, damagedBefore.name, 'il combattente attivo deve essere cambiato');
  assert.equal(afterSwitchFighter.benchDetails[0].name, damagedBefore.name);
  assert.equal(
    afterSwitchFighter.benchDetails[0].hp,
    damagedBefore.hp,
    'gli HP danneggiati dell Amico richiamato devono restare preservati senza cure gratis',
  );
  assert.ok(sw.data.room.match!.events.some((e) => e.type === 'tag-in'));

  // Idempotenza doppio clic cambio
  const dupSw = await service.applyAction(code, secondToken, {
    type: 'switch_fighter',
    benchIndex: 0,
    actionId: 'sw-tag-1',
  });
  assert.equal(dupSw.ok, true);
  if (dupSw.ok) assert.equal(dupSw.idempotent, true);
});

test('Blind pick in lobby: le carte avversarie sono nascoste lato server fino all inizio dello scontro VS', async () => {
  const service = createRoomService(createMemoryRoomStore(), { clock: () => 4_000_000 });
  const c = await service.createRoom({ playerName: 'HostOne', zoneId: 'foresta', normalizeStats: true });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  const { code } = c.data.room;
  const p1Token = c.data.playerToken;

  const j = await service.joinRoom(code, { playerName: 'GuestTwo' });
  assert.equal(j.ok, true);
  if (!j.ok) return;
  const p2Token = j.data.playerToken;

  await service.applyAction(code, p1Token, {
    type: 'set_squad',
    squad: ['Michele Castaldo', 'Antonio Marino', 'Marco Manna'],
  });
  await service.applyAction(code, p2Token, {
    type: 'set_squad',
    squad: ['Michele e Bruno', 'Stepan e Cesarini', 'Ugo e Cesarini'],
  });

  // P1 vede la propria squadra ma NON quella di P2
  const p1View = await service.getRoom(code, p1Token);
  assert.equal(p1View.ok, true);
  if (!p1View.ok) return;
  assert.equal(p1View.data.room.players.p1.squadHidden, false);
  assert.equal(p1View.data.room.players.p1.squad.length, 3);
  assert.equal(p1View.data.room.players.p2?.squadHidden, true);
  assert.deepEqual(p1View.data.room.players.p2?.squad, []);
  assert.equal(p1View.data.room.players.p2?.squadCount, 3);

  // Quando entrambi sono pronti, lo scontro inizia e le squadre vengono rivelate
  await service.applyAction(code, p1Token, { type: 'set_ready', ready: true });
  const started = await service.applyAction(code, p2Token, { type: 'set_ready', ready: true });
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.data.room.phase, 'playing');
  assert.equal(started.data.room.players.p1.squadHidden, false);
  assert.equal(started.data.room.players.p2?.squadHidden, false);
  assert.equal(started.data.room.players.p1.squad.length, 3);
  assert.equal(started.data.room.players.p2?.squad.length, 3);
});

test('Nome combattente salvato in GameSaveV1 con cooldown di 5 minuti per le modifiche', () => {
  let now = 5_000_000;
  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock: () => now });

  assert.equal(store.getState().fighterName, null);
  const first = store.setFighterName('  T3rzo  ');
  assert.equal(first.ok, true);
  assert.equal(store.getState().fighterName, 'T3rzo');

  // Cambio immediato dopo 1 minuto -> bloccato da cooldown 5m
  now += 60_000;
  const tooSoon = store.setFighterName('NuovoNome');
  assert.equal(tooSoon.ok, false);
  if (!tooSoon.ok) {
    assert.equal(tooSoon.reason, 'cooldown');
    assert.equal(tooSoon.remainingMs, FIGHTER_NAME_COOLDOWN_MS - 60_000);
  }
  assert.equal(store.getState().fighterName, 'T3rzo');

  // Dopo 5 minuti -> modifica consentita e persistita al reload
  now += FIGHTER_NAME_COOLDOWN_MS;
  const changed = store.setFighterName('Capitano');
  assert.equal(changed.ok, true);
  assert.equal(store.getState().fighterName, 'Capitano');

  const reloaded = createGameStore(storage, { clock: () => now });
  assert.equal(reloaded.getState().fighterName, 'Capitano');
});

test('Terminologia italiana coerente (mai "partita") e bypass invito /multiplayer?room=CODE', () => {
  const files = [
    'components/MultiplayerArena.tsx',
    'components/MultiplayerSquadBuilder.tsx',
    'components/RoomQrCode.tsx',
    'lib/multiplayer/service.ts',
    'components/redesign/HubModes.tsx',
  ];
  for (const rel of files) {
    const content = readFileSync(join(__dirname, '..', rel), 'utf8');
    assert.equal(/\bpartita\b/i.test(content), false, `Trovata parola vietata "partita" in ${rel}`);
  }

  const gate = readFileSync(join(__dirname, '..', 'components/redesign/PresentationGate.tsx'), 'utf8');
  assert.ok(gate.includes("'/multiplayer'"), 'PresentationGate deve includere /multiplayer in PREMIUM_ROUTES');
  assert.ok(gate.includes('hasRoomInviteParam'), 'PresentationGate deve permettere accesso diretto ai link invito ?room=CODE');
});
