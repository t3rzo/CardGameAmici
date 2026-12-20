import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, findCard } from '../lib/data/cards';
import { CHARACTER_SKILL_KITS, characterSkillKit } from '../lib/data/character-skills';
import {
  absorbWithShield,
  addEnergy,
  canUseSignatureSkill,
  canUseUltimate,
  compactStatusIcons,
  createActiveSkillRuntime,
  ENERGY_ON_ATTACK,
  ENERGY_ON_GUARD,
  MAX_ENERGY,
  resolveActiveMoveExecution,
  resolveTurnStartStatus,
} from '../lib/game/active-combat';
import { playerBattleStats } from '../lib/game/battle';
import {
  cardLevelMultipliers,
  cardLevelUpCost,
  MAX_CARD_MASTERY_LEVEL,
  powerUpCardLevel,
} from '../lib/game/card-mastery';
import { createCombatEngine, stepCombatGuard, stepCombatSkill, stepCombatTurn } from '../lib/game/engine';
import { buildPvpFighterSpecs } from '../lib/game/pvp-rules';
import { createGameStore } from '../lib/game/store';
import { defaultSave } from '../lib/save';
import { createRoomService } from '../lib/multiplayer/service';
import { createMemoryRoomStore } from '../lib/multiplayer/store';

function makeMemoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
  };
}

test('Lv. 1-50 scaling: ATT +4%/lvl, HP/DIF +3%/lvl, potere reale su PvE e PvP + potenziamento Fragment/Polvere', () => {
  assert.equal(MAX_CARD_MASTERY_LEVEL, 50);
  const marco = findCard('Marco Manna')!;
  const lv1 = playerBattleStats(marco, undefined, 1);
  const lv25 = playerBattleStats(marco, undefined, 25);
  const lv50 = playerBattleStats(marco, undefined, 50);

  assert.equal(cardLevelMultipliers(1).attack, 1);
  assert.ok(Math.abs(cardLevelMultipliers(25).attack - 1.96) < 1e-6);
  assert.ok(Math.abs(cardLevelMultipliers(50).attack - 2.96) < 1e-6);
  assert.ok(lv25.attack > lv1.attack * 1.9);
  assert.ok(lv50.attack > lv1.attack * 2.9);
  assert.ok(lv50.health > lv1.health * 2.4);
  assert.ok(lv50.defense > lv1.defense * 2.4);

  // PvP specs rispettano i livelli reali delle carte
  const pvpLv1 = buildPvpFighterSpecs(['Marco Manna'], false, { 'Marco Manna': 1 })[0];
  const pvpLv30 = buildPvpFighterSpecs(['Marco Manna'], false, { 'Marco Manna': 30 })[0];
  assert.equal(pvpLv1.level, 1);
  assert.equal(pvpLv30.level, 30);
  assert.ok(pvpLv30.stats.attack > pvpLv1.stats.attack * 2);

  // Power-up con Fragment e Polvere di Risonanza
  const save = defaultSave(1_800_000_000_000);
  save.currency.fragments = 200;
  save.resonanceDust = 50;
  save.collection[marco.name] = { collectedAt: 1_800_000_000_000, level: 1, xp: 10 };

  const cost1 = cardLevelUpCost(1)!;
  const r1 = powerUpCardLevel(save, marco.name, 'fragments');
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.levelAfter, 2);
    assert.equal(r1.save.currency.fragments, 200 - cost1.fragments);
    const cost2 = cardLevelUpCost(2)!;
    const r2 = powerUpCardLevel(r1.save, marco.name, 'dust');
    assert.equal(r2.ok, true);
    if (r2.ok) {
      assert.equal(r2.levelAfter, 3);
      assert.equal(r2.save.resonanceDust, 50 - cost2.dust);
    }
  }

  // Store integration
  const store = createGameStore(makeMemoryStorage());
  store.addCards([marco]);
  store.earn(300);
  const up = store.levelUpCard(marco.name, 'fragments');
  assert.equal(up.ok, true);
  assert.equal(store.getState().collection[marco.name].level, 2);
});

test('Tutte le 25 carte del catalogo hanno Skill Firma e Ultima uniche e complete', () => {
  assert.equal(CARDS.length, 25);
  const seenIds = new Set<string>();
  for (const card of CARDS) {
    assert.ok(Object.hasOwn(CHARACTER_SKILL_KITS, card.name), `Kit mancante per ${card.name}`);
    const kit = characterSkillKit(card.name);
    assert.ok(kit.signature.name.length > 0);
    assert.ok(kit.signature.shortLabel.length > 0);
    assert.ok(kit.signature.description.length > 10);
    assert.ok(kit.signature.cooldown >= 2 && kit.signature.cooldown <= 5);
    assert.equal(kit.signature.energyCost, 0);
    assert.ok(kit.ultimate.name.length > 0);
    assert.ok(kit.ultimate.shortLabel.length > 0);
    assert.ok(kit.ultimate.description.length > 10);
    assert.equal(kit.ultimate.energyCost, MAX_ENERGY);
    assert.equal(seenIds.has(kit.signature.id), false, `ID duplicato ${kit.signature.id}`);
    assert.equal(seenIds.has(kit.ultimate.id), false, `ID duplicato ${kit.ultimate.id}`);
    seenIds.add(kit.signature.id);
    seenIds.add(kit.ultimate.id);
  }
});

test('Motore attivo 4 mosse: Energia, Skill Firma, Ultima, Scudo, Status DoT e Stordimento', () => {
  const marco = findCard('Marco Manna')!;
  const michele = findCard('Michele Castaldo')!;
  const { state: s0 } = createCombatEngine({
    seed: 'active-4move-test',
    zoneId: 'foresta',
    player: { name: marco.name, level: 10, stats: playerBattleStats(marco, undefined, 10) },
    enemy: { name: michele.name, level: 10, stats: playerBattleStats(michele, undefined, 10) },
    firstSide: 'player',
  });

  // 1. Attacco genera +25 Energia
  const afterAtk = stepCombatTurn(s0);
  assert.equal(afterAtk.state.player.active.energy, ENERGY_ON_ATTACK);
  assert.ok(afterAtk.state.enemy.active.energy >= 15);

  // 2. Guardia genera +20 Energia
  const afterEnemyGuard = stepCombatGuard(afterAtk.state);
  assert.equal(afterEnemyGuard.guarded, true);
  assert.equal(afterEnemyGuard.state.enemy.active.energy, afterAtk.state.enemy.active.energy + ENERGY_ON_GUARD);

  // 3. Skill Firma di Marco (Mestolata Bollente: Burn + Heal + CD)
  const afterSig = stepCombatSkill(afterEnemyGuard.state, 'signature');
  assert.equal(afterSig.executed, true);
  assert.ok(afterSig.state.player.active.skillCooldown >= 2);
  assert.ok(afterSig.state.enemy.active.status.burn !== null);
  assert.ok(afterSig.events.some((e) => e.type === 'skill' && e.vfx === 'fire'));

  // Non rieseguibile mentre in ricarica
  const retryState = structuredClone(afterSig.state);
  retryState.activeSide = 'player';
  const blockedSig = stepCombatSkill(retryState, 'signature');
  assert.equal(blockedSig.executed, false);

  // 4. Ultima bloccata sotto 100 Energia, eseguita a 100 Energia con Stun + Armor Break
  const blockedUlt = stepCombatSkill(retryState, 'ultimate');
  assert.equal(blockedUlt.executed, false);

  retryState.player.active.energy = MAX_ENERGY;
  const afterUlt = stepCombatSkill(retryState, 'ultimate');
  assert.equal(afterUlt.executed, true);
  assert.equal(afterUlt.state.player.active.energy, 0);
  assert.ok(afterUlt.events.some((e) => e.type === 'ultimate'));
  assert.equal(afterUlt.state.enemy.active.status.stunned, true);

  // 5. Nemico stordito salta il turno senza infliggere danni
  const hpBeforeStunTurn = afterUlt.state.player.hp;
  const afterStunTurn = stepCombatTurn(afterUlt.state);
  assert.equal(afterStunTurn.state.player.hp, hpBeforeStunTurn);
  assert.equal(afterStunTurn.state.enemy.active.status.stunned, false);
  assert.ok(afterStunTurn.events.some((e) => e.label.includes('stordito')));

  // 6. Scudo assorbe prima degli HP + icone status compatte
  const rt = createActiveSkillRuntime();
  rt.status.shield = 50;
  const absorbed = absorbWithShield(rt.status, 35);
  assert.equal(absorbed.absorbed, 35);
  assert.equal(absorbed.remainingDmg, 0);
  assert.equal(rt.status.shield, 15);
  const icons = compactStatusIcons(rt.status);
  assert.equal(icons[0].id, 'shield');
  assert.equal(canUseSignatureSkill(rt), true);
  assert.equal(canUseUltimate(rt), false);
  addEnergy(rt, 100);
  assert.equal(canUseUltimate(rt), true);

  // Status tick Bleed/Burn
  rt.status.bleed = { dmg: 12, turns: 2 };
  const tick = resolveTurnStartStatus(rt.status, 100);
  assert.equal(tick.bleedDamage, 12);
  assert.equal(tick.hpAfter, 88);

  // Multi-hit execution check
  const micheleKit = characterSkillKit('Michele Castaldo');
  const execRes = resolveActiveMoveExecution({
    move: micheleKit.ultimate,
    casterStats: playerBattleStats(michele, undefined, 10),
    targetStats: playerBattleStats(marco, undefined, 10),
    casterMaxHp: 400,
    targetMaxHp: 400,
    casterStatus: createActiveSkillRuntime().status,
    targetStatus: createActiveSkillRuntime().status,
    critChance: 0.1,
    rng: () => 0.5,
  });
  assert.equal(execRes.hitDamages.length, 3);
  assert.equal(execRes.isCrit, true);
});

test('Multiplayer PvP server supporta livelli reali squadra e azioni signature_skill / ultimate', async () => {
  const service = createRoomService(createMemoryRoomStore(), { clock: () => 1_800_000_000_000 });
  const created = await service.createRoom({ playerName: 'P1', normalizeStats: false });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const { code } = created.data.room;
  const p1Token = created.data.playerToken;

  const joined = await service.joinRoom(code, { playerName: 'P2' });
  assert.equal(joined.ok, true);
  if (!joined.ok) return;
  const p2Token = joined.data.playerToken;

  await service.applyAction(code, p1Token, {
    type: 'set_ready',
    ready: true,
    squad: ['Marco Manna'],
    squadLevels: { 'Marco Manna': 25 },
  });
  const started = await service.applyAction(code, p2Token, {
    type: 'set_ready',
    ready: true,
    squad: ['Michele Castaldo'],
    squadLevels: { 'Michele Castaldo': 5 },
  });
  assert.equal(started.ok, true);
  if (!started.ok) return;

  const match = started.data.room.match!;
  assert.equal(match.fighters.p1.level, 25);
  assert.equal(match.fighters.p2.level, 5);
  assert.ok(match.fighters.p1.attack > match.fighters.p2.attack);

  const activeToken = match.activeSeat === 'p1' ? p1Token : p2Token;
  const sigRes = await service.applyAction(code, activeToken, {
    type: 'signature_skill',
    expectedTurn: match.turn,
    actionId: 'mp-sig-1',
  });
  assert.equal(sigRes.ok, true);
  if (sigRes.ok) {
    assert.ok(sigRes.data.room.match!.events.some((e) => e.type === 'skill'));
  }
});
