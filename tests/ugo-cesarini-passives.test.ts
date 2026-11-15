import test from "node:test";
import assert from "node:assert/strict";
import {
  createUgoPassives,
  beginUgoTurn,
  rollUgoDie,
  recordUgoHit,
  recoverUgoDamage,
  useUltima,
  canUseUltima,
  canAutoUltima,
  ugoStats,
  ugoCritChance,
  ugoPhase,
  slotProbabilities,
  markUgoAction,
} from "../lib/game/ugo-cesarini-passives";
const base = { attack: 100, defense: 100, health: 100, speed: 20 };
const rng =
  (...values: number[]) =>
  () =>
    values.shift() ?? 0.9;
const start = () =>
  beginUgoTurn(createUgoPassives("Ugo e Cesarini")!, 100, 100, 1000, rng())
    .state;
test("solo il duo mitico crea stato isolato e pulito", () => {
  assert.equal(createUgoPassives("Ugo Verola"), null);
  const a = start(),
    b = start();
  a.luck = 50;
  assert.equal(b.luck, 0);
  assert.equal(b.charge, 0);
  assert.equal(b.turn, 1);
});
test("sei facce normali e modificatori immediati esatti", () => {
  const rows = [
    [-10, -5, 0],
    [10, 5, 10],
    [-20, -15, 0],
    [20, 15, 15],
    [-40, -25, 0],
    [40, 25, 20],
  ];
  for (let face = 1; face <= 6; face++) {
    const x = rollUgoDie(start(), 100, 100, rng((face - 1) / 6 + 0.001));
    assert.equal(x.state.die!.face, face);
    assert.deepEqual(
      [x.state.die!.attack, x.state.die!.defense, x.state.luck],
      rows[face - 1],
    );
    assert.equal(x.state.negatives, face % 2 ? 1 : 0);
  }
});
test("Rapidità riusa lo stesso dado senza RNG o altra Fortuna, supporto non tira", () => {
  let s = start();
  s = markUgoAction(s);
  assert.equal(s.die, null);
  const first = rollUgoDie(s, 100, 100, rng(0.2));
  const next = rollUgoDie(first.state, 100, 100, () => {
    throw Error("non rilanciare");
  });
  assert.equal(next.state, first.state);
  assert.equal(next.state.luck, 10);
});
test("negativi non azzerano positivi e apertura 50% fallita torna0", () => {
  let s = rollUgoDie(start(), 100, 100, rng(0.2)).state;
  s = beginUgoTurn(s, 100, 100, 1000, rng()).state;
  s = rollUgoDie(s, 100, 100, rng(0)).state;
  assert.equal(s.charge, 1);
  s = beginUgoTurn(s, 100, 100, 1000, rng()).state;
  const last = rollUgoDie(s, 100, 100, rng(0.99, 0.5));
  assert.equal(last.failedOpening, true);
  assert.equal(last.state.charge, 0);
  assert.equal(last.state.domainUntil, 0);
  assert.equal(last.state.failedSlots, 0);
});
test("apertura immediata raddoppia anche il tiro attivante e cura20", () => {
  const s = { ...start(), charge: 1, luck: 10 };
  const x = rollUgoDie(s, 50, 100, rng(0.99, 0.49));
  assert.equal(x.opened, true);
  assert.equal(x.playerHp, 70);
  assert.equal(x.state.domainUntil, 2);
  assert.deepEqual(
    [x.state.die!.attack, x.state.die!.defense, x.state.luck],
    [80, 50, 50],
  );
  assert.equal(x.state.charge, 0);
  assert.ok(Math.abs(ugoStats(base, x.state).attack - 207) < 1e-9);
});
test("dominio non altera probabilità e non raddoppia penalità né carica", () => {
  const s = { ...start(), domainUntil: 2, luck: 100 };
  const x = rollUgoDie(s, 100, 100, rng(0));
  assert.equal(x.state.die!.face, 1);
  assert.equal(x.state.die!.attack, -10);
  assert.equal(x.state.charge, 0);
  assert.equal(x.state.luck, 100);
});
test("jackpot Fortuna60 bias80%, Fortuna100 semprepari e snapshot precedente", () => {
  let s = { ...start(), jackpotUntil: 2, luck: 60 };
  let x = rollUgoDie(s, 100, 100, rng(0.79));
  assert.equal(x.state.die!.face, 6);
  assert.equal(x.state.luck, 80);
  assert.equal(x.state.die!.attack, 40);
  x = rollUgoDie(s, 100, 100, rng(0.8));
  assert.equal(x.state.die!.face % 2, 1);
  for (const v of [0, 0.1, 0.333, 0.5, 0.9, 0.999])
    assert.equal(
      rollUgoDie({ ...s, luck: 100 }, 100, 100, rng(v)).state.die!.face % 2,
      0,
    );
});
test("bonus Volontà postcolpo persistente e critico ordinario", () => {
  let s = start();
  const a = recordUgoHit(s, false, 50, 100, 1000);
  assert.equal(a.state.attackBonus, 3);
  assert.equal(a.state.luck, 3);
  assert.equal(a.playerHp, 50);
  const b = recordUgoHit(a.state, true, 50, 100, 1000);
  assert.equal(b.state.attackBonus, 6);
  assert.equal(b.state.luck, 9);
  assert.equal(b.playerHp, 55);
  assert.equal(ugoStats(base, b.state).attack, 106);
});
test("jackpot Volontà ATK12 Luck6 normale, ATK12 Luck24 cura10 critico", () => {
  const s = { ...start(), jackpotUntil: 2, luck: 80 };
  const a = recordUgoHit(s, false, 50, 100, 1000);
  assert.equal(a.state.attackBonus, 12);
  assert.equal(a.state.luck, 86);
  const b = recordUgoHit(a.state, true, 50, 100, 1000);
  assert.equal(b.state.attackBonus, 24);
  assert.equal(b.state.luck, 100);
  assert.equal(b.playerHp, 60);
});
test("nessuna cura dopo KO o nemico morto, critico cura floor e cap", () => {
  assert.equal(recordUgoHit(start(), true, 0, 150, 20).playerHp, 0);
  assert.equal(recordUgoHit(start(), true, 40, 150, 0).playerHp, 40);
  assert.equal(recordUgoHit(start(), true, 40, 150, 20).playerHp, 47);
  assert.equal(recordUgoHit(start(), true, 149, 150, 20).playerHp, 150);
});
test("scadenza dado anche senza tiro e supporto consuma durata", () => {
  const s = {
    ...rollUgoDie(start(), 100, 100, rng(0.99)).state,
    domainUntil: 2,
  };
  const second = beginUgoTurn(markUgoAction(s), 100, 100, 1000, rng()).state;
  assert.equal(second.die, null);
  assert.equal(second.acted, false);
  assert.equal(ugoPhase(second), "domain");
  const third = beginUgoTurn(
    markUgoAction(second),
    50,
    100,
    1000,
    rng(0.99, 0.1, 0.2, 0.3),
  );
  assert.equal(third.state.domainUntil, 0);
  assert.equal(third.slot!.kind, "miss");
  assert.equal(third.state.failedSlots, 1);
  assert.equal(third.state.charge, 0);
});
test("slot probabilità esatte a0,60,100 e solo categoria poi cifre coerenti", () => {
  assert.deepEqual(slotProbabilities(0), {
    jackpot: 0.01,
    pair: 0.27,
    miss: 0.72,
  });
  const p = slotProbabilities(60);
  assert.ok(Math.abs(p.jackpot - 0.304) < 1e-12);
  assert.ok(Math.abs(p.pair - 0.408) < 1e-12);
  assert.ok(Math.abs(p.miss - 0.288) < 1e-12);
  for (const [luck, v, kind, count] of [
    [0, 0.005, "jackpot", 1],
    [0, 0.2, "pair", 2],
    [0, 0.99, "miss", 3],
    [100, 0.49, "jackpot", 1],
    [100, 0.5, "pair", 2],
  ] as const) {
    const x = beginUgoTurn(
      { ...start(), turn: 2, domainUntil: 2, luck },
      50,
      100,
      1000,
      rng(v, 0.7, 0.2, 0.3),
    );
    assert.equal(x.slot!.kind, kind);
    assert.equal(new Set(x.slot!.reels).size, count);
  }
});
test("coppia cura30 Fortuna15, sovrapposizione dominio e scadenza indipendente", () => {
  let x = beginUgoTurn(
    { ...start(), turn: 2, domainUntil: 2, luck: 20 },
    50,
    100,
    1000,
    rng(0.3, 0.1, 0.2, 0.3),
  );
  assert.equal(x.slot!.kind, "pair");
  assert.equal(x.playerHp, 80);
  assert.equal(x.state.luck, 35);
  assert.equal(x.state.pairUntil, 4);
  x.state.charge = 1;
  const opened = rollUgoDie(x.state, 80, 100, rng(0.99, 0.1));
  assert.ok(opened.opened);
  const stats = ugoStats(base, opened.state);
  assert.ok(Math.abs(stats.attack - 243) < 1e-9);
  assert.ok(Math.abs(stats.defense - 210) < 1e-9);
  const next = beginUgoTurn(
    { ...opened.state, turn: 4 },
    100,
    100,
    1000,
    rng(),
  );
  assert.equal(next.state.pairUntil, 0);
  assert.equal(ugoPhase(next.state), "normal");
});
test("jackpot due turni, riposo un turno, poi carica possibile; accumuli restano", () => {
  const x = beginUgoTurn(
    { ...start(), turn: 2, domainUntil: 2, luck: 50, attackBonus: 30 },
    10,
    100,
    1000,
    rng(0, 0.5),
  );
  assert.equal(x.playerHp, 90);
  assert.equal(x.state.jackpotUntil, 4);
  assert.equal(ugoCritChance(0.15, x.state), 0.25);
  let s = beginUgoTurn(x.state, 90, 100, 1000, rng()).state;
  assert.equal(ugoPhase(s), "jackpot");
  s = beginUgoTurn(s, 90, 100, 1000, rng()).state;
  assert.equal(ugoPhase(s), "rest");
  s = rollUgoDie(s, 90, 100, rng(0.99)).state;
  assert.equal(s.charge, 0);
  assert.equal(s.luck, 70);
  s = beginUgoTurn(s, 90, 100, 1000, rng()).state;
  assert.equal(ugoPhase(s), "normal");
  assert.equal(s.attackBonus, 30);
  assert.equal(rollUgoDie(s, 90, 100, rng(0.99)).state.charge, 1);
});
test("regen90 include fonti nemiche, floor, cap, esclusioni e KO", () => {
  const s = { ...start(), jackpotUntil: 2 };
  for (const src of ["enemy", "enemy-reflect", "enemy-dot"] as const) {
    const x = recoverUgoDamage(s, 50, 27, 100, 1000, src);
    assert.equal(x.healed, 20);
    assert.equal(x.playerHp, 47);
  }
  assert.equal(recoverUgoDamage(s, 50, 27, 100, 1000, "self").healed, 0);
  assert.equal(recoverUgoDamage(s, 50, 0, 100, 1000, "enemy").healed, 0);
  assert.equal(recoverUgoDamage(s, 50, 27, 100, 0, "enemy").healed, 0);
  assert.equal(recoverUgoDamage(s, 50, 49, 100, 1000, "enemy").healed, 0);
});
const eligible = () => ({ ...start(), luck: 60, negatives: 2, failedSlots: 1 });

test("Ultima automatica richiede HP validi superiori al costo arrotondato", () => {
  for (const [hp, max] of [[41, 100], [40, 99], [1, 1], [100, 100]]) {
    assert.equal(canAutoUltima(eligible(), hp, max), true);
  }
  for (const [hp, max] of [[0, 100], [-1, 100], [40, 100], [39, 99], [101, 100], [1, 0], [1, -1], [NaN, 100], [100, Infinity]]) {
    assert.equal(canAutoUltima(eligible(), hp, max), false);
  }
  for (const state of [
    { ...eligible(), luck: 59 },
    { ...eligible(), negatives: 1 },
    { ...eligible(), failedSlots: 0 },
    { ...eligible(), used: true },
    markUgoAction(eligible()),
  ]) assert.equal(canAutoUltima(state, 100, 100), false);
});

test("Ultima automatica non consuma azioni e conserva esiti e probabilità della moneta", () => {
  const state = eligible();
  assert.ok(canAutoUltima(state, 41, 100));
  const heads = useUltima(state, 41, 100, rng(0.499999));
  assert.equal(heads.heads, true);
  assert.equal(heads.cost, 40);
  assert.equal(heads.playerHp, 81);
  assert.equal(heads.state.acted, false);
  assert.equal(canAutoUltima(heads.state, heads.playerHp, 100), false);
  const tails = useUltima(state, 41, 100, rng(0.5));
  assert.equal(tails.heads, false);
  assert.equal(tails.playerHp, 41);
  assert.equal(tails.state.curse, true);
  assert.equal(tails.state.acted, false);
});
test("Ultima requisiti attuali, prima azione e nessun RNG su uso invalido", () => {
  assert.ok(canUseUltima(eligible()));
  for (const s of [
    { ...eligible(), luck: 59 },
    { ...eligible(), negatives: 1 },
    { ...eligible(), failedSlots: 0 },
    { ...eligible(), used: true },
    markUgoAction(eligible()),
  ]) {
    assert.equal(canUseUltima(s), false);
    assert.equal(
      useUltima(s, 100, 100, () => {
        throw Error("invalid RNG");
      }).activated,
      false,
    );
  }
});
test("Testa sostituisce fasi e costa40 prima cura80, resetcarica conservaaccumuli", () => {
  const s = {
    ...eligible(),
    domainUntil: 2,
    pairUntil: 2,
    charge: 1,
    attackBonus: 66,
  };
  const x = useUltima(s, 60, 100, rng(0.49));
  assert.equal(x.heads, true);
  assert.equal(x.playerHp, 100);
  assert.equal(x.cost, 40);
  assert.equal(x.healed, 80);
  assert.equal(x.state.domainUntil, 0);
  assert.equal(x.state.pairUntil, 0);
  assert.equal(x.state.charge, 0);
  assert.equal(x.state.attackBonus, 66);
  assert.equal(x.state.luck, 60);
  assert.equal(x.state.deathAt, 3);
  assert.equal(x.state.jackpotUntil, 2);
  assert.ok(x.state.used);
});
test("Testa costo letale precede cura, anche al40 esatto", () => {
  for (const hp of [1, 40]) {
    const x = useUltima(eligible(), hp, 100, rng(0));
    assert.equal(x.playerHp, 0);
    assert.equal(x.healed, 0);
    assert.equal(x.state.jackpotUntil, 0);
    assert.ok(x.lethal);
  }
});
test("Testa timeout inizio terzo turno prima di qualsiasi cura o slot", () => {
  const x = useUltima(eligible(), 100, 100, rng(0));
  const second = beginUgoTurn(x.state, 100, 100, 1000, rng());
  assert.equal(second.lethal, false);
  const third = beginUgoTurn(second.state, 100, 100, 1000, () => {
    throw Error("timeout no RNG");
  });
  assert.equal(third.lethal, true);
  assert.equal(third.playerHp, 0);
});
test("Croce non danneggia HP e conserva fasi, penalità prima dado", () => {
  const s = { ...eligible(), domainUntil: 2, charge: 1 };
  const x = useUltima(s, 55, 100, rng(0.5));
  assert.equal(x.heads, false);
  assert.equal(x.playerHp, 55);
  assert.equal(x.state.luck, 20);
  assert.equal(x.state.domainUntil, 2);
  assert.equal(x.state.charge, 0);
  assert.ok(x.state.curse);
  assert.ok(x.state.used);
  assert.ok(Math.abs(ugoStats(base, x.state).defense - 105) < 1e-9);
});
test("moltiplicazione statistiche include accumulo, jackpot e dado senza retrobonus", () => {
  const s = { ...start(), attackBonus: 30, jackpotUntil: 2 };
  const x = rollUgoDie(s, 100, 100, rng(0.49));
  assert.equal(x.state.die!.face, 6);
  assert.equal(ugoStats(base, x.state).attack, 294);
  assert.equal(ugoStats(base, x.state).defense, 175);
  assert.equal(ugoCritChance(0.95, x.state), 1);
});

test("ultimo colpo assegna accumuli ma non cura dopo vittoria", () => {
  const x = recordUgoHit(start(), true, 40, 100, 0);
  assert.equal(x.state.attackBonus, 3);
  assert.equal(x.state.luck, 6);
  assert.equal(x.playerHp, 40);
});
