import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPvpMatch, stepPvpTurn, type PvpFighterInput } from '../lib/game/pvp-engine';

const fighterA: PvpFighterInput = {
  name: 'Marco e Antonio',
  stats: { attack: 65, health: 59, defense: 61, speed: 63 },
};

const fighterB: PvpFighterInput = {
  name: 'Bruno Silvati',
  stats: { attack: 79, health: 81, defense: 77, speed: 75 },
};

function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('pvp-engine: determinismo con stesso seed e nessuna mutazione degli input', () => {
  const snapshotA = structuredClone(fighterA);
  const snapshotB = structuredClone(fighterB);
  const run = (seed: number) => {
    let state = createPvpMatch(fighterA, fighterB);
    const rng = lcg(seed);
    while (state.status === 'active') {
      const res = stepPvpTurn(state, { side: state.activeSide, type: 'attack' }, rng);
      assert.equal(res.accepted, true);
      state = res.state;
    }
    return state;
  };

  const first = run(42);
  const second = run(42);
  assert.deepEqual(first, second);
  assert.equal(first.status, 'finished');
  assert.equal(first.reason, 'ko');
  assert.ok(first.winner === 'a' || first.winner === 'b');
  assert.deepEqual(fighterA, snapshotA);
  assert.deepEqual(fighterB, snapshotB);
});

test('pvp-engine: simmetria scambiando A e B', () => {
  const run = (a: PvpFighterInput, b: PvpFighterInput) => {
    let state = createPvpMatch(a, b);
    const rng = lcg(7);
    while (state.status === 'active') {
      state = stepPvpTurn(state, { side: state.activeSide, type: 'attack' }, rng).state;
    }
    return state;
  };

  const ab = run(fighterA, fighterB);
  const ba = run(fighterB, fighterA);
  assert.equal(ab.turn, ba.turn);
  assert.equal(ab.winner, ba.winner === 'a' ? 'b' : 'a');
  assert.equal(ab.fighters.a.hp, ba.fighters.b.hp);
  assert.equal(ab.fighters.b.hp, ba.fighters.a.hp);
});

test('pvp-engine: passive roster attive su entrambi i lati e forfeit', () => {
  let state = createPvpMatch(fighterA, fighterB);
  assert.equal(state.activeSide, 'b'); // Bruno SPD 75 > Marco e Antonio SPD 63

  // Turno fuori ordine rifiutato
  const rejected = stepPvpTurn(state, { side: 'a', type: 'attack' });
  assert.equal(rejected.accepted, false);
  assert.equal(rejected.state, state);

  // Turno 1: B attacca, poi Turno 2: A attacca
  state = stepPvpTurn(state, { side: 'b', type: 'attack' }, () => 0.5).state;
  assert.equal(state.activeSide, 'a');
  state = stepPvpTurn(state, { side: 'a', type: 'attack' }, () => 0.5).state;
  assert.equal(state.activeSide, 'b');

  // Forfeit di B -> vittoria A
  const forfeited = stepPvpTurn(state, { side: 'b', type: 'forfeit' });
  assert.equal(forfeited.accepted, true);
  assert.equal(forfeited.state.status, 'finished');
  assert.equal(forfeited.state.winner, 'a');
  assert.equal(forfeited.state.reason, 'forfeit');
});
