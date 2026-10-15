import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { pickCard, pullOne, pullTen, rollRarity } from '../lib/game/gacha';
import { RARITIES, RARITY_WEIGHTS, rarityRank, type Rarity } from '../lib/rarity';

test('rollRarity: gli estremi di rng danno la prima e l\'ultima rarità', () => {
  assert.equal(rollRarity(() => 0), 'comune');
  assert.equal(rollRarity(() => 0.9999999), 'segreto');
});

test('rollRarity: i confini cumulativi dei pesi sono rispettati', () => {
  const total = RARITIES.reduce((s, r) => s + RARITY_WEIGHTS[r], 0);
  // 50 su 102.5: sotto la soglia è comune, sopra è non-comune
  assert.equal(rollRarity(() => 49.99 / total), 'comune');
  assert.equal(rollRarity(() => 50.01 / total), 'non-comune');
});

test('rollRarity: pesi nulli o negativi sono rifiutati', () => {
  const zero = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>;
  assert.throws(() => rollRarity(() => 0.5, zero));
});

test('rollRarity: una rarità con peso 0 non esce mai', () => {
  const noSecret = { ...RARITY_WEIGHTS, segreto: 0 };
  assert.notEqual(rollRarity(() => 0.9999999, noSecret), 'segreto');
});

test('ogni rarità ha almeno una carta', () => {
  for (const r of RARITIES) assert.ok(CARDS.some((c) => c.rarity === r), `nessuna carta ${r}`);
});

test('pickCard scala verso rarità inferiori se il pool è vuoto, e lancia se non c\'è nulla', () => {
  const only = CARDS.filter((c) => c.rarity === 'comune');
  assert.equal(pickCard('mitico', () => 0, only).rarity, 'comune');
  assert.throws(() => pickCard('comune', () => 0, []));
});

test('pullTen: 10 carte, l\'ultima è sempre Raro o superiore', () => {
  for (let i = 0; i < 200; i++) {
    const cards = pullTen();
    assert.equal(cards.length, 10);
    assert.ok(rarityRank(cards[9].rarity) >= rarityRank('raro'));
  }
});

test('pullTen con rng fisso: prime 9 comuni, ultima la prima delle garantite', () => {
  const cards = pullTen(() => 0);
  assert.ok(cards.slice(0, 9).every((c) => c.rarity === 'comune'));
  assert.equal(cards[9].rarity, 'raro');
});

test('pullOne restituisce una carta esistente', () => {
  assert.ok(CARDS.includes(pullOne()));
});
