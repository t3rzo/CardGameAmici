import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCard } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { ZONES } from '../lib/data/zones';
import {
  applyPotionHeal,
  calcDamage,
  nextZone,
  pickEnemy,
  playerBattleStats,
  resolveBattleZone,
  resolveDefeat,
  resolveVictory,
  xpToReach,
} from '../lib/game/battle';
import { DEFAULT_SAVE } from '../lib/types';
import { createGameStore } from '../lib/game/store';
import { SAVE_KEY } from '../lib/storage';
import { FakeStorage } from './fakeStorage';

test('calcDamage: minimo 3, critico x1.5', () => {
  assert.deepEqual(calcDamage(1, 100, () => 0.99), { dmg: 3, isCrit: false });
  assert.deepEqual(calcDamage(100, 0, () => 0.99), { dmg: 100, isCrit: false });
  assert.deepEqual(calcDamage(100, 0, () => 0.05), { dmg: 150, isCrit: true });
});

test('Colpo Critico: forza il critico anche con RNG sfavorevole, senza raddoppiare il bonus naturale', () => {
  assert.deepEqual(calcDamage(100, 0, () => .99, true), { dmg: 150, isCrit: true });
  assert.deepEqual(calcDamage(100, 0, () => .05, true), { dmg: 150, isCrit: true });
  assert.deepEqual(calcDamage(100, 0, () => .99, false), { dmg: 100, isCrit: false });
});

test('Colpo Critico: stessa formula, arrotondamento finale e minimo del critico naturale', () => {
  for (const [attack, defense] of [[19, 5], [69, 8], [1, 100]]) {
    assert.deepEqual(calcDamage(attack, defense, () => .99, true), calcDamage(attack, defense, () => 0));
  }
  assert.equal(calcDamage(69, 8, () => .99, true).dmg, 96);
});

test('playerBattleStats: statistiche canoniche, vita moltiplicata, riserva se la carta manca', () => {
  const card = findCard('Michele Castaldo');
  assert.ok(card);
  assert.deepEqual(playerBattleStats(card), { ...card.stats, health: card.stats.health * 5, critChance: .1 });
  assert.deepEqual(playerBattleStats(undefined), { attack: 20, health: 100, defense: 15, speed: 15, critChance: .1 });
});

test('pickEnemy: usa il pool della zona, altrimenti tutti i nemici; livello minimo della zona', () => {
  const foresta = ZONES[0];
  const inForesta = pickEnemy(foresta, sequence(.99, 0));
  assert.equal(inForesta.nome, 'Mario Postongino');
  assert.equal(pickEnemy(foresta, sequence(0)).nome, 'Matteo Iazzetta');
  assert.ok(inForesta.lvl >= foresta.livelloMin);
  const unknownPool = { ...foresta, enemyPool: ['Nemico inesistente'], livelloMin: 20 };
  const fallback = pickEnemy(unknownPool, sequence(.99, 0));
  assert.deepEqual(fallback, { ...ENEMIES[0], lvl: 20 });
});

test('B7: tutti i pool corrispondono al catalogo; la Torre sceglie solo i propri nemici senza alterarli', () => {
  for (const zone of ZONES) {
    for (const name of zone.enemyPool) {
      assert.ok(ENEMIES.some((enemy) => enemy.nome === name), `${zone.id}: ${name}`);
    }
  }
  const torre = ZONES.find((zone) => zone.id === 'torre');
  assert.ok(torre);
  assert.deepEqual(torre.enemyPool, ['Bruno il Pinguino', 'Umberto il Dio']);
  const bruno = ENEMIES.find((enemy) => enemy.nome === 'Bruno il Pinguino');
  const umberto = ENEMIES.find((enemy) => enemy.nome === 'Umberto il Dio');
  assert.ok(bruno);
  assert.ok(umberto);
  assert.deepEqual(pickEnemy(torre, sequence(.5, 0)), bruno);
  assert.deepEqual(pickEnemy(torre, sequence(.5, .499)), bruno);
  assert.deepEqual(pickEnemy(torre, sequence(.5, .5)), umberto);
  assert.deepEqual(pickEnemy(torre, sequence(.5, .999)), umberto);
});

test('resolveVictory: livello sale esattamente alla soglia e il resto di XP si conserva', () => {
  const enemy = ENEMIES[0]; // xpDrop 20
  const edge = resolveVictory({ ...DEFAULT_SAVE, xp: xpToReach(2) - 20 }, enemy, 1, () => 0.99);
  assert.equal(edge.levelUp, true);
  assert.equal(edge.save.level, 2);
  assert.equal(edge.save.xp, 0);
  const below = resolveVictory({ ...DEFAULT_SAVE, xp: xpToReach(2) - 21 }, enemy, 1, () => 0.99);
  assert.equal(below.levelUp, false);
  assert.equal(below.save.xp, xpToReach(2) - 1);
});

test('resolveVictory: ricompensa Fragment dentro l\'intervallo e drop deterministici', () => {
  const enemy = ENEMIES[0]; // ff 5..12
  assert.equal(resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0).ffGain, 5);
  assert.equal(resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0.999).ffGain, 12);
  assert.equal(resolveVictory(DEFAULT_SAVE, enemy, 2, () => 0).ffGain, 10);
  const lucky = resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0);
  assert.equal(lucky.potion, true);
  assert.ok(lucky.drop);
  const unlucky = resolveVictory(DEFAULT_SAVE, enemy, 1, () => 0.99);
  assert.equal(unlucky.potion, false);
  assert.equal(unlucky.drop, undefined);
});

test('resolveDefeat: perde il 10% di XP senza scendere sotto zero', () => {
  assert.deepEqual(resolveDefeat({ ...DEFAULT_SAVE, xp: 95 }), { save: { ...DEFAULT_SAVE, xp: 86 }, lostXp: 9 });
  assert.equal(resolveDefeat(DEFAULT_SAVE).save.xp, 0);
});

test('nextZone: sblocco per livello', () => {
  assert.equal(nextZone(1, 'foresta'), null);
  assert.equal(nextZone(5, 'foresta')?.id, 'città');
  assert.equal(nextZone(8, 'città')?.id, 'torre');
  assert.equal(nextZone(8, 'torre'), null);
});

test('B9: accesso alle zone ai livelli di confine', () => {
  for (const [id, level, expected] of [
    ['foresta', 1, true], ['città', 1, false],
    ['città', 4, false], ['città', 5, true],
    ['torre', 1, false], ['torre', 7, false], ['torre', 8, true],
  ] as const) {
    const access = resolveBattleZone(id, level);
    assert.equal(access.zone.id, id);
    assert.equal(access.zone, ZONES.find(zone => zone.id === id));
    assert.equal(access.allowed, expected, `${id}, livello${level}`);
  }
  for (const zone of ZONES) assert.equal(resolveBattleZone(zone.id, zone.livelloMin).allowed, true);
});

test('B9: ID assente o ignoto mantiene la Foresta canonica', () => {
  for (const id of [undefined, '', 'inesistente']) {
    const access = resolveBattleZone(id, 1);
    assert.equal(access.zone, ZONES[0]);
    assert.equal(access.allowed, true);
  }
});

test('B9: ID Città da URL e catalogo senza mutazioni', () => {
  const before = JSON.stringify(ZONES);
  const id = new URL('http://qa.invalid/battle?zone=citt%C3%A0').searchParams.get('zone') ?? undefined;
  assert.equal(resolveBattleZone(id, 4).allowed, false);
  assert.equal(resolveBattleZone(id, 5).zone.id, 'città');
  assert.equal(resolveBattleZone(id, 5).allowed, true);
  assert.equal(JSON.stringify(ZONES), before);
});


function sequence(...values: number[]): () => number {
  let index = 0;
  return () => {
    assert.ok(index < values.length, 'estrazione RNG inattesa');
    return values[index++];
  };
}

const bossCases = [
  ['foresta', 'Matteo Iazzetta', 'Mario Postongino'],
  ['città', 'Cesarini Shadow', 'Matteo Iazzetta'],
  ['torre', 'Stepan il Guerriero', 'Bruno il Pinguino'],
] as const;

test('B10 boss: identità per zona e catalogo canonico', () => {
  assert.deepEqual(ZONES.map(z => [z.id, z.boss]), [
    ['foresta', 'Matteo Iazzetta'], ['città', 'Cesarini Shadow'], ['torre', 'Stepan il Guerriero'],
    ['lungomare', 'Stepan Il Parthenopeo'], ['trono', 'Pinguino (Posa Akainu)'],
  ]);
  for (const zone of ZONES) assert.ok(ENEMIES.some(enemy => enemy.nome === zone.boss));
});

test('B10 boss: soglia 5 per cento e ramo normale', () => {
  for (const [id, boss, normal] of bossCases) {
    const zone = ZONES.find(z => z.id === id)!;
    for (const value of [0, .049999999]) assert.equal(pickEnemy(zone, sequence(value)).nome, boss, `${id}: ${value}`);
    for (const value of [.05, .999999999]) assert.equal(pickEnemy(zone, sequence(value, 0)).nome, normal, `${id}: ${value}`);
  }
});

test('B10 boss: Matteo normale in Città e normali Torre preservati', () => {
  const citta = ZONES[1];
  const torre = ZONES[2];
  assert.equal(pickEnemy(citta, sequence(.5, 0)).nome, 'Matteo Iazzetta');
  assert.equal(pickEnemy(torre, sequence(.5, 0)).nome, 'Bruno il Pinguino');
  assert.equal(pickEnemy(torre, sequence(.5, .499999999)).nome, 'Bruno il Pinguino');
  assert.equal(pickEnemy(torre, sequence(.5, .5)).nome, 'Umberto il Dio');
  assert.equal(pickEnemy(torre, sequence(.5, .999999999)).nome, 'Umberto il Dio');
});

test('B10 boss: peso indipendente dal numero di normali', () => {
  const torre = ZONES[2];
  const singleNormal = { ...torre, enemyPool: ['Bruno il Pinguino'] };
  for (const zone of [torre, singleNormal]) {
    assert.equal(pickEnemy(zone, sequence(.049999999)).nome, 'Stepan il Guerriero');
    assert.equal(pickEnemy(zone, sequence(.05, 0)).nome, 'Bruno il Pinguino');
  }
  assert.equal(pickEnemy(singleNormal, sequence(.05, .999999999)).nome, 'Bruno il Pinguino');
});

test('B10 boss: nessun boss configurato o boss inesistente', () => {
  for (const boss of [undefined, 'Nemico inesistente']) {
    const zone = { ...ZONES[2], boss };
    assert.equal(pickEnemy(zone, sequence(0)).nome, 'Bruno il Pinguino');
    assert.equal(pickEnemy(zone, sequence(.999999999)).nome, 'Umberto il Dio');
    assert.deepEqual(pickEnemy({ ...zone, enemyPool: [] }, sequence(0)), { ...ENEMIES[0], lvl: 8 });
  }
});

test('B10 boss: fallback normale esclude il boss e conserva il livello minimo', () => {
  const zone = { ...ZONES[0], enemyPool: ['Nemico inesistente'], livelloMin: 20 };
  const first = pickEnemy(zone, sequence(.5, 0));
  const last = pickEnemy(zone, sequence(.5, .999999999));
  const boss = pickEnemy(zone, sequence(0));
  assert.deepEqual(first, { ...ENEMIES[0], lvl: 20 });
  assert.deepEqual(last, { ...ENEMIES.at(-1)!, lvl: 20 });
  assert.deepEqual(boss, { ...ENEMIES[1], lvl: 20 });
  // Anche la porzione del fallback dove si trovava Matteo deve restare normale.
  assert.equal(pickEnemy(zone, sequence(.5, .2)).nome, 'Cesarini Shadow');
});

test('B10 boss: ripetizioni illimitate e cataloghi immutati', () => {
  const before = structuredClone({ zones: ZONES, enemies: ENEMIES });
  for (const [id, name] of bossCases) {
    const zone = ZONES.find(z => z.id === id)!;
    const expected = ENEMIES.find(e => e.nome === name)!;
    for (let i = 0; i < 3; i++) {
      const picked = pickEnemy(zone, sequence(.01));
      assert.deepEqual(picked, expected);
      assert.notEqual(picked, expected, "l'incontro non è il record del catalogo");
    }
  }
  assert.deepEqual({ zones: ZONES, enemies: ENEMIES }, before);
});

test('B10 boss: la selezione non modifica il salvataggio', () => {
  const storage = new FakeStorage();
  createGameStore(storage, { clock: () => 1800000000000 });
  const before = storage.getItem(SAVE_KEY);
  let writes = 0;
  storage.failSet = () => { writes++; return false; };
  for (const zone of ZONES) {
    pickEnemy(zone, sequence(.01));
    pickEnemy(zone, sequence(.99, .99));
  }
  assert.equal(writes, 0);
  assert.equal(storage.getItem(SAVE_KEY), before);
});

test('B16: resolveVictory supporta passaggi di livello multipli in una sola vittoria', () => {
  const enemy = { ...ENEMIES[0], xpDrop: 600 };
  const result = resolveVictory({ ...DEFAULT_SAVE, level: 1, xp: 0 }, enemy, 1, () => 0.99);
  assert.equal(result.levelUp, true);
  assert.equal(result.save.level, 3);
  assert.equal(result.save.xp, 100); // 600 - 200 (lv2) - 300 (lv3) = 100
});

test('B10 pozioni: applyPotionHeal cura fino al massimo senza superare maxHp', () => {
  assert.deepEqual(applyPotionHeal(50, 200), { hp: 120, healed: 70 });
  assert.deepEqual(applyPotionHeal(180, 200), { hp: 200, healed: 20 });
  assert.deepEqual(applyPotionHeal(200, 200), { hp: 200, healed: 0 });
  assert.deepEqual(applyPotionHeal(0, 200), { hp: 0, healed: 0 });
});
