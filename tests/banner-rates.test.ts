import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { bannerRates } from '../lib/game/banner-rates';
import { CARDS } from '../lib/data/cards';
import { RARITIES, RARITY_WEIGHTS } from '../lib/rarity';
import BannerCharacters from '../components/redesign/BannerCharacters';

test('rate del banner: tutte le carte, totale100%, stessa distribuzione del gacha', () => {
  const rows = bannerRates();
  assert.equal(rows.length, CARDS.length);
  assert.ok(Math.abs(rows.reduce((sum, r) => sum + r.percentage, 0) - 100) < 1e-10);
  const total = RARITIES.reduce((sum, r) => sum + RARITY_WEIGHTS[r], 0);
  for (const rarity of RARITIES) {
    const pool = rows.filter(r => r.card.rarity === rarity);
    assert.ok(Math.abs(pool.reduce((sum, r) => sum + r.percentage, 0) - RARITY_WEIGHTS[rarity] / total * 100) < 1e-10);
  }
});

test('cataloghi incompleti: il display rispetta il ripiego sulle rarità inferiori', () => {
  const only = { ...CARDS[0], name: 'Fixture', rarity: 'comune' as const };
  assert.deepEqual(bannerRates([only]).map(r => r.percentage), [100]);
  assert.deepEqual(bannerRates([]), []);
});

test('tutti i personaggi nel banner aprono la scheda completa, anche senza possesso', () => {
  const html = renderToStaticMarkup(createElement(BannerCharacters));
  for (const card of CARDS) assert.ok(html.includes(`/gallery?author=${encodeURIComponent(card.name)}`), card.name);
  assert.match(html, /Controlla rate personaggi/);
  assert.match(html, /prime nove/); assert.match(html, /decima/);
  assert.match(html, /Cerca un personaggio nel banner/);
});
