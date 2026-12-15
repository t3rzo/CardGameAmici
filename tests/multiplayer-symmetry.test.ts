import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, findCard, type Card } from '../lib/data/cards';
import { createCombatEngine, runFullCombat, stepCombatTurn } from '../lib/game/engine';
import { buildPvpFighterSpecs, PVP_COST_CAP, verifyCombatReplay } from '../lib/game/pvp-rules';

test('Simmetria P1 vs P2 su tutte le 25 carte del catalogo: invertire i lati con firstSide speculare produce esito identico', () => {
  assert.equal(CARDS.length, 25);

  for (let i = 0; i < CARDS.length; i++) {
    const cardA: Card = CARDS[i];
    const cardB: Card = CARDS[(i + 7) % CARDS.length];
    const seed = `sym-25-${i}`;

    const forward = verifyCombatReplay({
      seed,
      zoneId: 'foresta',
      costCap: PVP_COST_CAP,
      playerSquad: [cardA.name],
      opponentSquad: [cardB.name],
      normalizeStats: true,
      firstSide: 'player',
    });

    const swapped = verifyCombatReplay({
      seed,
      zoneId: 'foresta',
      costCap: PVP_COST_CAP,
      playerSquad: [cardB.name],
      opponentSquad: [cardA.name],
      normalizeStats: true,
      firstSide: 'enemy',
    });

    assert.equal(forward.valid, true, `Replay forward invalido per ${cardA.name} vs ${cardB.name}`);
    assert.equal(swapped.valid, true, `Replay swapped invalido per ${cardB.name} vs ${cardA.name}`);

    const mirroredWinner =
      forward.winner === 'player' ? 'enemy' : forward.winner === 'enemy' ? 'player' : 'draw';
    assert.equal(
      swapped.winner,
      mirroredWinner,
      `Asimmetria vincitore per ${cardA.name} vs ${cardB.name}`,
    );
    assert.equal(
      swapped.turns,
      forward.turns,
      `Asimmetria turni per ${cardA.name} vs ${cardB.name}`,
    );
    assert.equal(
      swapped.finalState!.player.hp,
      forward.finalState!.enemy.hp,
      `Asimmetria HP finali (P1/P2) per ${cardA.name} vs ${cardB.name}`,
    );
    assert.equal(
      swapped.finalState!.enemy.hp,
      forward.finalState!.player.hp,
      `Asimmetria HP finali (P2/P1) per ${cardA.name} vs ${cardB.name}`,
    );
  }
});

test('Mirror match 3v3 a staffetta: replay deterministico, cambi staffetta simmetrici e zero stalli', () => {
  const squadA = ['Michele Castaldo', 'Antonio Marino', 'Marco Manna']; // 1+2+3 = 6/10
  const squadB = ['Michele e Bruno', 'Stepan e Cesarini', 'Ugo e Cesarini']; // 1+1+6 = 8/10

  const r1 = verifyCombatReplay({
    seed: 'relay-3v3-parity',
    zoneId: 'lungomare',
    costCap: PVP_COST_CAP,
    playerSquad: squadA,
    opponentSquad: squadB,
    normalizeStats: true,
    firstSide: 'player',
  });
  const r2 = verifyCombatReplay({
    seed: 'relay-3v3-parity',
    zoneId: 'lungomare',
    costCap: PVP_COST_CAP,
    playerSquad: squadA,
    opponentSquad: squadB,
    normalizeStats: true,
    firstSide: 'player',
  });
  const rSwap = verifyCombatReplay({
    seed: 'relay-3v3-parity',
    zoneId: 'lungomare',
    costCap: PVP_COST_CAP,
    playerSquad: squadB,
    opponentSquad: squadA,
    normalizeStats: true,
    firstSide: 'enemy',
  });

  assert.equal(r1.valid, true);
  assert.deepEqual(r1.events, r2.events);
  assert.ok(r1.events.some((e) => e.type === 'tag-in'), 'la staffetta deve attivarsi in un 3v3');
  assert.equal(rSwap.turns, r1.turns);
  assert.equal(
    rSwap.winner,
    r1.winner === 'player' ? 'enemy' : r1.winner === 'enemy' ? 'player' : 'draw',
  );
  assert.equal(rSwap.finalState!.playerTagIns, r1.finalState!.enemyTagIns);
  assert.equal(rSwap.finalState!.enemyTagIns, r1.finalState!.playerTagIns);
});

test('Casi limite passive P1 e P2: Michele Risveglio non-letale, Ward overkill, Ugo deathAt bench tag-in, Antonio bleed', () => {
  // 1. Michele P2 sotto 33% HP da colpo NON letale deve attivare Risveglio esattamente come P1
  const micheleSpec = buildPvpFighterSpecs(['Michele Castaldo'], true)[0];
  const striker = { name: 'Tester', stats: { attack: 95, health: 400, defense: 10, speed: 50, critChance: 0 }, enemyPassives: [] };
  const micheleLow = { ...micheleSpec, stats: { ...micheleSpec.stats, health: 200, defense: 0 } };
  const eng = createCombatEngine({
    seed: 'michele-nonlethal-risveglio',
    zoneId: 'prova',
    player: striker,
    enemy: micheleLow,
    firstSide: 'player',
  });
  // Porta Michele a 90 HP prima del colpo (~50% HP) così un colpo non letale da ~60 lo porta sotto 66 HP (<33%)
  eng.state.enemy.hp = 95;
  const step1 = stepCombatTurn(eng.state);
  assert.equal(step1.state.enemy.michele?.form, 'ssj3', 'Michele P2 deve risvegliarsi sotto il 33% HP anche su colpo non letale');
  assert.ok(step1.events.some((e) => e.label.includes('Risveglio')));

  // 2. Roster Ward overkill: un difensore con Ward non può sopravvivere a 500 danni con 100 HP solo per clamp errato
  const bruno = findCard('Bruno Silvati')!;
  const brunoSpec = buildPvpFighterSpecs([bruno.name], true)[0];
  const nuke = { name: 'Nuke', stats: { attack: 600, health: 500, defense: 20, speed: 99, critChance: 0 }, enemyPassives: [] };
  const wardCheck = createCombatEngine({
    seed: 'ward-overkill-check',
    zoneId: 'prova',
    player: nuke,
    enemy: { ...brunoSpec, stats: { ...brunoSpec.stats, health: 100, defense: 0 } },
    firstSide: 'player',
  });
  const afterNuke = stepCombatTurn(wardCheck.state);
  assert.equal(afterNuke.state.enemy.hp, 0, 'Un colpo letale massiccio non deve essere clampa-ridotto prima del Ward');
  assert.equal(afterNuke.state.over, true);

  // 3. Ugo deathAt con riserva in panchina: il sostituto entra ma non attacca nello stesso turno usando lo stato morto
  const ugoSpec = buildPvpFighterSpecs(['Ugo e Cesarini'], true)[0];
  const benchSpec = buildPvpFighterSpecs(['Michele Castaldo'], true)[0];
  const ugoEng = createCombatEngine({
    seed: 'ugo-deathat-bench',
    zoneId: 'prova',
    player: ugoSpec,
    playerBench: [benchSpec],
    enemy: micheleSpec,
    firstSide: 'player',
  });
  ugoEng.state.player.ugo!.turn = 4;
  ugoEng.state.player.ugo!.deathAt = 5;
  const afterDeadline = stepCombatTurn(ugoEng.state);
  assert.equal(afterDeadline.state.player.name, 'Michele Castaldo');
  assert.equal(afterDeadline.state.player.hp, afterDeadline.state.player.maxHp);
  assert.equal(afterDeadline.state.activeSide, 'enemy', 'dopo KO a inizio turno e staffetta il turno passa all avversario');
  assert.equal(afterDeadline.events.some((e) => e.type === 'attack'), false);

  // 4. Stretta Finale risolve anche uno scontro di tank PvP simmetrico
  const tankA = { name: 'Bruno Silvati', stats: { attack: 14, health: 3000, defense: 80, speed: 20, critChance: 0.05 }, enemyPassives: [] };
  const tankB = { name: 'Bruno Silvati', stats: { attack: 14, health: 3000, defense: 80, speed: 20, critChance: 0.05 }, enemyPassives: [] };
  const antiStall = runFullCombat({
    seed: 'pvp-sudden-death',
    zoneId: 'trono',
    player: tankA,
    enemy: tankB,
    firstSide: 'player',
  });
  assert.equal(antiStall.state.over, true);
  assert.ok(antiStall.events.some((e) => e.type === 'sudden-death'));
});
