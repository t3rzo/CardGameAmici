import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ENEMIES } from '../lib/data/enemies';
import { ZONES, TRAINING_ZONE } from '../lib/data/zones';
import {
  AUTO_FARM_EFFICIENCY_TABLE,
  autoFarmNextDelayMs,
  autoFarmStopMessage,
  canUseAutoFarm,
  computeAutoFarmEfficiency,
  createAutoFarmSession,
  DEFAULT_AUTO_FARM_CONFIG,
  MAX_CONSECUTIVE_DEFEATS,
  newlyUnlockedZone,
  parseAutoFarmConfig,
  recordAutoFarmBattle,
  stopAutoFarmSession,
} from '../lib/game/auto-farm';
import { applyBattleOutcome, resolveVictory } from '../lib/game/battle';
import { createGameStore } from '../lib/game/store';
import { DEFAULT_SAVE } from '../lib/types';
import { FakeStorage } from './fakeStorage';

test('canUseAutoFarm: abilitato solo sulle 5 zone di progressione standard', () => {
  for (const z of ZONES) {
    assert.equal(canUseAutoFarm(z.id), true, `Expected ${z.id} to be eligible`);
    assert.equal(canUseAutoFarm(z.id, { dailyMode: true }), false);
    assert.equal(canUseAutoFarm(z.id, { ghostMode: true }), false);
  }
  assert.equal(canUseAutoFarm(TRAINING_ZONE.id), false);
  assert.equal(canUseAutoFarm('zona-inesistente'), false);
});

test('computeAutoFarmEfficiency: 100% sulla frontiera, scala sulle zone superate', () => {
  // Lv 1: frontiera = foresta
  const lv1 = computeAutoFarmEfficiency(1, 'foresta');
  assert.equal(lv1.isFrontier, true);
  assert.equal(lv1.xpFactor, 1.0);
  assert.equal(lv1.ffFactor, 1.0);
  assert.equal(lv1.frontierZone.id, 'foresta');
  assert.equal(lv1.nextLockedZone?.id, 'città');

  // Lv 5: frontiera = città; foresta è 1 zona indietro
  const lv5Citta = computeAutoFarmEfficiency(5, 'città');
  assert.equal(lv5Citta.isFrontier, true);
  assert.equal(lv5Citta.xpFactor, 1.0);
  assert.equal(lv5Citta.ffFactor, 1.0);

  const lv5Foresta = computeAutoFarmEfficiency(5, 'foresta');
  assert.equal(lv5Foresta.isFrontier, false);
  assert.equal(lv5Foresta.zonesBehind, 1);
  assert.equal(lv5Foresta.xpFactor, AUTO_FARM_EFFICIENCY_TABLE[1].xpFactor);
  assert.equal(lv5Foresta.ffFactor, AUTO_FARM_EFFICIENCY_TABLE[1].ffFactor);
  assert.equal(lv5Foresta.frontierZone.id, 'città');

  // Lv 8: frontiera = torre; foresta è 2 zone indietro
  const lv8Foresta = computeAutoFarmEfficiency(8, 'foresta');
  assert.equal(lv8Foresta.zonesBehind, 2);
  assert.equal(lv8Foresta.xpFactor, AUTO_FARM_EFFICIENCY_TABLE[2].xpFactor);
  assert.equal(lv8Foresta.ffFactor, AUTO_FARM_EFFICIENCY_TABLE[2].ffFactor);

  // Lv 16+: frontiera = trono; foresta è 4 zone indietro (clamped al minimo tabella)
  const lv16Trono = computeAutoFarmEfficiency(16, 'trono');
  assert.equal(lv16Trono.isFrontier, true);
  assert.equal(lv16Trono.nextLockedZone, null);

  const lv16Foresta = computeAutoFarmEfficiency(16, 'foresta');
  assert.equal(lv16Foresta.zonesBehind, 4);
  assert.equal(lv16Foresta.xpFactor, AUTO_FARM_EFFICIENCY_TABLE[3].xpFactor);
  assert.equal(lv16Foresta.ffFactor, AUTO_FARM_EFFICIENCY_TABLE[3].ffFactor);
});

test('newlyUnlockedZone: rileva lo sblocco anche su salti multi-livello', () => {
  assert.equal(newlyUnlockedZone(1, 4), null);
  assert.equal(newlyUnlockedZone(4, 5)?.id, 'città');
  assert.equal(newlyUnlockedZone(4, 8)?.id, 'torre');
  assert.equal(newlyUnlockedZone(16, 20), null);
});

test('resolveVictory e applyBattleOutcome: nessuna riduzione senza rewardScale o sulla frontiera; drop intatti quando scalato', () => {
  const base = resolveVictory(DEFAULT_SAVE, ENEMIES[0], ZONES[0], () => 0);
  const frontier = resolveVictory(DEFAULT_SAVE, ENEMIES[0], ZONES[0], () => 0, { xpFactor: 1, ffFactor: 1 });
  assert.equal(frontier.xpGain, base.xpGain);
  assert.equal(frontier.ffGain, base.ffGain);
  assert.equal(frontier.rewardScale, undefined);

  const scaled = resolveVictory(DEFAULT_SAVE, ENEMIES[0], ZONES[0], () => 0, { xpFactor: 0.5, ffFactor: 0.5 });
  assert.equal(scaled.xpGain, 10);
  assert.equal(scaled.ffGain, 2);
  assert.equal(scaled.potion, base.potion);
  assert.equal(scaled.drop?.nome, base.drop?.nome);
  assert.deepEqual(scaled.rewardScale, { xpFactor: 0.5, ffFactor: 0.5 });

  const store = createGameStore(new FakeStorage());
  const beforeFf = store.getState().currency;
  const gameAdapter = {
    snapshot: () => ({ save: store.getState().save }),
    updateSave: store.updateSave,
    earn: store.earn,
    updateItems: store.updateItems,
    recordBattleWin: store.recordBattleWin,
  };
  const settled = applyBattleOutcome(gameAdapter, ENEMIES[0], ZONES[0], true, () => 0, { xpFactor: 0.5, ffFactor: 0.5 });
  if ('victory' in settled && settled.victory) {
    assert.equal(store.getState().currency - beforeFf, (settled as { victory: true; result: { ffGain: number } }).result.ffGain);
  }
});

test('recordAutoFarmBattle: gestisce limite scontri, streak sconfitte, sblocco zona e salvataggio', () => {
  // Limite scontri raggiunto
  let s = createAutoFarmSession({ ...DEFAULT_AUTO_FARM_CONFIG, maxRuns: 10 }, 1000);
  s = { ...s, runsCompleted: 8 };
  s = recordAutoFarmBattle(s, {
    victory: true, isBoss: false, xpGain: 20, ffGain: 10, potion: true, dropName: 'Spada',
    levelBefore: 1, levelAfter: 1, saving: true,
  });
  assert.equal(s.active, true);
  s = recordAutoFarmBattle(s, {
    victory: true, isBoss: true, xpGain: 50, ffGain: 20, potion: false,
    levelBefore: 1, levelAfter: 2, saving: true,
  });
  assert.equal(s.active, false);
  assert.equal(s.stopReason, 'limit-reached');
  assert.equal(s.wins, 2);
  assert.equal(s.bossesDefeated, 1);
  assert.equal(s.totalXp, 70);
  assert.equal(s.totalFragments, 30);
  assert.equal(s.totalPotions, 1);
  assert.deepEqual(s.drops, ['Spada']);
  assert.equal(s.levelsGained, 1);

  // Streak di 3 sconfitte consecutive (resettato da una vittoria)
  let streak = createAutoFarmSession({ ...DEFAULT_AUTO_FARM_CONFIG, maxRuns: null }, 1000);
  streak = recordAutoFarmBattle(streak, {
    victory: false, isBoss: false, xpGain: 0, ffGain: 0, potion: false, levelBefore: 1, levelAfter: 1, saving: true,
  });
  streak = recordAutoFarmBattle(streak, {
    victory: false, isBoss: false, xpGain: 0, ffGain: 0, potion: false, levelBefore: 1, levelAfter: 1, saving: true,
  });
  assert.equal(streak.consecutiveDefeats, 2);
  assert.equal(streak.active, true);
  streak = recordAutoFarmBattle(streak, {
    victory: true, isBoss: false, xpGain: 20, ffGain: 8, potion: false, levelBefore: 1, levelAfter: 1, saving: true,
  });
  assert.equal(streak.consecutiveDefeats, 0);
  for (let i = 0; i < MAX_CONSECUTIVE_DEFEATS; i++) {
    streak = recordAutoFarmBattle(streak, {
      victory: false, isBoss: false, xpGain: 0, ffGain: 0, potion: false, levelBefore: 1, levelAfter: 1, saving: true,
    });
  }
  assert.equal(streak.active, false);
  assert.equal(streak.stopReason, 'defeat-streak');

  // Sblocco nuova zona: si ferma solo se stopOnZoneUnlock è true
  const stopUnlock = recordAutoFarmBattle(
    createAutoFarmSession({ ...DEFAULT_AUTO_FARM_CONFIG, maxRuns: null, stopOnZoneUnlock: true }, 1000),
    { victory: true, isBoss: false, xpGain: 100, ffGain: 20, potion: false, levelBefore: 4, levelAfter: 5, saving: true },
  );
  assert.equal(stopUnlock.active, false);
  assert.equal(stopUnlock.stopReason, 'zone-unlocked');
  assert.equal(stopUnlock.unlockedZoneId, 'città');

  const keepGoingUnlock = recordAutoFarmBattle(
    createAutoFarmSession({ ...DEFAULT_AUTO_FARM_CONFIG, maxRuns: null, stopOnZoneUnlock: false }, 1000),
    { victory: true, isBoss: false, xpGain: 100, ffGain: 20, potion: false, levelBefore: 4, levelAfter: 5, saving: true },
  );
  assert.equal(keepGoingUnlock.active, true);
  assert.equal(keepGoingUnlock.stopReason, null);

  // Errore salvataggio
  const saveWarn = recordAutoFarmBattle(
    createAutoFarmSession({ ...DEFAULT_AUTO_FARM_CONFIG, maxRuns: null }, 1000),
    { victory: true, isBoss: false, xpGain: 20, ffGain: 10, potion: false, levelBefore: 1, levelAfter: 1, saving: false },
  );
  assert.equal(saveWarn.active, false);
  assert.equal(saveWarn.stopReason, 'save-warning');
});

test('parseAutoFarmConfig, stopAutoFarmSession e messaggi usano terminologia salvataggio', () => {
  assert.deepEqual(parseAutoFarmConfig(null), DEFAULT_AUTO_FARM_CONFIG);
  assert.deepEqual(parseAutoFarmConfig('{bad json'), DEFAULT_AUTO_FARM_CONFIG);
  assert.deepEqual(
    parseAutoFarmConfig(JSON.stringify({ maxRuns: null, stopOnZoneUnlock: false, speed: 1, autoSkipTransform: false })),
    { maxRuns: null, stopOnZoneUnlock: false, speed: 1, autoSkipTransform: false },
  );
  assert.deepEqual(
    parseAutoFarmConfig(JSON.stringify({ maxRuns: 2, stopOnZoneUnlock: false, speed: 1, autoSkipTransform: false })),
    { maxRuns: 25, stopOnZoneUnlock: false, speed: 1, autoSkipTransform: false },
  );
  assert.equal(autoFarmNextDelayMs(2) < autoFarmNextDelayMs(1), true);

  const stopped = stopAutoFarmSession(createAutoFarmSession(DEFAULT_AUTO_FARM_CONFIG, 1000), 'manual');
  assert.equal(stopped.active, false);
  assert.equal(stopped.stopReason, 'manual');

  for (const reason of ['manual', 'limit-reached', 'defeat-streak', 'zone-unlocked', 'save-warning'] as const) {
    const msg = autoFarmStopMessage(reason, 'Città di Napoli');
    assert.doesNotMatch(msg.toLowerCase(), /\bpartita\b/);
  }
});
