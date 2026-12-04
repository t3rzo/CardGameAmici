import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, findCard } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { EQUIPMENT } from '../lib/data/equipment';
import { enemyIntentForTurn, enemyPassivesFor } from '../lib/data/enemy-passives';
import { ZONES } from '../lib/data/zones';
import { BattleTimeline } from '../lib/battle-timeline';
import { resolveActiveTerrain, suddenDeathForTurn, terrainForZone } from '../lib/game/arena-rules';
import { bannerTenPullRates, raritySummaryRates } from '../lib/game/banner-rates';
import { pickEnemy, playerBattleStats, resolveBattleCardName } from '../lib/game/battle';
import { MAX_ARCHIVE_ENTRIES, parseBattleArchive, recordBattleArchiveEntry } from '../lib/game/battle-archive';
import { awardCardMasteryXp, cardMasteryTitle, cardMasteryXpNeeded, MAX_CARD_MASTERY_LEVEL } from '../lib/game/card-mastery';
import { cardArchetypes, filterAndSortCollection } from '../lib/game/collection';
import {
  buildGhostEnemyPips,
  createGhostCharPassives,
  ghostEffectiveStats,
  resolveGhostIncomingResponse,
  resolveGhostPostAttack,
  resolveGhostTurnStart,
} from '../lib/game/ghost-passives';
import { dailyChallengeForDay, scoreDailyChallenge } from '../lib/game/daily-challenge';
import { isTradableEntry, validateAuctionListing } from '../lib/game/economy-rules';
import {
  computeTurnStartHeals,
  createCombatEngine,
  createSeededRng,
  resolveIncomingMitigation,
  resolveOffensiveMultipliers,
  resolvePostDamageEffects,
  resolvePreDamageStats,
  resolveTurnEnvironment,
  runFullCombat,
  stepCombatTurn,
} from '../lib/game/engine';
import { pullTen, TEN_PULL_GUARANTEED_WEIGHTS } from '../lib/game/gacha';
import { claimMilestone, milestoneViews } from '../lib/game/milestones';
import { frequencyForChainStep, staggerDelayMs } from '../lib/game/passive-queue';
import {
  DUPLICATE_DUST_BY_RARITY,
  EPIC_PITY_THRESHOLD,
  MYTHIC_PITY_THRESHOLD,
  applySummonCards,
  pullWithPity,
  upgradeCardPrestige,
} from '../lib/game/pity-and-duplicates';
import {
  GHOST_PVP_DECKS,
  cardToGhostEnemy,
  ghostDeckById,
  ghostEncounterForDeck,
  normalizePvpStats,
  verifyCombatReplay,
} from '../lib/game/pvp-rules';
import { DEFAULT_COST_CAP, validateSquad } from '../lib/game/squad';
import { createGameStore } from '../lib/game/store';
import { applyTonicToStats, createTonicState } from '../lib/game/tonics';
import { RARITIES, RARITY_WEIGHTS, rarityRank } from '../lib/rarity';
import { defaultSave, newGameSave, parseSave } from '../lib/save';
import { SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';

// 1. x10 Gacha Math Leak Fix & Transparency
test('x10 gacha: la 10a carta usa pesi proporzionali Raro+, non distribuzione uniforme', () => {
  const rng = createSeededRng('gacha-ten-pull-audit');
  let secretCount = 0;
  let rareCount = 0;
  const trials = 4000;
  for (let i = 0; i < trials; i++) {
    const tenth = pullTen(rng)[9];
    assert.ok(rarityRank(tenth.rarity) >= rarityRank('raro'));
    if (tenth.rarity === 'segreto') secretCount++;
    if (tenth.rarity === 'raro') rareCount++;
  }
  const secretPct = (secretCount / trials) * 100;
  const rarePct = (rareCount / trials) * 100;
  // Con pesi Raro+ (totale 26.5, segreto=0.5 -> ~1.89%, raro=14 -> ~52.83%), mai 16.67% uniforme!
  assert.ok(secretPct < 5, `segreto troppo alto (${secretPct.toFixed(2)}%): sospetto leak uniforme`);
  assert.ok(rarePct > 40, `raro troppo basso (${rarePct.toFixed(2)}%)`);

  const tenRates = bannerTenPullRates();
  assert.ok(Math.abs(tenRates.reduce((s, r) => s + r.percentage, 0) - 100) < 1e-9);
  for (const row of tenRates) {
    if (rarityRank(row.card.rarity) < rarityRank('raro')) {
      assert.equal(row.percentage, 0, `${row.card.name} non deve uscire nella 10a carta`);
    }
  }
  const summary = raritySummaryRates();
  assert.equal(summary.length, RARITIES.length);
  const tenWeightTotal = RARITIES.reduce((s, r) => s + TEN_PULL_GUARANTEED_WEIGHTS[r], 0);
  const expectedSecret = (RARITY_WEIGHTS.segreto / tenWeightTotal) * 100;
  assert.ok(Math.abs(summary.find((r) => r.name === 'segreto')!.tenPullPercentage - expectedSecret) < 1e-9);
});

// 2. New-player /battle dead-end fix
test('resolveBattleCardName: usa la prima carta posseduta se ?card= manca, ma rispetta URL espliciti', () => {
  assert.equal(resolveBattleCardName(undefined, { 'Marco Manna': { collectedAt: 1, level: 1, xp: 0 } }), 'Marco Manna');
  assert.equal(resolveBattleCardName('', { 'Ugo Verola': { collectedAt: 1, level: 1, xp: 0 } }), 'Ugo Verola');
  assert.equal(resolveBattleCardName(undefined, {}), 'Michele Castaldo');
  assert.equal(resolveBattleCardName('Ugo Verola', { 'Marco Manna': { collectedAt: 1, level: 1, xp: 0 } }), 'Ugo Verola');
});

// 3. BattleTimeline x2 speed + flushTag skip
test('BattleTimeline: velocita x2 dimezza i ritardi e flushTag salta trasformazioni senza doppi invii', () => {
  let now = 0;
  let nextId = 0;
  const jobs = new Map<number, { fn: () => void; at: number }>();
  const clock = new BattleTimeline({
    now: () => now,
    set: (fn, ms) => {
      jobs.set(++nextId, { fn, at: now + ms });
      return nextId;
    },
    clear: (id) => {
      jobs.delete(id as number);
    },
  });
  const advance = (ms: number) => {
    now += ms;
    for (const [k, j] of [...jobs]) {
      if (j.at <= now) {
        jobs.delete(k);
        j.fn();
      }
    }
  };

  let hits = 0;
  clock.setSpeed(2);
  clock.schedule(() => hits++, 1000);
  advance(499);
  assert.equal(hits, 0);
  advance(1);
  assert.equal(hits, 1);

  let transformed = 0;
  clock.schedule(() => transformed++, 5000, 'transform');
  assert.equal(clock.flushTag('transform'), 1);
  assert.equal(transformed, 1);
  advance(10000);
  assert.equal(transformed, 1, 'il callback saltato non deve mai rieseguirsi');
});

// 4. Pure symmetric seeded combat engine + Terrain + Domain override + Sudden Death + Squad relay
test('engine: determinismo assoluto a parita di seed, sinergie, elisir, passive nemiche e Stretta Finale', () => {
  const michele = findCard('Michele Castaldo')!;
  const boss = pickEnemy(ZONES[0], () => 0);
  const synergies = EQUIPMENT.filter((i) => ['Glitch Blade', 'Sudario del Vuoto', 'Amuleto della Stella Morente'].includes(i.nome))
    .flatMap((i) => (i.synergy ? [i.synergy] : []));

  const setup = {
    seed: 'deterministic-duel-42',
    zoneId: 'foresta',
    player: { name: michele.name, stats: playerBattleStats(michele), synergies, tonic: 'vitale' as const },
    enemy: { name: boss.nome, stats: { ...boss.stats, critChance: 0.1 } },
  };
  const runA = runFullCombat(setup);
  const runB = runFullCombat(setup);
  assert.equal(runA.state.over, true);
  assert.equal(runA.state.winner, runB.state.winner);
  assert.equal(runA.state.turn, runB.state.turn);
  assert.deepEqual(runA.events, runB.events);
  assert.ok(Object.keys(runA.state.impact.player).length > 0, 'impatto delle passive tracciato');

  // Stretta Finale evita stalli anche fra due tank da 10.000 HP
  const tankStats = { attack: 18, health: 4000, defense: 60, speed: 20, critChance: 0.05 };
  const stallTest = runFullCombat({
    seed: 'anti-stalemate',
    zoneId: 'trono',
    player: { name: 'Tank A', stats: tankStats },
    enemy: { name: 'Tank B', stats: tankStats, enemyPassives: [] },
  }, 200);
  assert.equal(stallTest.state.over, true, 'Stretta Finale deve impedire lo stallo');
  assert.ok(stallTest.events.some((e) => e.type === 'sudden-death'));
});

test('arena-rules: Terreno di zona, sovrascrittura del Dominio e curva Stretta Finale', () => {
  const base = terrainForZone('lungomare');
  assert.equal(base.id, 'marea-crescente');
  const normal = resolveActiveTerrain({ baseTerrain: base, domainOverride: null });
  assert.equal(normal.overriddenByDomain, false);
  assert.equal(normal.terrain?.id, 'marea-crescente');

  const overridden = resolveActiveTerrain({
    baseTerrain: base,
    domainOverride: { owner: 'player', label: 'Dominio di Ugo e Cesarini' },
  });
  assert.equal(overridden.overriddenByDomain, true);
  assert.equal(overridden.terrain, null);

  assert.equal(suddenDeathForTurn(19).active, false);
  const t20 = suddenDeathForTurn(20);
  assert.equal(t20.active, true);
  assert.ok(t20.damageMultiplier > 1 && t20.healMultiplier < 1);
});

test('squadra da 3: staffetta automatica al KO e validazione Budget 10', () => {
  const michele = findCard('Michele Castaldo')!;
  const marco = findCard('Marco Manna')!;
  const ugo = findCard('Ugo e Cesarini')!;
  const boss = ENEMIES.find((e) => e.nome === 'Stepan Il Parthenopeo')!;

  const okSquad = validateSquad([michele.name, marco.name], { costCap: DEFAULT_COST_CAP });
  assert.equal(okSquad.ok, true);
  const overCap = validateSquad([ugo.name, 'Michele e Stepan', 'Umberto Cesarini'], { costCap: DEFAULT_COST_CAP });
  assert.equal(overCap.ok, false);

  const relay = runFullCombat({
    seed: 'relay-test',
    zoneId: 'foresta',
    player: { name: marco.name, stats: { ...playerBattleStats(marco), health: 10 } },
    playerBench: [{ name: michele.name, stats: playerBattleStats(michele) }],
    enemy: { name: boss.nome, stats: { ...boss.stats, health: 80, critChance: 0.1 } },
  });
  assert.equal(relay.state.playerTagIns, 1, 'la riserva deve entrare automaticamente al KO');
  assert.ok(relay.events.some((e) => e.type === 'tag-in'));
});

test('passive nemiche e intenzioni cicliche telegrafate per tutti i nemici del catalogo', () => {
  for (const enemy of ENEMIES) {
    assert.ok(enemyPassivesFor(enemy.nome).length > 0, `passiva mancante per ${enemy.nome}`);
  }
  const marioT3 = enemyIntentForTurn('Mario Postongino', 3, 150, 150);
  assert.equal(marioT3.tone, 'warning');
  assert.match(marioT3.label, /Carica Contadina/);
});

test('elisir pre-scontro modifica correttamente le statistiche', () => {
  const base = playerBattleStats(findCard('Michele Castaldo')!);
  assert.ok(applyTonicToStats(base, 'vitale').health > base.health);
  assert.ok(applyTonicToStats(base, 'furia').attack > base.attack);
  assert.ok(applyTonicToStats(base, 'furia').critChance > base.critChance);
  assert.ok(applyTonicToStats(base, 'bastione').defense > base.defense);
});

// 5. Duplicates, Polvere di Risonanza, Cosmetic Prestige, Transparent Pity, Milestones, Save V1 compat
test('duplicati, Polvere di Risonanza, Prestigio cosmetico, Pity trasparente e Traguardi', () => {
  const NOW = 1_800_000_000_000;
  let save = newGameSave(NOW);
  const michele = findCard('Michele Castaldo')!;

  // Prima copia: nessuna polvere; seconda copia: +copies e +Polvere; collection resta canonica
  const first = applySummonCards(save, [michele], NOW);
  save = first.save;
  assert.equal(first.dustEarned, 0);
  assert.deepEqual(save.collection[michele.name], { collectedAt: NOW, level: 1, xp: 0 });
  assert.equal(save.cardMeta?.[michele.name].copies, 1);

  const dup = applySummonCards(save, [michele, michele], NOW + 1);
  save = dup.save;
  assert.equal(dup.duplicateCount, 2);
  assert.equal(dup.dustEarned, DUPLICATE_DUST_BY_RARITY[michele.rarity] * 2);
  assert.equal(save.cardMeta?.[michele.name].copies, 3);
  assert.deepEqual(save.collection[michele.name], { collectedAt: NOW, level: 1, xp: 0 });

  // Prestigio cosmetico richiede Polvere sufficiente
  save.resonanceDust = 30;
  const up = upgradeCardPrestige(save, michele.name);
  assert.equal(up.ok, true);
  assert.equal(up.prestige, 1);
  assert.equal(up.save.resonanceDust, 0);

  // Pity: al 20° tiro senza Epico+ garantisce Epico+; al 60° garantisce Mitico+
  const epicHit = pullWithPity(1, { epicOrHigher: EPIC_PITY_THRESHOLD - 1, mythicOrHigher: 0 }, () => 0);
  assert.ok(rarityRank(epicHit.cards[0].rarity) >= rarityRank('epico'));
  assert.equal(epicHit.pity.epicOrHigher, 0);

  const mythicHit = pullWithPity(1, { epicOrHigher: 0, mythicOrHigher: MYTHIC_PITY_THRESHOLD - 1 }, () => 0);
  assert.ok(rarityRank(mythicHit.cards[0].rarity) >= rarityRank('mitico'));
  assert.equal(mythicHit.pity.mythicOrHigher, 0);

  // Traguardi collezione
  let msSave = defaultSave(NOW);
  for (const c of CARDS.slice(0, 5)) {
    msSave.collection[c.name] = { collectedAt: NOW, level: 1, xp: 0 };
  }
  const views = milestoneViews(msSave);
  assert.equal(views[0].unlocked, true);
  assert.equal(views[0].claimed, false);
  const claimed = claimMilestone(msSave, 'col-5');
  assert.equal(claimed.ok, true);
  assert.equal(claimed.save.currency.fragments, 150);
  assert.equal(claimed.save.resonanceDust, 25);
  assert.equal(claimMilestone(claimed.save, 'col-5').ok, false, 'nessuna doppia riscossione');

  // Retrocompatibilità: vecchio salvataggio v1 senza campi nuovi si carica con 0 issues
  const legacyV1 = JSON.stringify(defaultSave(NOW));
  const parsed = parseSave(legacyV1, NOW);
  assert.equal(parsed.status, 'ok');
  if (parsed.status === 'ok') assert.deepEqual(parsed.issues, []);
});

// 6. Seeded Daily Tactical Challenge & Store integration
test('Sfida del Giorno: deterministica per data e premio unico giornaliero nello store', () => {
  const a = dailyChallengeForDay('2026-12-04');
  const b = dailyChallengeForDay('2026-12-04');
  const c = dailyChallengeForDay('2026-12-05');
  assert.deepEqual(a, b);
  assert.notEqual(a.seed, c.seed);
  assert.ok(scoreDailyChallenge(5, 0.9) > scoreDailyChallenge(18, 0.2));

  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock: () => 1_800_000_000_000 });
  const beforeFf = store.getState().currency;
  assert.equal(store.recordDailyChallenge('2026-12-04', 8, 950, 120, 30), true);
  assert.equal(store.getState().currency, beforeFf + 120);
  assert.equal(store.getState().resonanceDust, 30);
  // Secondo completamento stesso giorno: non duplica Fragment/Polvere
  assert.equal(store.recordDailyChallenge('2026-12-04', 6, 1020, 120, 30), true);
  assert.equal(store.getState().currency, beforeFf + 120);
  assert.equal(store.getState().resonanceDust, 30);
  assert.ok(storage.getItem(SAVE_KEY)?.includes('"turns":6'));
});

// 7. PvP Replay Verification & Economy/Auction rules
test('PvP 1v1 replay deterministico, normalizzazione statistiche e regole aste/scambi', () => {
  const michele = findCard('Michele Castaldo')!;
  const ugo = findCard('Ugo e Cesarini')!;
  const nMichele = normalizePvpStats(michele);
  const nUgo = normalizePvpStats(ugo);
  assert.ok(nMichele.attack > 0 && nUgo.attack > 0);

  const deckA = GHOST_PVP_DECKS[0].squad;
  const deckB = GHOST_PVP_DECKS[1].squad;
  const replay1 = verifyCombatReplay({ seed: 'pvp-ranked-1', zoneId: 'torre', costCap: DEFAULT_COST_CAP, playerSquad: deckA, opponentSquad: deckB });
  const replay2 = verifyCombatReplay({ seed: 'pvp-ranked-1', zoneId: 'torre', costCap: DEFAULT_COST_CAP, playerSquad: deckA, opponentSquad: deckB });
  assert.equal(replay1.valid, true);
  assert.equal(replay1.winner, replay2.winner);
  assert.equal(replay1.turns, replay2.turns);

  // Scambi & Aste: bound bloccata, copia singola bloccata, fascia prezzo e tassa 10%
  assert.equal(isTradableEntry({ copies: 2, bound: true }).tradable, false);
  assert.equal(isTradableEntry({ copies: 1 }).tradable, false);
  assert.equal(isTradableEntry({ copies: 2 }).tradable, true);

  const badPrice = validateAuctionListing({ copies: 2 }, 'raro', 10);
  assert.equal(badPrice.ok, false);
  const okListing = validateAuctionListing({ copies: 2 }, 'raro', 200);
  assert.equal(okListing.ok, true);
  assert.equal(okListing.taxOnSale, 20);
  assert.equal(okListing.sellerNet, 180);
});

// 8. Passive queue audio pitch & stagger + single-step engine coverage
test('passive-queue: pitch crescente e ritardo dimezzato a x2; stepCombatTurn avanza turno', () => {
  assert.ok(frequencyForChainStep(2) > frequencyForChainStep(1));
  assert.ok(frequencyForChainStep(1) > frequencyForChainStep(0));
  assert.equal(staggerDelayMs(2, 1), 440);
  assert.equal(staggerDelayMs(2, 2), 220);

  const michele = findCard('Michele Castaldo')!;
  const { state } = createCombatEngine({
    seed: 123,
    zoneId: 'città',
    player: { name: michele.name, stats: playerBattleStats(michele) },
    enemy: { name: 'Mario Postongino', stats: { ...ENEMIES[0].stats, critChance: 0.1 } },
  });
  const step = stepCombatTurn(state);
  assert.ok(step.events.some((e) => e.type === 'attack'));
});

// 9. Shared engine/UI helper alignment (no drift between Battle.tsx and engine.ts)
test('helper condivisi engine/UI: terreno, Stretta Finale con pressione anti-stallo, sinergie, elisir e passive nemiche', () => {
  const envTrono = resolveTurnEnvironment(terrainForZone('trono'), null, 25);
  assert.equal(envTrono.activeTerrain.terrain?.id, 'pressione-ammiraglio');
  assert.equal(envTrono.sudden.active, true);
  assert.ok(envTrono.healMult < 0.9);

  // Sudden Death pressure floor: anche con danno base 1, la pressione impone floor 2% * stacks * targetMaxHp
  const off = resolveOffensiveMultipliers({
    dmg: 1,
    isCrit: false,
    synergies: [],
    enemyPassives: [],
    attackerHp: 100,
    attackerMaxHp: 100,
    targetHp: 500,
    targetMaxHp: 500,
    attacksMade: 1,
    passiveScale: 1,
    terrainId: 'arena-neutra',
    turn: 26,
    sudden: suddenDeathForTurn(26),
  });
  assert.ok(off.dmg >= Math.floor(500 * 0.02 * suddenDeathForTurn(26).stacks));

  // Turn start heals: Radici Vitali solo ai multipli di 3; Aura Divina solo al ciclo
  const healsT2 = computeTurnStartHeals({
    terrainId: 'radici-vitali',
    turn: 2,
    actorTurnIndex: 2,
    maxHp: 200,
    synergies: [],
    enemyPassives: enemyPassivesFor('Umberto il Dio'),
    passiveScale: 1,
  });
  assert.equal(healsT2.length, 0);
  const healsT3 = computeTurnStartHeals({
    terrainId: 'radici-vitali',
    turn: 3,
    actorTurnIndex: 3,
    maxHp: 200,
    synergies: [],
    enemyPassives: enemyPassivesFor('Umberto il Dio'),
    passiveScale: 1,
  });
  assert.equal(healsT3.length, 2);

  // Pre-damage crit-odd & Ritmo Urbano speed bonus
  const preOdd = resolvePreDamageStats({
    baseDef: 20,
    baseCrit: 0.1,
    attackerSpeed: 30,
    defenderSpeed: 20,
    attackerAttacksBeforeHit: 0,
    turn: 1,
    terrainId: 'ritmo-urbano',
    passiveScale: 1,
    synergies: [],
    enemyPassives: enemyPassivesFor('Matteo Iazzetta'),
  });
  assert.ok(Math.abs(preOdd.critChance - 0.4) < 1e-9);

  // Incoming mitigation: Elisir Bastione + Polar Shell
  const bastion = createTonicState('bastione');
  const mit = resolveIncomingMitigation({
    dmg: 100,
    synergies: [],
    enemyPassives: enemyPassivesFor('Bruno il Pinguino'),
    tonic: bastion,
    defenderHp: 100,
    defenderMaxHp: 100,
    hitsTaken: 0,
    passiveScale: 1,
  });
  assert.equal(mit.bastionUsed, true);
  assert.ok(mit.dmg < 85);

  // Post-damage: Elisir Vitale sotto 50% HP + reflect-even ai turni pari
  const vitale = createTonicState('vitale');
  const post = resolvePostDamageEffects({
    dmg: 50,
    actualDamageTaken: 50,
    attackerSynergies: [],
    attackerEnemyPassives: [],
    defenderSynergies: [],
    defenderEnemyPassives: enemyPassivesFor('Cesarini Shadow'),
    defenderTonic: vitale,
    attackerHp: 100,
    attackerMaxHp: 100,
    defenderHp: 40,
    defenderMaxHp: 100,
    attackerAttacksMade: 2,
    turn: 2,
    passiveScale: 1,
    healMult: 1,
  });
  assert.equal(post.defenderReflects.length, 1);
  assert.equal(post.defenderReflects[0].amount, 6);
  assert.equal(post.defenderEmergencyHeal, 10);
});

// 10. Arena Fantasma (1v1) encounter & store reward integration
test('Arena Fantasma: genera formazione normalizzata 3 carte con fallback e accredita premi nello store', () => {
  const fallback = ghostDeckById('id-inesistente');
  assert.equal(fallback.id, GHOST_PVP_DECKS[0].id);

  const enc = ghostEncounterForDeck('ghost-napoli');
  assert.equal(enc.deck.id, 'ghost-napoli');
  assert.equal(enc.lead.nome, 'Michele e Bruno');
  assert.equal(enc.reserves.length, 2);
  assert.ok(enc.lead.portraitUrl.length > 0);
  assert.equal(cardToGhostEnemy('Carta Inesistente', 1000), null);

  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock: () => 1_800_000_000_000 });
  const beforeFf = store.getState().currency;
  const beforeDust = store.getState().resonanceDust;
  assert.equal(store.recordGhostWin(enc.deck.title, enc.deck.rewardFragments, enc.deck.rewardDust), true);
  assert.equal(store.getState().currency, beforeFf + enc.deck.rewardFragments);
  assert.equal(store.getState().resonanceDust, beforeDust + enc.deck.rewardDust);
});

// 11. Save repair hardening for cardMeta & dailyChallenge
test('parseSave: ripara cardMeta e dailyChallenge limitando prestigio 0..5 e copie >= 1', () => {
  const raw = JSON.stringify({
    ...defaultSave(1_800_000_000_000),
    cardMeta: {
      'Michele Castaldo': { copies: -3, prestige: 99, instanceId: 'inst-1', bound: false },
      'Voce Invalida': 'corrotta',
    },
    dailyChallenge: {
      '2026-12-04': { completed: true, turns: -4, score: 850 },
      'chiave-non-iso': { completed: true, turns: 5, score: 500 },
    },
  });
  const parsed = parseSave(raw, 1_800_000_000_000);
  assert.equal(parsed.status, 'ok');
  assert.ok(parsed.issues.length >= 4);
  assert.equal(parsed.save.cardMeta?.['Michele Castaldo']?.copies, 1);
  assert.equal(parsed.save.cardMeta?.['Michele Castaldo']?.prestige, 5);
  assert.equal(parsed.save.cardMeta?.['Michele Castaldo']?.instanceId, 'inst-1');
  assert.equal(parsed.save.cardMeta?.['Voce Invalida'], undefined);
  assert.deepEqual(parsed.save.dailyChallenge?.['2026-12-04'], { completed: true, turns: 0, score: 850 });
  assert.equal(parsed.save.dailyChallenge?.['chiave-non-iso'], undefined);

  const malformedRoot = parseSave(
    JSON.stringify({ ...defaultSave(1_800_000_000_000), cardMeta: 'non-oggetto' }),
    1_800_000_000_000,
  );
  assert.equal(malformedRoot.status, 'ok');
  assert.ok(malformedRoot.issues.length >= 1);
  assert.deepEqual(malformedRoot.save.cardMeta, {});
});

// 12. Collection filtering, archetype tagging & sorting
test('Collezione: filtri per rarità/archetipo passivo e ordinamento per prestigio/copie', () => {
  const michele = findCard('Michele Castaldo')!;
  const bruno = findCard('Bruno Silvati')!;
  const ugo = findCard('Ugo e Cesarini')!;
  assert.ok(cardArchetypes(michele.name).includes('signature'));
  assert.ok(cardArchetypes(bruno.name).includes('counter'));
  assert.ok(cardArchetypes(ugo.name).includes('growth'));

  const owned = [michele, bruno, ugo].map((card) => ({ card, entry: { collectedAt: 1, level: 1, xp: 0 } }));
  const onlyCounter = filterAndSortCollection(owned, { archetype: 'counter' });
  assert.deepEqual(onlyCounter.map((o) => o.card.name), [bruno.name]);

  const onlyMitico = filterAndSortCollection(owned, { rarity: 'mitico', sort: 'prestige', cardMeta: {
    [bruno.name]: { copies: 2, prestige: 1 },
    [ugo.name]: { copies: 4, prestige: 3 },
  } });
  assert.deepEqual(onlyMitico.map((o) => o.card.name), [ugo.name, bruno.name]);
});

// 13. Session Battle Archive (max 5 entries + corrupt JSON safety)
test('Archivio Scontri: mantiene gli ultimi 5 incontri e scarta voci corrotte', () => {
  let list = parseBattleArchive('non-json');
  assert.deepEqual(list, []);
  for (let i = 1; i <= 7; i++) {
    list = recordBattleArchiveEntry(list, {
      id: `match-${i}`,
      timestamp: 1000 + i,
      mode: 'zone',
      zoneName: 'Foresta di Marzabot',
      playerCard: 'Michele Castaldo',
      enemyName: 'Mario Postongino',
      victory: i % 2 === 1,
      turns: i + 2,
      topImpact: [{ source: 'Il Terzo', bonusDamage: 20 * i, healing: 0, mitigated: 0, triggers: 2 }],
    });
  }
  assert.equal(list.length, MAX_ARCHIVE_ENTRIES);
  assert.equal(list[0].id, 'match-7');
  assert.equal(list[4].id, 'match-3');
  const roundTrip = parseBattleArchive(JSON.stringify(list));
  assert.equal(roundTrip.length, MAX_ARCHIVE_ENTRIES);
  assert.equal(roundTrip[0].topImpact[0].source, 'Il Terzo');
});

// 14. 4th Ghost PvP deck with Ugo e Cesarini obeys Budget 10 & deterministic replay
test('Arena Fantasma: tutte le 4 squadre fantasma (inclusa Ugo e Cesarini) rispettano Budget 10 e replay deterministico', () => {
  assert.ok(GHOST_PVP_DECKS.length >= 4);
  const ugoDeck = GHOST_PVP_DECKS.find((d) => d.id === 'ghost-ugo');
  assert.ok(ugoDeck);
  assert.equal(ugoDeck.squad[0], 'Ugo e Cesarini');
  for (const deck of GHOST_PVP_DECKS) {
    const check = validateSquad(deck.squad, { costCap: DEFAULT_COST_CAP });
    assert.equal(check.ok, true, `Deck ${deck.id} deve rispettare Budget 10: ${check.errors.join(', ')}`);
  }
  const replay = verifyCombatReplay({
    seed: 'ghost-ugo-check',
    zoneId: 'prova',
    costCap: DEFAULT_COST_CAP,
    playerSquad: GHOST_PVP_DECKS[0].squad,
    opponentSquad: ugoDeck.squad,
  });
  assert.equal(replay.valid, true);
});

// 15. Card Mastery XP progression (store + save compatibility + cap)
test('Maestria Carta: assegna XP dopo vittoria, sale di livello con titoli e rispetta il cap', () => {
  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock: () => 1_800_000_000_000 });
  const michele = findCard('Michele Castaldo')!;
  store.addCards([michele]);
  assert.equal(store.getState().collection[michele.name].level, 1);

  // 50 XP porta Lv 1 -> Lv 2; altri 100 XP -> Lv 3 (Rodato)
  const u1 = store.awardCardXp([michele.name, 'Carta Non Posseduta'], 160);
  assert.equal(u1.length, 1);
  assert.equal(u1[0].levelBefore, 1);
  assert.equal(u1[0].levelAfter, 3);
  assert.equal(u1[0].xpAfter, 10);
  assert.equal(u1[0].leveledUp, true);
  assert.equal(cardMasteryTitle(u1[0].levelAfter), 'Rodato');
  assert.equal(store.getState().collection[michele.name].level, 3);

  // Cap al livello massimo (20 = Leggenda) senza XP residuo
  let save = defaultSave(1_800_000_000_000);
  save.collection[michele.name] = { collectedAt: 1_800_000_000_000, level: MAX_CARD_MASTERY_LEVEL - 1, xp: 0 };
  const capped = awardCardMasteryXp(save, [michele.name], cardMasteryXpNeeded(MAX_CARD_MASTERY_LEVEL - 1) + 999);
  assert.equal(capped.save.collection[michele.name].level, MAX_CARD_MASTERY_LEVEL);
  assert.equal(capped.save.collection[michele.name].xp, 0);
  assert.equal(cardMasteryTitle(MAX_CARD_MASTERY_LEVEL), 'Leggenda');
});

// 16. Pure ghost-passives module: Ghost Ugo Domain/Jackpot/REGEN & Ghost Michele Fondatore/Risveglio
test('ghost-passives: Ghost Ugo apre Dominio/Jackpot REGEN e Ghost Michele attiva Fondatore + Risveglio', () => {
  const ugoBase = { attack: 60, health: 300, defense: 40, speed: 50 };
  let ecUgo = createGhostCharPassives('Ugo e Cesarini', true);
  assert.ok(ecUgo.ugo);

  // Forza 2 dadi positivi (rng=0.9 -> faccia 6) + apertura dominio (rng=0.1 < 0.5)
  const rngSeq = [0.9, 0.9, 0.1];
  let idx = 0;
  const seqRng = () => rngSeq[Math.min(idx++, rngSeq.length - 1)];

  const t1 = resolveGhostTurnStart({
    ec: ecUgo, enemyName: 'Ugo e Cesarini', enemyBaseStats: ugoBase,
    enemyHp: 220, enemyMaxHp: 300, playerHp: 250, playerDefense: 30, healMult: 1, rng: seqRng,
  });
  ecUgo = t1.ec;
  const t2 = resolveGhostTurnStart({
    ec: ecUgo, enemyName: 'Ugo e Cesarini', enemyBaseStats: ugoBase,
    enemyHp: 220, enemyMaxHp: 300, playerHp: 250, playerDefense: 30, healMult: 1, rng: seqRng,
  });
  ecUgo = t2.ec;
  assert.ok(t2.enemyHp > 220, 'Dominio aperto cura il Ghost Ugo');
  assert.ok(buildGhostEnemyPips(ecUgo).some((p) => p.label === 'Dominio'));

  const post = resolveGhostPostAttack({
    ec: ecUgo, enemyName: 'Ugo e Cesarini', isCrit: true, enemyHp: t2.enemyHp, enemyMaxHp: 300, playerHp: 200,
  });
  ecUgo = post.ec;
  assert.ok((ecUgo.ugo?.attackBonus ?? 0) > 0);
  assert.ok(ghostEffectiveStats(ugoBase, ecUgo).attack > ugoBase.attack);

  // Jackpot REGEN su risposta in ingresso
  ecUgo = { ...ecUgo, ugo: { ...ecUgo.ugo!, jackpotUntil: ecUgo.ugo!.turn + 1 } };
  const resp = resolveGhostIncomingResponse({
    ec: ecUgo, enemyName: 'Ugo e Cesarini', dmg: 100, enemyHpBefore: 250, enemyHpAfterRaw: 150, enemyMaxHp: 300, playerHp: 200,
  });
  assert.ok(resp.enemyHp > 150, 'REGEN Jackpot recupera parte del danno subito dal Ghost Ugo');

  // Ghost Michele: Fondatore salva a 1 HP e Risveglio cura e potenzia
  const ecM = createGhostCharPassives('Michele Castaldo', true);
  const mResp = resolveGhostIncomingResponse({
    ec: ecM, enemyName: 'Michele Castaldo', dmg: 999, enemyHpBefore: 200, enemyHpAfterRaw: 0, enemyMaxHp: 200, playerHp: 200,
  });
  assert.equal(mResp.ec.passives?.founderUsed, true);
  assert.equal(mResp.ec.passives?.form, 'ssj3');
  assert.ok(mResp.enemyHp > 1);
  assert.ok(buildGhostEnemyPips(mResp.ec).some((p) => p.label === 'Risveglio attivo'));
});
