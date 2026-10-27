import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CharacterPassivesPanel from '../components/CharacterPassivesPanel';
import { characterPassives } from '../lib/data/passives';
import { CARDS } from '../lib/data/cards';
import { createMichelePassives } from '../lib/game/michele-passives';

test('tutte le carte hanno una sezione; soltanto Michele ha le tre passive approvate', () => {
  assert.deepEqual(characterPassives('Michele Castaldo').map(p => p.name), ['Il Terzo', 'Fondatore', 'Super Saiyan 3']);
  for (const card of CARDS.filter(c => c.name !== 'Michele Castaldo')) {
    assert.deepEqual(characterPassives(card.name), []);
    const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: card.name }));
    assert.match(html, /Passive/); assert.match(html, /non sono ancora state definite/);
    assert.doesNotMatch(html, /Il Terzo|Super Saiyan 3/);
  }
});

test('scheda consultabile: tutte le regole visibili e separate, senza dettagli da espandere', () => {
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele Castaldo' }));
  assert.equal((html.match(/<article/g) ?? []).length, 3);
  for (const label of ['Effetto', 'Condizioni', 'Limiti']) assert.equal((html.match(new RegExp(`<dt>${label}</dt>`, 'g')) ?? []).length, 3);
  assert.doesNotMatch(html, /<details|hidden=/);
  for (const rule of ['63%', '66%', '33%', '1 HP', 'Scudo', 'arrotond', '5 secondi', 'riflessi']) assert.ok(html.includes(rule), rule);
  assert.match(html, /Passiva iniziale/); assert.match(html, /Trasformazione/);
});

test('stato live: il nuovo pannello conserva contatore, Fondatore consumata e forma attiva', () => {
  const state = { ...createMichelePassives('Michele Castaldo')!, attacks: 2, founderUsed: true, form: 'ssj3' as const };
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele Castaldo', state, context: 'battle' }));
  assert.match(html, /Prossimo colpo \+33%/); assert.match(html, /Consumata/); assert.match(html, /Attiva/);
});
