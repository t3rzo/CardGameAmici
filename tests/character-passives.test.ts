import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CharacterPassivesPanel, { StepanPassivesProgress } from '../components/CharacterPassivesPanel';
import { characterPassives } from '../lib/data/passives';
import { CARDS } from '../lib/data/cards';
import { createMicheleBrunoPassives } from '../lib/game/michele-bruno-passives';
import { createMichelePassives } from '../lib/game/michele-passives';
import {createRosterPassives,resolveRosterAttack} from '../lib/game/roster-passives';

test('catalogo: tutte le carte hanno passive esplicite senza ereditare il kit Michele', () => {
  assert.deepEqual(characterPassives('Michele Castaldo').map(p => p.name), ['Il Terzo', 'Fondatore', 'Super Saiyan 3']);
  assert.deepEqual(characterPassives('Michele e Bruno').map(p => p.name), ['Leggera Brezza Amichevole', 'Compiti da svolgere']);
  for (const card of CARDS.filter(c => !['Michele Castaldo', 'Michele e Bruno', 'Stepan e Cesarini', 'Antonio Marino', 'Ugo e Cesarini'].includes(c.name))) {
    assert.equal(characterPassives(card.name).length, 2);
    const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: card.name }));
    assert.match(html, /Passive/); assert.doesNotMatch(html, /non sono ancora state definite/);
    assert.doesNotMatch(html, /Il Terzo|Super Saiyan 3/);
  }
});
test('new roster live progress updates from encounter state and never leaks into collection descriptions',()=>{
 const state=resolveRosterAttack(createRosterPassives('Ugo Verola'),20,100,1000,300).state;
 const live=renderToStaticMarkup(createElement(CharacterPassivesPanel,{name:'Ugo Verola',rosterState:state,context:'battle'}));
 assert.match(live,/1\/4 cariche · ATK \+6%/);
 const catalog=renderToStaticMarkup(createElement(CharacterPassivesPanel,{name:'Ugo Verola',rosterState:state}));
 assert.doesNotMatch(catalog,/1\/4 cariche/);assert.match(catalog,/Passiva automatica/);
});

test('scheda consultabile: tutte le regole visibili e separate, senza dettagli da espandere', () => {
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele Castaldo' }));
  assert.equal((html.match(/<article/g) ?? []).length, 3);
  for (const label of ['Effetto', 'Condizioni', 'Limiti']) assert.equal((html.match(new RegExp(`<dt>${label}</dt>`, 'g')) ?? []).length, 3);
  assert.doesNotMatch(html, /<details|hidden=/);
  for (const rule of ['63%', '66%', '33%', '1 HP', 'attacchi normali', 'arrotond', '5 secondi', 'riflessi']) assert.ok(html.includes(rule), rule);
  assert.doesNotMatch(html, /Furia|Scudo|Rapidità|abilità offensive/,'Michele no longer offers active-skill commands');
  assert.match(html, /Passiva iniziale/); assert.match(html, /Trasformazione/);
});

test('stato live: il nuovo pannello conserva contatore, Fondatore consumata e forma attiva', () => {
  const state = { ...createMichelePassives('Michele Castaldo')!, attacks: 2, founderUsed: true, form: 'ssj3' as const };
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele Castaldo', state, context: 'battle' }));
  assert.match(html, /Prossimo colpo \+33%/); assert.match(html, /Consumata/); assert.match(html, /Attiva/);
});


test('duo: due regole complete, visibili nella stessa scheda condivisa', () => {
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele e Bruno' }));
  assert.equal((html.match(/<article/g) ?? []).length, 2);
  for (const rule of ['Leggera Brezza Amichevole', 'Compiti da svolgere', '40%', '10%', '20%', 'tre attacchi normali', 'riflessi']) assert.ok(html.includes(rule), rule);
  assert.doesNotMatch(html, /Il Terzo|Fondatore|Super Saiyan|<details|hidden=/);
});

test('duo live: progressi e cura pendente, poi premio attivo; catalogo senza stato temporaneo', () => {
  const state = { ...createMicheleBrunoPassives('Michele e Bruno')!, normalAttacks: 1, activeSkills: 1, pendingHeal: 8 };
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele e Bruno', duoState: state, context: 'battle' }));
  assert.match(html, /Recupero al prossimo turno: 8 HP/);
  assert.match(html, /Attacchi normali 1\/3/); assert.doesNotMatch(html, /Abilità attive/);
  const done = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele e Bruno', duoState: { ...state, activeSkills: 2, completed: true }, context: 'battle' }));
  assert.match(done, /Completati · ATT \+20% · DIF \+20%/);
  assert.match(done, /data-active="true"/);
  const catalog = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Michele e Bruno', duoState: state }));
  assert.doesNotMatch(catalog, /Recupero al prossimo turno: 8 HP|Abilità attive 1\/2/);
});


test('Stepan e Cesarini: due passive complete e nessuna eredità dai Michele', () => {
  assert.deepEqual(characterPassives('Stepan e Cesarini').map(p => p.name), ['Rimpatriata', 'Combinazione inaspettata']);
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Stepan e Cesarini' }));
  assert.equal((html.match(/<article/g) ?? []).length, 2);
  for (const rule of ['50%', '30%', '15%', 'critici', 'riflessi', 'doppio KO']) assert.ok(html.includes(rule), rule);
  assert.doesNotMatch(html, /<details|hidden=|Fondatore|Super Saiyan|Compiti da svolgere/);
});

test('Stepan live: confusione 0/3…3/3, Rimpatriata disponibile/usata e catalogo senza stato live', () => {
  const state = { attacks: 2, reunionUsed: false };
  const live = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Stepan e Cesarini', stepanState: state, context: 'battle' }));
  assert.match(live, /Attacchi confusi: 2\/3/); assert.match(live, /Disponibile/);
  const done = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Stepan e Cesarini', stepanState: { attacks: 3, reunionUsed: true }, context: 'battle' }));
  assert.match(done, /Conclusa/); assert.match(done, /Usata/);
  const catalog = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Stepan e Cesarini', stepanState: state }));
  assert.doesNotMatch(catalog, /Attacchi confusi: 2\/3|Disponibile/);
  for (const attacks of [0, 1, 2, 3]) {
    const hud = renderToStaticMarkup(createElement(StepanPassivesProgress, { state: { attacks, reunionUsed: attacks === 3 } }));
    assert.match(hud, new RegExp(`Attacchi confusi: ${attacks}/3`));
    assert.match(hud, attacks < 3 ? /\+50% danni · 15% autodanno/ : /Conclusa/);
    assert.match(hud, attacks < 3 ? /Disponibile/ : /Usata/);
    assert.match(hud, /role="status"/);
  }
});

test('Antonio: due passive complete nel pannello condiviso e stati live esclusi dal catalogo', () => {
  assert.deepEqual(characterPassives('Antonio Marino').map(p=>p.name), ['Popolano di Casoria', 'Rinforzi canini']);
  const state = { skillStep: 1 as const, reinforcements: 'active' as const, turnsRemaining: 1, reinforcedTurn: true, rapidityPending: false, bleedReady: false, bleedTurns: 2 };
  const html = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Antonio Marino' }));
  for (const text of ['15%', '30%', '45%', '60%', '10%', '5%', '15 HP', 'tre turni', 'Rapidità', '3 secondi', 'doppio KO']) assert.ok(html.includes(text), text);
  assert.equal((html.match(/<article/g) ?? []).length, 2);
  assert.doesNotMatch(html, /<details|hidden=|Fondatore|Super Saiyan/);
  const live = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Antonio Marino', antonioState: state, context: 'battle' }));
  assert.match(live, /Prossimo attacco normale: ATK \+30%/); assert.match(live, /1 turno/);
  const catalog = renderToStaticMarkup(createElement(CharacterPassivesPanel, { name: 'Antonio Marino', antonioState: state }));
  assert.doesNotMatch(catalog, /Prossimo attacco normale: ATK/);
});
