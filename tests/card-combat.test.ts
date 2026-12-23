import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, findCard } from '../lib/data/cards';
import { getCharacterSkillKit } from '../lib/data/character-skills';
import { playerBattleStats } from '../lib/game/battle';
import { createCombatEngine } from '../lib/game/engine';
import {
  ASSIST_GAUGE_MAX,
  CATENA_X2_POWER_MULT,
  CATENA_X3_POWER_MULT,
  HAND_CAP,
  MAX_TRIGGER_DEPTH,
  MAX_ULT_ORBS,
  POSTURE_BREAK_DAMAGE_MULT,
  applyCardCombatToEngine,
  buildPublicCardHandView,
  canCardsMerge,
  canMergeCards,
  canSlideCard,
  canTriggerTagAssist,
  chooseAutoTurnActions,
  clearActionQueue,
  createCardCombatFromEngine,
  createCardCombatState,
  createCardRng,
  endActiveTurn,
  executeActionQueue,
  executeCardActionNow,
  executeQueuedActionStep,
  fisherYatesShuffle,
  getActionBudget,
  hashCardCombatState,
  mergeCardsNow,
  previewComboQueue,
  queueCardAction,
  resolveTriggerQueueWithCap,
  runAutoTurn,
  switchActiveFighter,
  syncCardCombatFromExternal,
  triggerTagAssist,
  unqueueActionAt,
  unqueueLastAction,
  validateCardCombatInvariants,
  type CardCombatState,
  type CardFighterInit,
  type QueuedCardAction,
  type TriggerEffectNode,
} from '../lib/game/card-combat';

function fighter(name: string, level = 10, statOverrides: Partial<CardFighterInit['stats']> = {}): CardFighterInit {
  const card = findCard(name);
  const base = playerBattleStats(card, undefined, level);
  return {
    name,
    level,
    stats: {
      ...base,
      critChance: 0,
      ...statOverrides,
    },
  };
}

function makeStandardDuel(seed: number | string = 'm2-seed-1', firstSide: 'player' | 'enemy' = 'player') {
  return createCardCombatState({
    seed,
    mode: 'pvp',
    firstSide,
    playerSquad: [
      fighter('Michele Castaldo', 12, { health: 900, attack: 95, defense: 35 }),
      fighter('Marco Manna', 12, { health: 850, attack: 100, defense: 30 }),
      fighter('Antonio Marino', 12, { health: 880, attack: 92, defense: 32 }),
    ],
    enemySquad: [
      fighter('Bruno Silvati', 12, { health: 1000, attack: 80, defense: 40 }),
      fighter('Stepan Maksyimiv', 12, { health: 860, attack: 90, defense: 30 }),
    ],
  });
}

test('Fisher-Yates shuffle uniformity: 24,000 shuffles of 4-card deck pass chi-square < 41.6', () => {
  const rng = createCardRng('uniformity-chi-square-2026');
  const base = ['A', 'B', 'C', 'D'];
  const counts = new Map<string, number>();

  for (let i = 0; i < 24_000; i++) {
    const key = fisherYatesShuffle(base, rng).join('');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  assert.equal(counts.size, 24, 'tutte e 24 le permutazioni devono apparire');
  let chiSquare = 0;
  for (const observed of counts.values()) {
    chiSquare += ((observed - 1000) ** 2) / 1000;
  }
  assert.ok(
    chiSquare < 41.6,
    `Fisher-Yates chi-square troppo alto: ${chiSquare.toFixed(2)} (atteso < 41.6)`,
  );
});

test('Seeded deterministic replay: stesso seed e stesse azioni producono lo stesso hash di stato', () => {
  const runSequence = (seed: string) => {
    let { state } = makeStandardDuel(seed, 'player');
    for (let t = 0; t < 6 && !state.over; t++) {
      const res = runAutoTurn(state);
      state = res.state;
    }
    return {
      hash: hashCardCombatState(state),
      turn: state.turn,
      pHp: state.player.active.hp,
      eHp: state.enemy.active.hp,
    };
  };

  const runA = runSequence('deterministic-pvp-replay-42');
  const runB = runSequence('deterministic-pvp-replay-42');
  const runOther = runSequence('deterministic-pvp-replay-99');

  assert.deepEqual(runA, runB, 'stesso seed deve produrre stato ed hash identici');
  assert.notEqual(runA.hash, runOther.hash, 'seed diversi devono produrre scontri distinti');
});

test('Trigger loop depth cap: A <-> B si ferma a MAX_TRIGGER_DEPTH con riga di log', () => {
  const makeNode = (name: 'A' | 'B'): TriggerEffectNode => ({
    id: name,
    label: `Trigger ${name}`,
    run: (push) => {
      push(makeNode(name === 'A' ? 'B' : 'A'));
    },
  });

  const res = resolveTriggerQueueWithCap([makeNode('A')]);
  assert.equal(res.capped, true);
  assert.equal(res.executed, MAX_TRIGGER_DEPTH);
  assert.ok(
    res.logs[res.logs.length - 1].includes(`${MAX_TRIGGER_DEPTH}`),
    'deve emettere una riga di log chiara al raggiungimento del cap',
  );
});

test('Budget azioni: sempre 3 slot azione completi ogni turno (squadra o solo)', () => {
  assert.equal(getActionBudget(3), 3);
  assert.equal(getActionBudget(2), 3);
  assert.equal(getActionBudget(1), 3);

  const squadBattle = makeStandardDuel('budget-squad', 'player').state;
  assert.equal(squadBattle.actionBudget, 3);
  assert.equal(squadBattle.actionsRemaining, 3);

  const soloBattle = createCardCombatState({
    seed: 'budget-solo',
    firstSide: 'player',
    playerSquad: [fighter('Michele Castaldo', 10)],
    enemySquad: [fighter('Bruno Silvati', 10)],
  }).state;
  assert.equal(soloBattle.actionBudget, 3);
  assert.equal(soloBattle.actionsRemaining, 3);
});

test('Fusione diretta immediata SOLO tra carte identiche dello stesso rango + 3 azioni nello stesso turno', () => {
  const { state: base } = createCardCombatState({
    seed: 'direct-merge-test',
    firstSide: 'player',
    playerSquad: [fighter('Michele Castaldo', 10, { health: 1200, attack: 70 })],
    enemySquad: [fighter('Bruno Silvati', 10, { health: 5000, defense: 20 })],
  });

  // Prepara mano deterministica: [attack_a ★1 (A), attack_a ★1 (B), attack_b ★1, tactical_a ★1, attack_a ★2]
  const state: CardCombatState = structuredClone(base);
  const allCards = [...state.player.hand, ...state.player.drawPile, ...state.player.discardPile];
  const atkA = allCards.filter((c) => c.slot === 'attack_a');
  const atkB = allCards.find((c) => c.slot === 'attack_b')!;
  const tacA = allCards.find((c) => c.slot === 'tactical_a')!;
  const others = allCards.filter(
    (c) => ![atkA[0].id, atkA[1].id, atkA[2].id, atkB.id, tacA.id].includes(c.id),
  );

  atkA[0].rank = 1;
  atkA[1].rank = 1;
  atkA[2].rank = 2;
  atkB.rank = 1;
  tacA.rank = 1;

  state.player.hand = [atkA[0], atkA[1], atkB, tacA, atkA[2]];
  state.player.drawPile = others;
  state.player.discardPile = [];
  state.player.limbo = [];
  state.player.exhaustPile = [];
  state.player.active.ultOrbs = 0;
  assert.equal(validateCardCombatInvariants(state).ok, true);

  // 1. NON permette fusione tra carte diverse (attack_a su attack_b) o di rango diverso (★1 su ★2)
  assert.equal(canCardsMerge(atkA[0], atkB), false);
  assert.equal(canCardsMerge(atkA[0], atkA[2]), false);
  assert.equal(canMergeCards(state, atkA[0].id, atkB.id), false);
  const badDiff = mergeCardsNow(state, atkA[0].id, atkB.id);
  assert.equal(badDiff.merged, false);
  assert.equal(badDiff.state.actionsRemaining, 3);

  const badRank = mergeCardsNow(state, atkA[0].id, atkA[2].id);
  assert.equal(badRank.merged, false);
  assert.equal(badRank.state.actionsRemaining, 3);

  // 2. Fusione immediata sul posto: attack_a ★1 + attack_a ★1 -> attack_a ★2 (Slot 1 completato!)
  const m1 = mergeCardsNow(state, atkA[0].id, atkA[1].id);
  assert.equal(m1.merged, true);
  assert.equal(m1.mergedCardId, atkA[1].id);
  assert.equal(m1.toRank, 2);
  assert.equal(m1.state.actionsRemaining, 2, 'La fusione immediata deve consumare 1 dei 3 slot del turno');
  assert.equal(m1.state.completedTurnActions.length, 1, 'Deve registrare subito azione completata nel turno');
  assert.equal(m1.state.completedTurnActions[0].toRank, 2);
  assert.equal(m1.state.player.active.ultOrbs, 1, 'Fusione diretta deve assegnare +1 Sfera Ultima');
  assert.ok(m1.events.some((e) => e.type === 'card_merge' && e.fromRank === 1 && e.toRank === 2));
  assert.equal(validateCardCombatInvariants(m1.state).ok, true);

  // 3. Ora può fondere anche ★2 + ★2 -> ★3 Oro (Slot 2 completato!) E giocare subito la ★3 Oro nello Slot 3!
  const m2 = mergeCardsNow(m1.state, atkA[1].id, atkA[2].id);
  assert.equal(m2.merged, true);
  assert.equal(m2.toRank, 3);
  assert.equal(m2.state.actionsRemaining, 1);
  assert.equal(m2.state.completedTurnActions.length, 2);

  const q3 = queueCardAction(m2.state, { type: 'play_card', cardId: atkA[2].id });
  assert.equal(q3.queued, true, 'La carta appena fusa ★3 deve essere giocabile nello stesso turno');
  const exec = executeActionQueue(q3.state, { autoEndTurn: false });
  assert.equal(exec.executedCount, 1);
  assert.ok(exec.events.some((e) => e.type === 'card_play' && e.rank === 3));
  assert.equal(validateCardCombatInvariants(exec.state).ok, true);
});

test('3 attacchi completi nello stesso turno con lo stesso personaggio usando tutti e 3 gli slot', () => {
  const { state: base } = makeStandardDuel('three-attacks-same-char', 'player');
  const state: CardCombatState = structuredClone(base);
  const pool = [...state.player.hand, ...state.player.drawPile, ...state.player.discardPile];
  const atkAs = pool.filter((c) => c.slot === 'attack_a');
  const atkB = pool.find((c) => c.slot === 'attack_b')!;
  const rest = pool.filter((c) => ![atkAs[0].id, atkAs[1].id, atkB.id].includes(c.id));

  atkAs[0].rank = 1;
  atkAs[1].rank = 1;
  atkB.rank = 1;
  state.player.hand = [atkAs[0], atkAs[1], atkB];
  state.player.drawPile = rest;
  state.player.discardPile = [];
  state.enemy.active.hp = 5000;
  state.enemy.active.maxHp = 5000;

  // Accoda 3 attacchi (due copie identiche + un terzo attacco) -> nessuna fusione silenziosa!
  const q1 = queueCardAction(state, { type: 'play_card', cardId: atkAs[0].id });
  const q2 = queueCardAction(q1.state, { type: 'play_card', cardId: atkAs[1].id });
  const q3 = queueCardAction(q2.state, { type: 'play_card', cardId: atkB.id });
  assert.equal(q3.queued, true);
  assert.equal(q3.state.queue.length, 3);

  const exec = executeActionQueue(q3.state, { autoEndTurn: false });
  assert.equal(exec.executedCount, 3, 'Devono eseguirsi tutte e 3 le azioni accodate');
  const playEvs = exec.events.filter((e) => e.type === 'card_play');
  assert.equal(playEvs.length, 3);
  assert.equal(exec.state.actionsRemaining, 0);
  assert.equal(validateCardCombatInvariants(exec.state).ok, true);
});

test('CATENA AMICI x2 / x3 & previewComboQueue: moltiplicatori corretti senza mutare stato', () => {
  const { state: base } = createCardCombatState({
    seed: 'catena-test',
    firstSide: 'player',
    playerSquad: [fighter('Michele Castaldo', 10, { health: 1200, attack: 100, defense: 30 })],
    enemySquad: [fighter('Bruno Silvati', 10, { health: 4000, attack: 60, defense: 20 })],
  });

  const state: CardCombatState = structuredClone(base);
  const pool = [...state.player.hand, ...state.player.drawPile, ...state.player.discardPile];
  const tacA = pool.find((c) => c.slot === 'tactical_a')!;
  const atkA = pool.find((c) => c.slot === 'attack_a')!;
  const atkB = pool.find((c) => c.slot === 'attack_b')!;
  const rest = pool.filter((c) => ![tacA.id, atkA.id, atkB.id].includes(c.id));

  tacA.rank = 1;
  atkA.rank = 1;
  atkB.rank = 1;
  state.player.hand = [tacA, atkA, atkB];
  state.player.drawPile = rest;
  state.player.discardPile = [];
  state.player.active.ultOrbs = 0;

  const beforeHash = hashCardCombatState(state);

  // Accoda 3 carte distinte (solo = 3 azioni): passo 2 -> CATENA x2, passo 3 -> CATENA x3 (+1 Sfera bonus!)
  const q1 = queueCardAction(state, { type: 'play_card', cardId: tacA.id });
  assert.equal(q1.queued, true);
  const q2 = queueCardAction(q1.state, { type: 'play_card', cardId: atkA.id });
  assert.equal(q2.queued, true);
  const q3 = queueCardAction(q2.state, { type: 'play_card', cardId: atkB.id });
  assert.equal(q3.queued, true);

  // Undo & clear test
  assert.equal(unqueueLastAction(q3.state).queue.length, 2);
  assert.equal(unqueueActionAt(q3.state, 1).queue.length, 1);
  assert.equal(clearActionQueue(q3.state).queue.length, 0);

  // Verifica preview senza mutare lo stato originale
  const preview = previewComboQueue(q3.state);
  assert.equal(hashCardCombatState(state), beforeHash, 'previewComboQueue non deve mutare lo stato');
  assert.equal(preview.valid, true);
  assert.equal(preview.steps.length, 3);
  assert.equal(preview.steps[0].catenaTier, 'none');
  assert.equal(preview.steps[1].catenaTier, 'catena_x2');
  assert.equal(preview.steps[1].powerMult, CATENA_X2_POWER_MULT);
  assert.equal(preview.steps[1].connectorActive, true);
  assert.equal(preview.steps[2].catenaTier, 'catena_x3');
  assert.equal(preview.steps[2].powerMult, CATENA_X3_POWER_MULT);
  assert.equal(preview.highestCatenaTier, 'catena_x3');

  // Esecuzione passo-passo (come usa la UI per animazioni sequenziali)
  const step1 = executeQueuedActionStep(q3.state, { autoEndTurnWhenEmpty: false });
  assert.equal(step1.executed, true);
  assert.equal(step1.queueRemaining, 2);
  const step2 = executeQueuedActionStep(step1.state, { autoEndTurnWhenEmpty: false });
  assert.ok(step2.events.some((e) => e.type === 'catena_trigger' && e.catenaTier === 'catena_x2'));
  const step3 = executeQueuedActionStep(step2.state, { autoEndTurnWhenEmpty: false });
  assert.ok(step3.events.some((e) => e.type === 'catena_trigger' && e.catenaTier === 'catena_x3'));
  assert.ok(
    step3.state.player.active.ultOrbs >= 4,
    '3 carte + bonus CATENA x3 devono generare almeno 4 Sfere Ultima',
  );
  assert.equal(validateCardCombatInvariants(step3.state).ok, true);
});

test('Sfere Ultima (0..5): spawn carta dorata ULTIMA a 5 sfere, max 1 in mano, spesa a 0 sfere', () => {
  const { state: base } = makeStandardDuel('ult-orb-test', 'player');
  const state: CardCombatState = structuredClone(base);
  state.player.active.ultOrbs = 4;
  state.enemy.active.hp = 5000;
  state.enemy.active.maxHp = 5000;

  // Forza 6 carte normali in mano per verificare che lo spawn dell'Ultima rispetti HAND_CAP = 6!
  while (state.player.hand.length < HAND_CAP && state.player.drawPile.length > 0) {
    state.player.hand.push(state.player.drawPile.pop()!);
  }
  state.player.hand.forEach((c) => {
    c.rank = 1;
  });

  // Slide garantisce +1 Sfera -> 5 Sfere -> spawna ULTIMA rispettando HAND_CAP!
  const afterSlide = executeCardActionNow(
    state,
    { type: 'slide_card', fromIndex: 0, toIndex: state.player.hand.length - 1 },
    { autoEndTurn: false },
  );
  assert.equal(afterSlide.state.player.active.ultOrbs, MAX_ULT_ORBS);
  assert.ok(afterSlide.events.some((e) => e.type === 'ult_card_spawn'));
  assert.ok(afterSlide.state.player.hand.length <= HAND_CAP);
  const ultCards = afterSlide.state.player.hand.filter((c) => c.isUltimate);
  assert.equal(ultCards.length, 1, 'deve esserci esattamente 1 carta ULTIMA in mano');

  // Gioca l'Ultima -> consuma 5 sfere, emette ultimateOverdrive, finisce in exhaustPile
  const afterUlt = executeCardActionNow(
    afterSlide.state,
    { type: 'play_card', cardId: ultCards[0].id },
    { autoEndTurn: false },
  );
  assert.equal(afterUlt.executed, true);
  assert.equal(afterUlt.state.player.active.ultOrbs, 0, 'giocare ULTIMA deve consumare tutte e 5 le Sfere');
  assert.ok(afterUlt.events.some((e) => e.type === 'card_play' && e.ultimateOverdrive === true));
  assert.ok(afterUlt.state.player.exhaustPile.some((c) => c.id === ultCards[0].id));
  assert.equal(validateCardCombatInvariants(afterUlt.state).ok, true);
});

test('Equilibrio / ROTTO! (Posture Break): +50% danni in finestra Break, +1 Sfera, annulla carica e salta turno nemico', () => {
  // Caos (Marco Manna) vs Brezza (Bruno Silvati) -> +25% dmg & +35% Posture Break!
  const { state: base } = createCardCombatState({
    seed: 'posture-break-test',
    firstSide: 'player',
    playerSquad: [fighter('Marco Manna', 12, { health: 1200, attack: 110, defense: 30 })],
    enemySquad: [fighter('Bruno Silvati', 12, { health: 6000, attack: 70, defense: 25 })],
  });

  const state: CardCombatState = structuredClone(base);
  const pool = [...state.player.hand, ...state.player.drawPile, ...state.player.discardPile];
  const atkA = pool.find((c) => c.slot === 'attack_a')!;
  const atkB = pool.find((c) => c.slot === 'attack_b')!;
  const rest = pool.filter((c) => c.id !== atkA.id && c.id !== atkB.id);
  atkA.rank = 1;
  atkB.rank = 1;
  state.player.hand = [atkA, atkB];
  state.player.drawPile = rest;
  state.player.discardPile = [];
  state.player.active.ultOrbs = 0;

  // Misura danno controllo di atkB su nemico NON rotto
  const ctrlState: CardCombatState = structuredClone(state);
  ctrlState.enemy.active.posture = 100;
  const ctrlHit = executeCardActionNow(ctrlState, { type: 'play_card', cardId: atkB.id }, { autoEndTurn: false });
  const normalDamage = ctrlHit.events.find((e) => e.type === 'card_play')?.damage ?? 0;

  // Ora imposta posture nemica bassissima (10) e enemyTelegraph attivo: atkA deve rompere -> ROTTO!
  state.enemy.active.posture = 10;
  state.enemyTelegraph = true;
  const breakStep = executeCardActionNow(state, { type: 'play_card', cardId: atkA.id }, { autoEndTurn: false });
  assert.equal(breakStep.state.enemy.active.posture, 0);
  assert.equal(breakStep.state.enemy.active.staggeredTurns, 1);
  assert.equal(breakStep.state.enemyTelegraph, false, 'ROTTO! deve annullare la carica/telegraph nemica');
  assert.ok(breakStep.events.some((e) => e.type === 'posture_break' && e.postureBroken === true));
  assert.equal(
    breakStep.state.player.active.ultOrbs,
    2,
    '+1 Sfera da carta giocata + 1 Sfera bonus da ROTTO!',
  );

  // Passo 2 nella finestra Break: atkB beneficia di +50% ROTTO! E CATENA x3 · PUNIZIONE!
  const punishStep = executeCardActionNow(
    breakStep.state,
    { type: 'play_card', cardId: atkB.id },
    { autoEndTurn: false },
  );
  const brokenDamage = punishStep.events.find((e) => e.type === 'card_play')?.damage ?? 0;
  assert.ok(
    brokenDamage >= Math.floor(normalDamage * POSTURE_BREAK_DAMAGE_MULT * 1.2),
    `Danno in finestra ROTTO! (${brokenDamage}) deve superare nettamente il normale (${normalDamage})`,
  );
  assert.ok(
    punishStep.events.some((e) => e.type === 'catena_trigger' && e.catenaTier === 'catena_x3'),
    'attaccare su bersaglio ROTTO! al passo 2 deve attivare CATENA x3',
  );

  // Chiusura turno -> turno nemico saltato per ROTTO! -> turno successivo recupera posture a maxPosture
  const enemyTurn = endActiveTurn(punishStep.state);
  assert.equal(enemyTurn.state.activeSide, 'enemy');
  assert.equal(enemyTurn.state.actionsRemaining, 0, 'nemico ROTTO! deve avere 0 azioni');
  assert.equal(enemyTurn.state.enemy.active.staggeredTurns, 1, 'resta visibilmente ROTTO! durante il turno saltato');
  assert.ok(enemyTurn.events.some((e) => e.type === 'stagger_skip'));

  const backToPlayer = endActiveTurn(enemyTurn.state);
  assert.equal(backToPlayer.state.activeSide, 'player');
  assert.equal(backToPlayer.state.enemy.active.staggeredTurns, 0);
  assert.equal(
    backToPlayer.state.enemy.active.posture,
    backToPlayer.state.enemy.active.maxPosture,
    'Equilibrio nemico deve ripristinarsi al recupero dopo il turno saltato',
  );
});

test('ATTACCO LEGATO! Tag-Assist gratuito dalla panchina: bonus Legame (+1 Sfera, Rottura, danno) e 0 azioni spese', () => {
  // Michele Castaldo + Marco Manna hanno il Legame "Scoppiati & Murcia"
  const { state: base } = makeStandardDuel('tag-assist-test', 'player');
  const state: CardCombatState = structuredClone(base);
  state.player.assistGauge = ASSIST_GAUGE_MAX;
  state.player.active.ultOrbs = 1;
  state.actionsRemaining = 2;
  const enemyHpBefore = state.enemy.active.hp;
  const enemyPostureBefore = state.enemy.active.posture;

  assert.equal(canTriggerTagAssist(state, 'player'), true);
  const res = triggerTagAssist(state, 0); // bench[0] = Marco Manna (legato a Michele!)
  assert.equal(res.triggered, true);
  assert.equal(res.state.actionsRemaining, 2, 'Tag-Assist deve essere gratuito (non consuma azioni)');
  assert.equal(res.state.player.assistGauge, 0, 'barra Assist deve azzerarsi dopo lo scatto');
  assert.ok(res.state.enemy.active.hp < enemyHpBefore, 'Tag-Assist deve infliggere danni');
  assert.ok(
    res.state.enemy.active.posture < enemyPostureBefore || res.state.enemy.active.staggeredTurns > 0,
    'Tag-Assist deve ridurre l’Equilibrio nemico',
  );
  assert.ok(res.state.player.active.ultOrbs >= 2, 'ATTACCO LEGATO! deve assegnare +1 Sfera Ultima');
  const assistEv = res.events.find((e) => e.type === 'tag_assist');
  assert.ok(assistEv, 'deve emettere evento tag_assist');
  assert.equal(assistEv?.bonded, true);
  assert.equal(assistEv?.callout, 'ATTACCO LEGATO!');
  assert.equal(assistEv?.allyName, 'Marco Manna');
});

test('Stance / Counter, Cleanse e Cambio Volontario dalla panchina funzionano correttamente', () => {
  const { state: base } = makeStandardDuel('stance-cleanse-switch', 'player');
  const state: CardCombatState = structuredClone(base);

  // Applica contrattacco al difensore nemico e debuff al giocatore
  state.enemy.active.status.counter = { ratio: 0.7, turns: 1 };
  state.player.active.status.bleed = { dmg: 25, turns: 2 };
  const playerHpBefore = state.player.active.hp;

  const atkCard = state.player.hand.find((c) => c.slot === 'attack_a' || c.slot === 'attack_b')!;
  const afterHit = executeCardActionNow(state, { type: 'play_card', cardId: atkCard.id }, { autoEndTurn: false });
  assert.ok(
    afterHit.events.some((e) => e.type === 'counter_attack' && e.actor === 'enemy'),
    'il difensore con counter attivo deve contrattaccare quando colpito',
  );
  assert.ok(afterHit.state.player.active.hp < playerHpBefore);

  // Cambio volontario con bench[0] (Marco Manna)
  const switched = switchActiveFighter(afterHit.state, 0);
  assert.equal(switched.switched, true);
  assert.equal(switched.state.player.active.name, 'Marco Manna');
  assert.equal(switched.state.player.bench[0].name, 'Michele Castaldo');
  assert.equal(validateCardCombatInvariants(switched.state).ok, true);
});

test('Auto-Battle IA (chooseAutoTurnActions): usa Tag-Assist, fonde a ★3, attiva Catena e chiude scontri', () => {
  const { state: base } = makeStandardDuel('ai-smart-test', 'player');
  const state: CardCombatState = structuredClone(base);
  state.player.assistGauge = ASSIST_GAUGE_MAX;

  const plan = chooseAutoTurnActions(state, 'player');
  assert.equal(plan.triggerTagAssist, true, 'IA deve attivare Tag-Assist quando carico');
  assert.equal(plan.tagAssistBenchIndex, 0, 'IA deve preferire il compagno con Legame (Marco Manna)');
  assert.equal(plan.actions.length, 3, 'IA deve pianificare tutte e 3 le azioni disponibili del turno');

  // Esegue uno scontro intero AI vs AI fino a conclusione
  let cur = base;
  let turns = 0;
  while (!cur.over && turns < 60) {
    const step = runAutoTurn(cur);
    cur = step.state;
    const inv = validateCardCombatInvariants(cur);
    assert.equal(inv.ok, true, `Invariante violato al turno ${turns}: ${inv.errors.join('; ')}`);
    turns += 1;
  }
  assert.equal(cur.over, true, 'lo scontro AI vs AI deve concludersi entro 60 turni');
  assert.ok(cur.winner === 'player' || cur.winner === 'enemy');
});

test('Stress test 1,500+ turni casuali legali: unicità ID carte, singola zona e hand cap <= 6 dopo OGNI azione', () => {
  const botRng = createCardRng('stress-1500-turns-invariant');
  let totalTurns = 0;
  let totalActions = 0;
  let battlesCompleted = 0;

  while (totalTurns < 1500) {
    let { state } = createCardCombatState({
      seed: `stress-match-${battlesCompleted}`,
      mode: 'pvp',
      playerSquad: [
        fighter('Michele Castaldo', 10, { health: 650, attack: 85, defense: 25 }),
        fighter('Marco Manna', 10, { health: 650, attack: 88, defense: 24 }),
        fighter('Antonio Marino', 10, { health: 650, attack: 82, defense: 26 }),
      ],
      enemySquad: [
        fighter('Ugo e Cesarini', 10, { health: 650, attack: 86, defense: 24 }),
        fighter('Bruno Silvati', 10, { health: 700, attack: 75, defense: 30 }),
        fighter('Stepan Maksyimiv', 10, { health: 650, attack: 84, defense: 25 }),
      ],
    });

    let inv = validateCardCombatInvariants(state);
    assert.equal(inv.ok, true, `Init invariant failed: ${inv.errors.join('; ')}`);

    let safety = 0;
    while (!state.over && safety < 120 && totalTurns < 1500) {
      safety += 1;
      totalTurns += 1;

      // Se stordito o ROTTO!, passa turno
      if (state.actionsRemaining <= 0) {
        state = endActiveTurn(state).state;
        inv = validateCardCombatInvariants(state);
        assert.equal(inv.ok, true, `Turn ${totalTurns} skip invariant: ${inv.errors.join('; ')}`);
        continue;
      }

      // Occasione casuale di Tag-Assist gratuito
      if (canTriggerTagAssist(state, state.activeSide) && botRng() < 0.6) {
        state = triggerTagAssist(state).state;
        totalActions += 1;
        inv = validateCardCombatInvariants(state);
        assert.equal(inv.ok, true, `Turn ${totalTurns} assist invariant: ${inv.errors.join('; ')}`);
        if (state.over) break;
      }

      // Esegue azioni legali casuali fino a esaurimento budget
      while (!state.over && state.actionsRemaining > 0) {
        const activeSideState = state.activeSide === 'player' ? state.player : state.enemy;
        const hand = activeSideState.hand;
        const roll = botRng();

        if (hand.length >= 2 && roll < 0.22) {
          const from = Math.floor(botRng() * hand.length);
          let to = Math.floor(botRng() * hand.length);
          if (to === from) to = (from + 1) % hand.length;
          const res = executeCardActionNow(
            state,
            { type: 'slide_card', fromIndex: from, toIndex: to },
            { autoEndTurn: false },
          );
          state = res.state;
        } else if (
          activeSideState.bench.some((b) => b.hp > 0) &&
          roll >= 0.22 &&
          roll < 0.28
        ) {
          const aliveIndices = activeSideState.bench
            .map((b, idx) => (b.hp > 0 ? idx : -1))
            .filter((idx) => idx >= 0);
          const pick = aliveIndices[Math.floor(botRng() * aliveIndices.length)];
          state = switchActiveFighter(state, pick).state;
        } else if (hand.length > 0) {
          const playable = hand.filter(
            (c) => !c.isUltimate || activeSideState.active.ultOrbs >= MAX_ULT_ORBS,
          );
          if (playable.length === 0) break;
          const pick = playable[Math.floor(botRng() * playable.length)];
          const res = executeCardActionNow(
            state,
            { type: 'play_card', cardId: pick.id },
            { autoEndTurn: false },
          );
          state = res.state;
        } else {
          break;
        }

        totalActions += 1;
        inv = validateCardCombatInvariants(state);
        assert.equal(inv.ok, true, `Action ${totalActions} invariant failed: ${inv.errors.join('; ')}`);
      }

      if (!state.over) {
        state = endActiveTurn(state).state;
        inv = validateCardCombatInvariants(state);
        assert.equal(inv.ok, true, `EndTurn ${totalTurns} invariant failed: ${inv.errors.join('; ')}`);
      }
    }

    battlesCompleted += 1;
  }

  assert.ok(totalTurns >= 1500, `eseguiti ${totalTurns} turni`);
  assert.ok(totalActions >= 2000, `eseguite ${totalActions} azioni legali`);
  assert.ok(battlesCompleted >= 5, `completati ${battlesCompleted} scontri`);
});

test('Bridge PvE/PvP: createCardCombatFromEngine, syncCardCombatFromExternal, applyCardCombatToEngine & PublicView sicura', () => {
  const michele = findCard('Michele Castaldo')!;
  const marco = findCard('Marco Manna')!;
  const bruno = findCard('Bruno Silvati')!;

  const engineInit = createCombatEngine({
    seed: 'bridge-test-1',
    zoneId: 'foresta',
    firstSide: 'player',
    player: { name: michele.name, level: 8, stats: playerBattleStats(michele, undefined, 8) },
    playerBench: [{ name: marco.name, level: 8, stats: playerBattleStats(marco, undefined, 8) }],
    enemy: { name: bruno.name, level: 8, stats: playerBattleStats(bruno, undefined, 8) },
  });

  const { state: cardState } = createCardCombatFromEngine(engineInit.state, 'pvp');
  assert.equal(cardState.player.active.name, 'Michele Castaldo');
  assert.equal(cardState.player.bench.length, 1);
  assert.equal(cardState.enemy.active.name, 'Bruno Silvati');

  const targetPlayerHp = Math.max(1, Math.floor(cardState.player.active.maxHp * 0.6));
  const targetEnemyHp = Math.max(1, Math.floor(cardState.enemy.active.maxHp * 0.7));
  const synced = syncCardCombatFromExternal(cardState, {
    playerHp: targetPlayerHp,
    enemyHp: targetEnemyHp,
  });
  assert.equal(synced.player.active.hp, targetPlayerHp);
  assert.equal(synced.enemy.active.hp, targetEnemyHp);

  const backToEngine = applyCardCombatToEngine(synced, engineInit.state);
  assert.equal(backToEngine.player.hp, Math.min(engineInit.state.player.maxHp, targetPlayerHp));
  assert.equal(backToEngine.enemy.hp, Math.min(engineInit.state.enemy.maxHp, targetEnemyHp));

  // Vista pubblica: espone la propria mano arricchita ma NON le carte specifiche avversarie
  const p1View = buildPublicCardHandView(synced, 'player');
  assert.equal(p1View.viewerSide, 'player');
  assert.ok(p1View.hand.length > 0 && p1View.hand.length <= HAND_CAP);
  assert.equal(p1View.opponentSide.handCount, synced.enemy.hand.length);
  assert.equal('hand' in p1View.opponentSide, false, 'la mano avversaria non deve mai trapelare in PvP');
});

test('Cleanse & Card Rank-Up reali dal catalogo: purifica debuff e potenzia il rango in mano', () => {
  // Trova dinamicamente una carta con cleanse e una con cardRankUp dal catalogo reale
  let cleanseOwner: string | null = null;
  let cleanseSlot: 'tactical_a' | 'tactical_b' | null = null;
  let rankUpOwner: string | null = null;
  let rankUpSlot: 'tactical_a' | 'tactical_b' | null = null;

  for (const c of CARDS) {
    const kit = getCharacterSkillKit(c.name);
    for (const def of kit.cards) {
      if ((def.slot === 'tactical_a' || def.slot === 'tactical_b') && def.ranks[1].cleanse && !cleanseOwner) {
        cleanseOwner = c.name;
        cleanseSlot = def.slot;
      }
      if ((def.slot === 'tactical_a' || def.slot === 'tactical_b') && def.ranks[1].cardRankUp && !rankUpOwner) {
        rankUpOwner = c.name;
        rankUpSlot = def.slot;
      }
    }
  }

  assert.ok(cleanseOwner && cleanseSlot, 'il catalogo deve avere almeno una carta con cleanse');
  assert.ok(rankUpOwner && rankUpSlot, 'il catalogo deve avere almeno una carta con cardRankUp');

  // Test Cleanse
  const { state: cBase } = createCardCombatState({
    seed: 'cleanse-real-kit',
    firstSide: 'player',
    playerSquad: [fighter(cleanseOwner!, 10, { health: 1000 })],
    enemySquad: [fighter('Bruno Silvati', 10, { health: 1000 })],
  });
  const cState: CardCombatState = structuredClone(cBase);
  const cPool = [...cState.player.hand, ...cState.player.drawPile, ...cState.player.discardPile];
  const cleanseCard = cPool.find((c) => c.slot === cleanseSlot)!;
  cState.player.hand = [cleanseCard];
  cState.player.drawPile = cPool.filter((c) => c.id !== cleanseCard.id);
  cState.player.discardPile = [];
  cState.player.active.status.bleed = { dmg: 20, turns: 2 };
  cState.player.active.status.burn = { dmg: 20, turns: 2 };
  cState.player.active.status.armorBreak = { ratio: 0.3, turns: 2 };

  const afterCleanse = executeCardActionNow(cState, { type: 'play_card', cardId: cleanseCard.id }, { autoEndTurn: false });
  assert.equal(afterCleanse.state.player.active.status.bleed, null);
  assert.equal(afterCleanse.state.player.active.status.burn, null);
  assert.equal(afterCleanse.state.player.active.status.armorBreak, null);
  assert.ok(afterCleanse.events.some((e) => e.type === 'card_play' && e.cleanse === true));

  // Test Card Rank-Up
  const { state: rBase } = createCardCombatState({
    seed: 'rankup-real-kit',
    firstSide: 'player',
    playerSquad: [fighter(rankUpOwner!, 10, { health: 1000 })],
    enemySquad: [fighter('Bruno Silvati', 10, { health: 1000 })],
  });
  const rState: CardCombatState = structuredClone(rBase);
  const rPool = [...rState.player.hand, ...rState.player.drawPile, ...rState.player.discardPile];
  const rankUpCard = rPool.find((c) => c.slot === rankUpSlot)!;
  const targetCard = rPool.find((c) => c.slot === 'attack_a')!;
  rankUpCard.rank = 1;
  targetCard.rank = 1;
  rState.player.hand = [rankUpCard, targetCard];
  rState.player.drawPile = rPool.filter((c) => c.id !== rankUpCard.id && c.id !== targetCard.id);
  rState.player.discardPile = [];

  const afterRankUp = executeCardActionNow(rState, { type: 'play_card', cardId: rankUpCard.id }, { autoEndTurn: false });
  assert.equal(afterRankUp.state.player.hand[0].rank, 2, 'cardRankUp deve potenziare la carta in mano a ★2');
  assert.ok(afterRankUp.events.some((e) => e.type === 'card_rank_up'));
  assert.equal(validateCardCombatInvariants(afterRankUp.state).ok, true);
});

test('Compatibilità completa del catalogo: tutte le 25 carte inizializzano e completano turni IA senza errori', () => {
  assert.equal(CARDS.length, 25);
  for (const card of CARDS) {
    const { state } = createCardCombatState({
      seed: `all-cast-${card.name}`,
      mode: 'pve',
      firstSide: 'player',
      playerSquad: [fighter(card.name, 10)],
      enemySquad: [fighter('Bruno Silvati', 10, { health: 1200 })],
    });
    assert.equal(validateCardCombatInvariants(state).ok, true, `Init fallito per ${card.name}`);
    const afterTurn = runAutoTurn(state);
    assert.equal(
      validateCardCombatInvariants(afterTurn.state).ok,
      true,
      `AutoTurn fallito per ${card.name}`,
    );
  }
});
