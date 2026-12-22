import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createCombatEngine,
  stepCombatActiveMove,
  stepCombatGuard,
  stepCombatSwitch,
  stepCombatTurn,
  type FighterSpec,
} from '../lib/game/engine';
import {
  applyTelegraphMultiplier,
  BOSS_TELEGRAPH_MULTIPLIER,
  canUseGuard,
  computeGuardCounterDamage,
  computeGuardedDamage,
  evaluateBossTelegraph,
  GUARD_COOLDOWN_TURNS,
  tickGuardCooldown,
} from '../lib/game/tactical';
import { DEFAULT_TRAINING_SANDBOX_CONFIG } from '../lib/game/training-sandbox';
import { selectGodotSnapshot } from '../lib/godot-battle';
import { buildMultiplayerLiveCues, buildMultiplayerLiveInput } from '../lib/multiplayer/godot-adapter';
import { createRoomService } from '../lib/multiplayer/service';
import { createMemoryRoomStore } from '../lib/multiplayer/store';
import { MAX_LIVE_VIEW_EVENTS } from '../lib/multiplayer/types';
import { newGameSave, serializeSave } from '../lib/save';
import { IMPORT_RECOVERY_KEY, loadGameSave, pruneStaleDailyHistory, SAVE_KEY } from '../lib/storage';

function makeFighter(name: string, overrides: Partial<FighterSpec['stats']> = {}): FighterSpec {
  return {
    name,
    stats: {
      attack: 40,
      health: 300,
      defense: 15,
      speed: 20,
      critChance: 0,
      ...overrides,
    },
    enemyPassives: [],
  };
}

test('tactical helpers: riduzione 50%, contrattacco deterministico, cooldown e telegrafia boss', () => {
  assert.deepEqual(computeGuardedDamage(100), { dmg: 50, mitigated: 50 });
  assert.deepEqual(computeGuardedDamage(1), { dmg: 1, mitigated: 0 });
  assert.deepEqual(computeGuardedDamage(0), { dmg: 0, mitigated: 0 });

  assert.equal(computeGuardCounterDamage(50, 10), Math.floor(50 * 0.6 - 10 * 0.35));
  assert.equal(computeGuardCounterDamage(5, 100), 3, 'il contrattacco infligge sempre almeno 3 danni');

  assert.equal(canUseGuard(0), true);
  assert.equal(canUseGuard(GUARD_COOLDOWN_TURNS), false);
  assert.equal(tickGuardCooldown(1), 0);
  assert.equal(tickGuardCooldown(0), 0);

  // Boss telegraph: ciclo ogni 3° attacco e soglia 50% HP
  assert.equal(
    evaluateBossTelegraph({ isBoss: false, nextEnemyAttackNumber: 3, enemyHp: 100, enemyMaxHp: 500, thresholdTelegraphUsed: false }).active,
    false,
  );
  assert.equal(
    evaluateBossTelegraph({ isBoss: true, nextEnemyAttackNumber: 2, enemyHp: 400, enemyMaxHp: 500, thresholdTelegraphUsed: false }).active,
    false,
  );
  const cycleHit = evaluateBossTelegraph({ isBoss: true, nextEnemyAttackNumber: 3, enemyHp: 400, enemyMaxHp: 500, thresholdTelegraphUsed: false });
  assert.equal(cycleHit.active, true);
  assert.equal(cycleHit.reason, 'cycle');
  assert.equal(cycleHit.consumesThreshold, false);

  const thresholdHit = evaluateBossTelegraph({ isBoss: true, nextEnemyAttackNumber: 2, enemyHp: 250, enemyMaxHp: 500, thresholdTelegraphUsed: false });
  assert.equal(thresholdHit.active, true);
  assert.equal(thresholdHit.reason, 'threshold');
  assert.equal(thresholdHit.consumesThreshold, true);

  const boosted = applyTelegraphMultiplier(40, true);
  assert.equal(boosted.dmg, Math.floor(40 * BOSS_TELEGRAPH_MULTIPLIER));
  assert.equal(boosted.bonus, boosted.dmg - 40);
  assert.deepEqual(applyTelegraphMultiplier(40, false), { dmg: 40, bonus: 0 });

  assert.equal(DEFAULT_TRAINING_SANDBOX_CONFIG.dummyTelegraph, false);
});

test('Engine Guard-Counter: dimezza il danno nemico (−50%), infligge contrattacco e rispetta cooldown di 1 turno', () => {
  const player = makeFighter('TesterPlayer', { attack: 45, defense: 10, health: 400, speed: 30, critChance: 0 });
  const enemy = makeFighter('TesterEnemy', { attack: 50, defense: 10, health: 400, speed: 20, critChance: 0 });

  // Controllo senza Guardia: il nemico attacca il giocatore normalmente
  const ctrl = createCombatEngine({ seed: 'guard-control', zoneId: 'prova', player, enemy, firstSide: 'enemy' });
  const ctrlHit = stepCombatTurn(ctrl.state);
  const unguardedDamage = player.stats.health - ctrlHit.state.player.hp;
  assert.ok(unguardedDamage > 20, 'il colpo non difeso deve infliggere danno significativo');

  // Con Guardia: Turno 1 giocatore usa Guardia -> Turno 2 nemico attacca
  const eng = createCombatEngine({ seed: 'guard-control', zoneId: 'prova', player, enemy, firstSide: 'player' });
  const g1 = stepCombatGuard(eng.state);
  assert.equal(g1.guarded, true);
  assert.equal(g1.state.player.guarding, true);
  assert.equal(g1.state.player.guardCooldown, 1);
  assert.equal(g1.state.activeSide, 'enemy');
  assert.ok(g1.events.some((e) => e.type === 'guard' && e.actor === 'player'));

  const enemyReply = stepCombatTurn(g1.state);
  const guardedDamage = player.stats.health - enemyReply.state.player.hp;
  const expectedGuarded = computeGuardedDamage(unguardedDamage).dmg;
  assert.equal(guardedDamage, expectedGuarded, 'la Guardia deve dimezzare il danno in ingresso del 50%');
  assert.equal(enemyReply.state.player.guarding, false, 'la posizione di Guardia si consuma sul colpo ricevuto');

  const expectedCounter = computeGuardCounterDamage(player.stats.attack, enemy.stats.defense);
  assert.equal(
    enemy.stats.health - enemyReply.state.enemy.hp,
    expectedCounter,
    'il contrattacco deve infliggere esattamente il danno calcolato al nemico',
  );
  assert.ok(enemyReply.events.some((e) => e.type === 'counter' && e.actor === 'player' && e.target === 'enemy'));

  // Anti-stallo: al turno successivo del giocatore (Turno 3) Guardia è in ricarica!
  assert.equal(enemyReply.state.activeSide, 'player');
  assert.equal(enemyReply.state.player.guardCooldown, 1);
  const blockedGuard = stepCombatGuard(enemyReply.state);
  assert.equal(blockedGuard.guarded, false, 'impossibile usare Guardia due turni di fila');

  // Dopo un attacco normale del giocatore + risposta nemica, la ricarica torna a 0
  const atkTurn = stepCombatTurn(enemyReply.state);
  assert.equal(atkTurn.state.player.guardCooldown, 0, 'la ricarica scende a 0 dopo un turno non-Guardia');
  const enemyTurn2 = stepCombatTurn(atkTurn.state);
  const g2 = stepCombatGuard(enemyTurn2.state);
  assert.equal(g2.guarded, true, 'Guardia di nuovo disponibile dopo 1 turno di ricarica');
});

test('Engine Antonio Rapidità (2 azioni): guardCooldown scende solo a fine turno, non dopo la prima azione', () => {
  const antonio = makeFighter('Antonio Marino', { attack: 40, defense: 10, health: 400, speed: 30, critChance: 0 });
  const enemy = makeFighter('HeavyStriker', { attack: 40, defense: 10, health: 500, speed: 20, critChance: 0 });

  const eng = createCombatEngine({ seed: 'antonio-rapidity-guard-cd', zoneId: 'prova', player: antonio, enemy, firstSide: 'player' });
  // Porta Antonio appena sopra 40% così la risposta nemica (dimezzata da Guardia) lo fa scendere sotto 40% attivando Rinforzi Canini + Rapidità
  eng.state.player.hp = 165;
  const g1 = stepCombatGuard(eng.state);
  assert.equal(g1.guarded, true);
  assert.equal(g1.state.player.guardCooldown, 1);

  const enemyReply = stepCombatTurn(g1.state);
  assert.equal(enemyReply.state.player.antonio?.reinforcements, 'active', 'Rinforzi canini devono attivarsi sotto 40% HP');
  assert.equal(enemyReply.state.player.antonio?.rapidityPending, true);
  assert.equal(enemyReply.state.activeSide, 'player');

  // Prima azione del turno con Rapidità (2 azioni): attacca -> resta 1 azione al giocatore e guardCooldown resta 1!
  const action1 = stepCombatTurn(enemyReply.state);
  assert.equal(action1.state.activeSide, 'player');
  assert.equal(action1.state.actionsRemaining, 1);
  assert.equal(action1.state.player.guardCooldown, 1, 'guardCooldown NON deve scendere prima della fine del turno');
  assert.equal(stepCombatGuard(action1.state).guarded, false, 'impossibile fare Guardia sulla seconda azione dello stesso turno di ricarica');

  // Seconda azione del turno: termina il turno del giocatore e porta guardCooldown a 0
  const action2 = stepCombatTurn(action1.state);
  assert.equal(action2.state.activeSide, 'enemy');
  assert.equal(action2.state.player.guardCooldown, 0, 'guardCooldown scende a 0 a fine turno');
});

test('Engine Guard-Counter KO: un contrattacco letale conclude lo scontro con vittoria del difensore', () => {
  const player = makeFighter('CounterHero', { attack: 60, defense: 10, health: 300, speed: 30, critChance: 0 });
  const enemy = makeFighter('GlassEnemy', { attack: 40, defense: 10, health: 15, speed: 20, critChance: 0 });

  const eng = createCombatEngine({ seed: 'guard-ko', zoneId: 'prova', player, enemy, firstSide: 'player' });
  const g1 = stepCombatGuard(eng.state);
  const reply = stepCombatTurn(g1.state);

  assert.equal(reply.state.enemy.hp, 0);
  assert.equal(reply.state.over, true);
  assert.equal(reply.state.winner, 'player');
  assert.ok(reply.events.some((e) => e.type === 'counter'));
  assert.ok(reply.events.some((e) => e.type === 'outcome' && e.winner === 'player'));
});

test('Engine Guard vs Guard e Guard vs Switch: nessun danno fantasma e nessuno stallo', () => {
  const p1 = makeFighter('P1', { attack: 40, defense: 15, health: 300, speed: 25, critChance: 0 });
  const p2 = makeFighter('P2', { attack: 40, defense: 15, health: 300, speed: 20, critChance: 0 });
  const p2Bench = makeFighter('P2Bench', { attack: 35, defense: 15, health: 280, speed: 18, critChance: 0 });

  // Guard vs Guard
  const eng1 = createCombatEngine({ seed: 'guard-vs-guard', zoneId: 'prova', player: p1, enemy: p2, firstSide: 'player' });
  const s1 = stepCombatGuard(eng1.state);
  assert.equal(s1.guarded, true);
  assert.equal(s1.state.player.guarding, true);

  const s2 = stepCombatGuard(s1.state);
  assert.equal(s2.guarded, true);
  assert.equal(s2.state.player.guarding, false, 'la Guardia di P1 scade se P2 sceglie Guardia');
  assert.equal(s2.state.enemy.guarding, true);
  assert.equal(s2.state.player.hp, 300);
  assert.equal(s2.state.enemy.hp, 300);
  assert.equal(s2.events.some((e) => e.type === 'counter'), false);
  // Entrambi hanno cooldown 1 -> nessuno può stallare al turno successivo
  assert.equal(stepCombatGuard(s2.state).guarded, false);

  // Guard vs Switch
  const eng2 = createCombatEngine({
    seed: 'guard-vs-switch',
    zoneId: 'prova',
    player: p1,
    enemy: p2,
    enemyBench: [p2Bench],
    firstSide: 'player',
  });
  const sw1 = stepCombatGuard(eng2.state);
  assert.equal(sw1.state.player.guarding, true);
  const sw2 = stepCombatSwitch(sw1.state, 0);
  assert.equal(sw2.switched, true);
  assert.equal(sw2.state.player.guarding, false, 'la Guardia di P1 scade pulita quando P2 cambia Amico');
  assert.equal(sw2.state.player.hp, 300);
  assert.equal(sw2.state.enemy.name, 'P2Bench');
});

test('PvE Boss Telegraphing: avvisa 1 turno prima (ogni 3° attacco e sotto 50% HP) e infligge ×1.5 se non parato', () => {
  const player = makeFighter('Hero', { attack: 20, defense: 10, health: 600, speed: 30, critChance: 0 });
  const boss = makeFighter('BossTest', { attack: 40, defense: 10, health: 800, speed: 20, critChance: 0 });

  // Scontro Boss (isBoss: true) vs controllo Non-Boss (isBoss: false)
  let bossState = createCombatEngine({ seed: 'boss-tele-1', zoneId: 'prova', player, enemy: boss, firstSide: 'player', isBoss: true }).state;
  let normalState = createCombatEngine({ seed: 'boss-tele-1', zoneId: 'prova', player, enemy: boss, firstSide: 'player', isBoss: false }).state;

  // Turno 1 (P atk), Turno 2 (Boss atk #1), Turno 3 (P atk), Turno 4 (Boss atk #2 -> arma Carica Letale per atk #3!)
  let telegraphArmedEvents = 0;
  for (let i = 0; i < 4; i++) {
    const bStep = stepCombatTurn(bossState);
    bossState = bStep.state;
    telegraphArmedEvents += bStep.events.filter((e) => e.type === 'telegraph').length;
    normalState = stepCombatTurn(normalState).state;
  }

  assert.equal(bossState.activeSide, 'player', 'il giocatore deve avere un turno intero per reagire al telegraph');
  assert.equal(bossState.enemyTelegraph, true, 'dopo il 2° attacco del boss, la Carica Letale deve essere telegrafata per il 3°');
  assert.equal(normalState.enemyTelegraph, false, 'un nemico normale non deve telegrafare');
  assert.equal(telegraphArmedEvents, 1);

  // Branch A: giocatore ignora il telegraph e attacca -> il boss scatena il colpo ×1.5!
  const pIgnore = stepCombatTurn(bossState);
  const hpBeforeBossBigHit = pIgnore.state.player.hp;
  const bossBigHit = stepCombatTurn(pIgnore.state);
  const unguardedTelegraphDmg = hpBeforeBossBigHit - bossBigHit.state.player.hp;

  const pNorm = stepCombatTurn(normalState);
  const hpBeforeNormHit = pNorm.state.player.hp;
  const normHit = stepCombatTurn(pNorm.state);
  const normalDmg = hpBeforeNormHit - normHit.state.player.hp;

  assert.equal(bossBigHit.state.enemyTelegraph, false, 'il flag enemyTelegraph si azzera dopo il colpo caricato');
  assert.equal(
    unguardedTelegraphDmg,
    Math.floor(normalDmg * BOSS_TELEGRAPH_MULTIPLIER),
    'la Carica Letale non parata deve infliggere ×1.5 danni rispetto a un colpo normale',
  );

  // Branch B: giocatore reagisce al telegraph usando Guardia -> danno dimezzato + contrattacco!
  const pGuard = stepCombatGuard(bossState);
  assert.equal(pGuard.guarded, true);
  const bossGuardedHit = stepCombatTurn(pGuard.state);
  const guardedTelegraphDmg = pGuard.state.player.hp - bossGuardedHit.state.player.hp;
  assert.equal(
    guardedTelegraphDmg,
    computeGuardedDamage(unguardedTelegraphDmg).dmg,
    'Guardia deve dimezzare anche la Carica Letale del boss',
  );
  assert.ok(bossGuardedHit.events.some((e) => e.type === 'counter' && e.actor === 'player'));

  // Soglia 50% HP: il boss scende sotto il 50% e arma una Carica Letale unica
  const lowBossEng = createCombatEngine({
    seed: 'boss-threshold',
    zoneId: 'prova',
    player: makeFighter('Hero', { attack: 10, defense: 10, health: 600, speed: 10, critChance: 0 }),
    enemy: makeFighter('BossThreshold', { attack: 30, defense: 10, health: 400, speed: 30, critChance: 0 }),
    firstSide: 'enemy',
    isBoss: true,
  });
  lowBossEng.state.enemy.hp = 190; // < 50% di 400
  const thStep = stepCombatTurn(lowBossEng.state);
  assert.equal(thStep.state.enemyTelegraph, true, 'sotto il 50% HP il boss deve telegrafare la Carica Letale');
  assert.equal(thStep.state.bossThresholdTelegraphUsed, true);
});

test('Multiplayer PvP: parità server-authoritative Guardia (guard vs attack, cooldown 409, guard vs guard e cue Godot)', async () => {
  let now = 7_000_000;
  const service = createRoomService(createMemoryRoomStore(), { clock: () => now });

  const c = await service.createRoom({ playerName: 'Tattico1', zoneId: 'prova', normalizeStats: true });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  const { code } = c.data.room;
  const p1Token = c.data.playerToken;

  const j = await service.joinRoom(code, { playerName: 'Tattico2' });
  assert.equal(j.ok, true);
  if (!j.ok) return;
  const p2Token = j.data.playerToken;

  await service.applyAction(code, p1Token, { type: 'set_ready', ready: true, squad: ['Michele Castaldo', 'Marco Manna'] });
  const started = await service.applyAction(code, p2Token, { type: 'set_ready', ready: true, squad: ['Antonio Marino', 'Bruno Silvati'] });
  assert.equal(started.ok, true);
  if (!started.ok) return;

  const firstSeat = started.data.room.match!.activeSeat;
  const secondSeat = firstSeat === 'p1' ? 'p2' : 'p1';
  const firstToken = firstSeat === 'p1' ? p1Token : p2Token;
  const secondToken = secondSeat === 'p1' ? p1Token : p2Token;

  // Guardia fuori turno -> 409 not-your-turn
  const wrongGuard = await service.applyAction(code, secondToken, { type: 'guard', expectedTurn: 1 });
  assert.equal(wrongGuard.ok, false);
  if (!wrongGuard.ok) {
    assert.equal(wrongGuard.status, 409);
    assert.equal(wrongGuard.code, 'not-your-turn');
  }

  // Giocatore 1 attivo entra in Guardia (con idempotenza actionId)
  const gRes = await service.applyAction(code, firstToken, {
    type: 'guard',
    expectedTurn: 1,
    actionId: 'mp-guard-1',
  });
  assert.equal(gRes.ok, true);
  if (!gRes.ok) return;
  assert.equal(gRes.data.room.match!.fighters[firstSeat].guarding, true);
  assert.equal(gRes.data.room.match!.fighters[firstSeat].guardCooldown, 1);

  const gDup = await service.applyAction(code, firstToken, {
    type: 'guard',
    expectedTurn: 1,
    actionId: 'mp-guard-1',
  });
  assert.equal(gDup.ok, true);
  if (gDup.ok) assert.equal(gDup.idempotent, true);

  // Verifica contratto Godot LiveBattleInput durante la Guardia
  const liveInputGuarding = buildMultiplayerLiveInput({
    room: gRes.data.room,
    viewerSeat: firstSeat,
    cues: [],
    paused: false,
  });
  assert.ok(liveInputGuarding);
  assert.equal(liveInputGuarding!.playerGuarding, true);
  assert.equal(liveInputGuarding!.enemyGuarding, false);
  const snapGuarding = selectGodotSnapshot(liveInputGuarding!, 100);
  assert.equal(snapGuarding.playerGuarding, true);

  // Secondo giocatore attacca -> Guardia dimezza e contrattacca!
  const oppHpBefore = gRes.data.room.match!.fighters[secondSeat].hp;
  const atkRes = await service.applyAction(code, secondToken, {
    type: 'attack',
    expectedTurn: gRes.data.room.match!.turn,
    actionId: 'mp-atk-vs-guard',
  });
  assert.equal(atkRes.ok, true);
  if (!atkRes.ok) return;

  assert.equal(atkRes.data.room.match!.fighters[firstSeat].guarding, false);
  assert.ok(
    atkRes.data.room.match!.fighters[secondSeat].hp < oppHpBefore,
    'l attaccante deve aver subito il contrattacco in PvP',
  );

  // Verifica conversione eventi -> cue Godot ('guard' e 'counter')
  const freshAfterAtk = atkRes.data.room.match!.events.slice(-8);
  let cid = 0;
  const { cues } = buildMultiplayerLiveCues(freshAfterAtk, firstSeat, 500, () => ++cid);
  assert.ok(cues.some((c) => c.kind === 'guard' && c.side === 'player'));
  assert.ok(cues.some((c) => c.kind === 'counter' && c.side === 'player'));

  // Anti-stallo lato server: primo giocatore prova Guardia di nuovo subito -> 409 guard-cooldown
  const cdBlocked = await service.applyAction(code, firstToken, {
    type: 'guard',
    expectedTurn: atkRes.data.room.match!.turn,
    actionId: 'mp-guard-spam',
  });
  assert.equal(cdBlocked.ok, false);
  if (!cdBlocked.ok) {
    assert.equal(cdBlocked.status, 409);
    assert.equal(cdBlocked.code, 'guard-cooldown');
  }

  // Primo giocatore usa attacco normale -> cooldown scende a 0; secondo giocatore entra in Guardia; poi primo giocatore entra in Guardia (Guard vs Guard!)
  const p1Normal = await service.applyAction(code, firstToken, {
    type: 'attack',
    expectedTurn: atkRes.data.room.match!.turn,
    actionId: 'mp-atk-clear-cd',
  });
  assert.equal(p1Normal.ok, true);
  if (!p1Normal.ok) return;
  assert.equal(p1Normal.data.room.match!.fighters[firstSeat].guardCooldown, 0);

  if (p1Normal.data.room.phase === 'playing') {
    const p2Guard = await service.applyAction(code, secondToken, {
      type: 'guard',
      expectedTurn: p1Normal.data.room.match!.turn,
      actionId: 'mp-p2-guard',
    });
    assert.equal(p2Guard.ok, true);
    if (!p2Guard.ok) return;
    assert.equal(p2Guard.data.room.match!.fighters[secondSeat].guarding, true);

    const p1GuardVsGuard = await service.applyAction(code, firstToken, {
      type: 'guard',
      expectedTurn: p2Guard.data.room.match!.turn,
      actionId: 'mp-p1-guard-vs-guard',
    });
    assert.equal(p1GuardVsGuard.ok, true);
    if (!p1GuardVsGuard.ok) return;
    assert.equal(p1GuardVsGuard.data.room.match!.fighters[secondSeat].guarding, false);
    assert.equal(p1GuardVsGuard.data.room.match!.fighters[firstSeat].guarding, true);
    assert.equal(p1GuardVsGuard.data.room.match!.fighters[firstSeat].guardCooldown, 1);
    assert.equal(p1GuardVsGuard.data.room.match!.fighters[secondSeat].guardCooldown, 1);
  }
});

test('Scaling: SSE peekRoomForStream fast-path (zero CAS su unchanged), timeout reconcile e cap RoomView.events live', async () => {
  let now = 8_000_000;
  const baseStore = createMemoryRoomStore();
  let casCalls = 0;
  const trackedStore = {
    kind: baseStore.kind,
    get: baseStore.get.bind(baseStore),
    create: baseStore.create.bind(baseStore),
    delete: baseStore.delete.bind(baseStore),
    cleanupExpired: baseStore.cleanupExpired.bind(baseStore),
    subscribe: baseStore.subscribe.bind(baseStore),
    async compareAndSwap(code: string, expectedVersion: number, nextRoom: Parameters<typeof baseStore.compareAndSwap>[2]) {
      casCalls += 1;
      return baseStore.compareAndSwap(code, expectedVersion, nextRoom);
    },
  };
  const service = createRoomService(trackedStore, { clock: () => now, disconnectGraceMs: 18_000 });

  const c = await service.createRoom({ playerName: 'StreamP1', zoneId: 'prova', normalizeStats: true, turnTimeoutMs: 15_000 });
  assert.equal(c.ok, true);
  if (!c.ok) return;
  const { code } = c.data.room;
  const p1Token = c.data.playerToken;
  const j = await service.joinRoom(code, { playerName: 'StreamP2' });
  assert.equal(j.ok, true);
  if (!j.ok) return;
  const p2Token = j.data.playerToken;

  await service.applyAction(code, p1Token, { type: 'set_ready', ready: true, squad: ['Michele Castaldo', 'Antonio Marino', 'Marco Manna'] });
  const started = await service.applyAction(code, p2Token, { type: 'set_ready', ready: true, squad: ['Michele e Bruno', 'Stepan e Cesarini', 'Ugo e Cesarini'] });
  assert.equal(started.ok, true);
  if (!started.ok) return;

  const v0 = started.data.room.version;
  const casBefore = casCalls;

  // Tick SSE dopo 3s (sotto soglia presencePersistMs = 9s e sotto turnTimeoutMs = 15s) -> fast-path zero CAS!
  now += 3_000;
  const peekSame = await service.peekRoomForStream(code, p1Token, v0);
  assert.equal(peekSame.kind, 'unchanged');
  assert.equal(casCalls, casBefore, 'peekRoomForStream non deve fare compareAndSwap quando la stanza è invariata');

  // Se l avversario agisce, peekRoomForStream vede version > lastVersion e restituisce updated con zero CAS
  const activeToken = started.data.room.match!.activeSeat === 'p1' ? p1Token : p2Token;
  const act = await service.applyAction(code, activeToken, { type: 'attack', expectedTurn: 1, actionId: 'sse-act-1' });
  assert.equal(act.ok, true);
  const casAfterAct = casCalls;
  const peekUpdated = await service.peekRoomForStream(code, p1Token, v0);
  assert.equal(peekUpdated.kind, 'updated');
  assert.equal(casCalls, casAfterAct, 'peekRoomForStream su versione avanzata resta sola lettura');

  // Verifica cap RoomView.events durante fase playing (> MAX_LIVE_VIEW_EVENTS eventi)
  const rawRec = await baseStore.get(code);
  assert.ok(rawRec?.match);
  while (rawRec!.match!.events.length < MAX_LIVE_VIEW_EVENTS + 25) {
    rawRec!.match!.events.push({
      seq: ++rawRec!.match!.engine.seq,
      turn: rawRec!.match!.engine.turn,
      window: 'onTurnStart',
      type: 'turn-start',
      actor: 'player',
      label: 'Evento di riempimento',
    });
  }
  await baseStore.compareAndSwap(code, rawRec!.version, { ...rawRec!, version: rawRec!.version + 1 });
  const capped = await service.peekRoomForStream(code, p1Token, rawRec!.version);
  assert.equal(capped.kind, 'updated');
  if (capped.kind === 'updated') {
    assert.equal(capped.room.match!.events.length, MAX_LIVE_VIEW_EVENTS, 'durante lo scontro live RoomView.events è limitato alla finestra recente');
  }

  // Avanza oltre il timeout turno -> peekRoomForStream attiva reconcile e risolve il turno
  now += 20_000;
  const afterTimeout = await service.peekRoomForStream(code, p1Token, rawRec!.version + 1);
  assert.equal(afterTimeout.kind, 'updated');
  if (afterTimeout.kind === 'updated') {
    assert.ok(afterTimeout.room.match!.timeoutTurns >= 1);
  }
});

test('Scaling: localStorage hygiene (pruning daily >90 giorni e pulizia vecchi cardGame.beforeImport.*)', () => {
  const now = Date.parse('2026-06-15T12:00:00Z');
  const save = newGameSave(now);
  save.dailyTasks = {
    '2025-12-01': { win3: true }, // > 90 giorni -> rimosso
    '2026-03-10': { win3: true }, // > 90 giorni -> rimosso
    '2026-04-01': { win3: true }, // < 90 giorni -> conservato
    '2026-06-15': { pull1: true }, // oggi -> conservato
  };
  save.dailyProgress = {
    '2025-12-01': { wins: 3, pulls: 1, cards: 1 },
    '2026-06-15': { wins: 2, pulls: 0, cards: 0 },
  };
  save.dailyChallenge = {
    '2026-01-01': { completed: true, turns: 10, score: 500 },
    '2026-06-14': { completed: true, turns: 8, score: 900 },
  };

  const pruned = pruneStaleDailyHistory(save, now, 90);
  assert.deepEqual(Object.keys(pruned.dailyTasks).sort(), ['2026-04-01', '2026-06-15']);
  assert.deepEqual(Object.keys(pruned.dailyProgress ?? {}), ['2026-06-15']);
  assert.deepEqual(Object.keys(pruned.dailyChallenge ?? {}), ['2026-06-14']);

  // Verifica anche su storage completo con removeItem/key/length: 3 import consecutivi lasciano solo 1 beforeImport
  const map = new Map<string, string>();
  const browserLikeStorage = {
    get length() {
      return map.size;
    },
    key(i: number) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k: string) {
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
    removeItem(k: string) {
      map.delete(k);
    },
  };

  let tick = now;
  const session = loadGameSave(browserLikeStorage, () => tick);
  assert.equal(session.persist(save), true);
  // persist ha scritto la versione già potata!
  const storedSave = JSON.parse(map.get(SAVE_KEY)!);
  assert.deepEqual(Object.keys(storedSave.dailyTasks).sort(), ['2026-04-01', '2026-06-15']);

  for (let i = 1; i <= 3; i++) {
    tick += 1_000;
    const backup = { ...newGameSave(tick), currency: { fragments: 100 + i * 50 } };
    const res = session.importBackup(serializeSave(backup, tick));
    assert.equal(res.ok, true);
  }
  const beforeImportKeys = [...map.keys()].filter((k) => k.startsWith('cardGame.beforeImport.'));
  assert.equal(beforeImportKeys.length, 1, 'deve restare solo l ultimo snapshot beforeImport');
  assert.equal(map.get(IMPORT_RECOVERY_KEY), beforeImportKeys[0]);
});

test('Special & Final Move parity: stepCombatActiveMove popola moveName/hitDamages e buildMultiplayerLiveCues emette cue + impact su entrambi i lati', () => {
  const created = createCombatEngine({
    seed: 'special-parity-seed',
    zoneId: 'foresta',
    player: makeFighter('Antonio Marino', { speed: 40, health: 400 }),
    enemy: makeFighter('Michele Castaldo', { speed: 20, health: 400 }),
  });

  // 1) Giocatore (p1) usa Signature multi-hit ("Morso di Casoria", 2 colpi)
  const sigStep = stepCombatActiveMove(created.state, 'signature');
  assert.equal(sigStep.executed, true);
  const sigEvent = sigStep.events.find((e) => e.type === 'skill');
  assert.ok(sigEvent, 'deve essere emesso un evento skill');
  assert.equal(sigEvent!.moveName, 'Morso di Casoria');
  assert.equal(sigEvent!.moveIcon, '🩸');
  assert.ok(Array.isArray(sigEvent!.hitDamages) && sigEvent!.hitDamages.length === 2, 'hitDamages deve avere 2 colpi per Morso di Casoria');
  assert.equal(
    sigEvent!.hitDamages!.reduce((acc, v) => acc + v, 0),
    sigEvent!.amount,
    'la somma di hitDamages deve combaciare col danno totale',
  );

  // Cue dal punto di vista del viewer p1 (lato 'player') a velocità 1×
  let cid = 0;
  const p1View = buildMultiplayerLiveCues(sigStep.events, 'p1', 1000, () => ++cid, 1, {
    p1: 'Antonio Marino',
    p2: 'Michele Castaldo',
  });
  const sigCueP1 = p1View.cues.find((c) => c.kind === 'skill');
  const impactCueP1 = p1View.cues.find((c) => c.kind === 'impact');
  assert.ok(sigCueP1 && sigCueP1.kind === 'skill');
  assert.equal(sigCueP1!.side, 'player');
  assert.equal(sigCueP1!.introMs, 1350);
  assert.equal(sigCueP1!.duration, 1350 + 1650);
  assert.equal(sigCueP1!.moveName, 'Morso di Casoria');
  assert.equal(sigCueP1!.vfx, 'flurry');
  assert.ok(impactCueP1 && impactCueP1.kind === 'impact');
  assert.equal(impactCueP1!.side, 'enemy');
  assert.equal(impactCueP1!.at, 1000 + 1350);

  // Stesso evento visto dal viewer p2 -> lato 'enemy', velocità 2× (fastIntroMs)
  const p2View = buildMultiplayerLiveCues(sigStep.events, 'p2', 2000, () => ++cid, 2, {
    p1: 'Antonio Marino',
    p2: 'Michele Castaldo',
  });
  const sigCueP2 = p2View.cues.find((c) => c.kind === 'skill');
  const impactCueP2 = p2View.cues.find((c) => c.kind === 'impact');
  assert.ok(sigCueP2 && sigCueP2.kind === 'skill');
  assert.equal(sigCueP2!.side, 'enemy');
  assert.equal(sigCueP2!.introMs, 750);
  assert.equal(sigCueP2!.duration, 750 + 1650);
  assert.ok(impactCueP2 && impactCueP2.kind === 'impact');
  assert.equal(impactCueP2!.side, 'player');
  assert.equal(impactCueP2!.at, 2000 + 750);

  // 2) Avversario (p2 = Michele Castaldo) carica Energia a 100 e scatena l'Ultima (3 colpi)
  const primedState = structuredClone(sigStep.state);
  primedState.enemy.active!.energy = 100;
  const ultStep = stepCombatActiveMove(primedState, 'ultimate');
  assert.equal(ultStep.executed, true);
  const ultEvent = ultStep.events.find((e) => e.type === 'ultimate');
  assert.ok(ultEvent, 'deve essere emesso un evento ultimate');
  assert.equal(ultEvent!.moveName, 'Furia Super Saiyan 3');
  assert.ok(Array.isArray(ultEvent!.hitDamages) && ultEvent!.hitDamages.length === 3, 'Furia Super Saiyan 3 deve avere 3 colpi in hitDamages');

  // Viewer p1 vede l'Ultima nemica sul lato 'enemy' con impact sul lato 'player'
  const ultForP1 = buildMultiplayerLiveCues(ultStep.events, 'p1', 3000, () => ++cid, 1, {
    p1: 'Antonio Marino',
    p2: 'Michele Castaldo',
  });
  const ultCueEnemy = ultForP1.cues.find((c) => c.kind === 'ultimate');
  const ultImpactPlayer = ultForP1.cues.find((c) => c.kind === 'impact');
  assert.ok(ultCueEnemy && ultCueEnemy.kind === 'ultimate');
  assert.equal(ultCueEnemy!.side, 'enemy');
  assert.equal(ultCueEnemy!.introMs, 2200);
  assert.equal(ultCueEnemy!.duration, 2200 + 2050);
  assert.equal(ultCueEnemy!.moveName, 'Furia Super Saiyan 3');
  assert.ok(ultImpactPlayer && ultImpactPlayer.kind === 'impact');
  assert.equal(ultImpactPlayer!.side, 'player');
  assert.equal(ultImpactPlayer!.at, 3000 + 2200);

  // Viewer p2 vede la propria Ultima sul lato 'player' con impact sul lato 'enemy'
  const ultForP2 = buildMultiplayerLiveCues(ultStep.events, 'p2', 4000, () => ++cid, 1, {
    p1: 'Antonio Marino',
    p2: 'Michele Castaldo',
  });
  const ultCuePlayer = ultForP2.cues.find((c) => c.kind === 'ultimate');
  const ultImpactEnemy = ultForP2.cues.find((c) => c.kind === 'impact');
  assert.ok(ultCuePlayer && ultCuePlayer.kind === 'ultimate');
  assert.equal(ultCuePlayer!.side, 'player');
  assert.ok(ultImpactEnemy && ultImpactEnemy.kind === 'impact');
  assert.equal(ultImpactEnemy!.side, 'enemy');
});
