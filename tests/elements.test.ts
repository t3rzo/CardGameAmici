import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARDS } from '../lib/data/cards';
import { ENEMIES, TRAINING_ENEMY } from '../lib/data/enemies';
import {
  CARD_ELEMENTS,
  ELEMENT_IDS,
  ELEMENT_META,
  ENEMY_ELEMENTS,
  getCardElement,
  getElementAdvantage,
  getEnemyElement,
  type ElementId,
} from '../lib/data/elements';
import { ElementSigil } from '../components/redesign/ElementSigil';

test('Tutte le 25 carte del catalogo e tutti i nemici sono mappati a una delle 4 Essenze Amici', () => {
  assert.equal(CARDS.length, 25);
  assert.equal(ELEMENT_IDS.length, 4);

  const counts: Record<ElementId, number> = { caos: 0, brezza: 0, estro: 0, assoluto: 0 };
  for (const card of CARDS) {
    assert.ok(Object.hasOwn(CARD_ELEMENTS, card.name), `Essenza mancante per carta ${card.name}`);
    const el = getCardElement(card.name);
    assert.ok(ELEMENT_IDS.includes(el), `Essenza non valida ${el} per ${card.name}`);
    counts[el] += 1;
  }

  // Distribuzione equilibrata sul triangolo + anomalie Assoluto
  assert.ok(counts.caos >= 6);
  assert.ok(counts.brezza >= 6);
  assert.ok(counts.estro >= 6);
  assert.ok(counts.assoluto >= 2);
  assert.equal(counts.caos + counts.brezza + counts.estro + counts.assoluto, 25);

  // Tutti i nemici PvE + Avversario di prova
  for (const enemy of [...ENEMIES, TRAINING_ENEMY]) {
    assert.ok(Object.hasOwn(ENEMY_ELEMENTS, enemy.nome), `Essenza mancante per nemico ${enemy.nome}`);
    const el = getEnemyElement(enemy.nome);
    assert.ok(ELEMENT_IDS.includes(el));
  }

  // Lookup case-insensitive e supporto PvP (carta giocatore come avversario)
  assert.equal(getCardElement('  marco manna '), getCardElement('Marco Manna'));
  assert.equal(getEnemyElement('Michele Castaldo'), getCardElement('Michele Castaldo'));
});

test('Triangolo delle Essenze: caos > brezza > estro > caos (+25% dmg, +35% Rottura; -15% svantaggio; assoluto +15% vs tutti e neutro in difesa)', () => {
  // Vantaggi triangolari
  const pairs: readonly [ElementId, ElementId][] = [
    ['caos', 'brezza'],
    ['brezza', 'estro'],
    ['estro', 'caos'],
  ];
  for (const [atk, def] of pairs) {
    const adv = getElementAdvantage(atk, def);
    assert.equal(adv.tier, 'advantage');
    assert.equal(adv.damageMult, 1.25);
    assert.equal(adv.postureBreakMult, 1.35);
    assert.equal(adv.isAdvantage, true);
    assert.equal(adv.isDisadvantage, false);

    const dis = getElementAdvantage(def, atk);
    assert.equal(dis.tier, 'disadvantage');
    assert.equal(dis.damageMult, 0.85);
    assert.equal(dis.isAdvantage, false);
    assert.equal(dis.isDisadvantage, true);
  }

  // Stesso elemento: neutro
  for (const el of ['caos', 'brezza', 'estro'] as const) {
    const same = getElementAdvantage(el, el);
    assert.equal(same.tier, 'neutral');
    assert.equal(same.damageMult, 1);
    assert.equal(same.postureBreakMult, 1);
  }

  // Assoluto: +15% contro tutti, subisce neutro da tutti gli elementi del triangolo
  for (const def of ELEMENT_IDS) {
    const apexAtk = getElementAdvantage('assoluto', def);
    assert.equal(apexAtk.tier, 'apex');
    assert.equal(apexAtk.damageMult, 1.15);
    assert.equal(apexAtk.isAdvantage, true);
  }
  for (const atk of ['caos', 'brezza', 'estro'] as const) {
    const vsApex = getElementAdvantage(atk, 'assoluto');
    assert.equal(vsApex.tier, 'neutral');
    assert.equal(vsApex.damageMult, 1);
    assert.equal(vsApex.postureBreakMult, 1);
  }
});

test('ELEMENT_META ed ElementSigil renderizzano 4 sigilli SVG originali senza emoji e senza la parola vietata', () => {
  for (const el of ELEMENT_IDS) {
    const meta = ELEMENT_META[el];
    assert.ok(meta.label.length > 0);
    assert.ok(meta.color.startsWith('#'));
    assert.equal(/partita/i.test(meta.description), false);

    const html = renderToStaticMarkup(createElement(ElementSigil, { element: el, size: 'md', showLabel: true }));
    assert.ok(html.includes('<svg'), `ElementSigil(${el}) deve renderizzare un SVG`);
    assert.ok(html.includes(meta.label), `ElementSigil(${el}) con showLabel deve mostrare ${meta.label}`);
    // Nessun emoji generico Unicode
    assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(html), false, `ElementSigil(${el}) non deve contenere emoji`);
  }

  // Verifica tutte le taglie supportate
  for (const size of ['xs', 'sm', 'md', 'lg'] as const) {
    const html = renderToStaticMarkup(createElement(ElementSigil, { element: 'caos', size }));
    assert.ok(html.includes(`amici-element-sigil--${size}`));
  }
});
