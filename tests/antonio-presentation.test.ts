import assert from 'node:assert/strict';
import { test } from 'node:test';
import React, { createElement } from 'react';
// Il runner tsx usa JSX classico per SafeImg; Next usa il runtime automatico.
Object.assign(globalThis, { React });
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, statSync } from 'node:fs';
import { CanineActivation, CanineAura, AntonioPassivesProgress, CanineBleedStatus } from '../components/AntonioReinforcements';
import { createAntonioPassives, checkCanineActivation, completeCanineActivation, beginAntonioTurn, applyCanineBleed, endAntonioTurn } from '../lib/game/antonio-passives';
import { COMBAT_SOUNDS } from '../lib/game-sounds';
const render = <P extends object>(type: React.ComponentType<P>, props: P) => renderToStaticMarkup(createElement(type, props));

test('sequenza canina: foto fornita, pausa dichiarata, aura decorativa e nessuna azione', () => {
  const html = render(CanineActivation, {});
  assert.match(html, /Rinforzi canini/); assert.match(html, /Combattimento in pausa/);
  assert.match(html, /antonio-rinforzi.jpg/); assert.match(html, /ATK \+30%/);
  assert.doesNotMatch(html, /<button/);
  const aura = render(CanineAura, {}); assert.match(aura, /aria-hidden="true"/);
});

test('HUD: ciclo e Rinforzi disponibili, poi due turni, carica sanguinamento e consumati', () => {
  const state = createAntonioPassives('Antonio Marino')!;
  assert.match(render(AntonioPassivesProgress, { state }), /Prossima abilità offensiva: ATK \+15%/);
  assert.match(render(AntonioPassivesProgress, { state }), /Disponibili/);
  let active = completeCanineActivation(checkCanineActivation(state, 20, 300, 100, 80).state)!;
  assert.match(render(AntonioPassivesProgress, { state: active }), /2 turni/);
  assert.match(render(AntonioPassivesProgress, { state: active }), /Primo colpo: applica sanguinamento/);
  active = applyCanineBleed(active, 20, 300)!;
  active = endAntonioTurn(beginAntonioTurn(active).state)!;
  active = endAntonioTurn(beginAntonioTurn(active).state)!;
  assert.match(render(AntonioPassivesProgress, { state: active }), /Consumati/);
  assert.match(render(CanineBleedStatus, { state: active, maxHp: 400 }), /3 turni/);
  assert.match(render(CanineBleedStatus, { state: active, maxHp: 400 }), /ATK −10%/);
  assert.match(render(CanineBleedStatus, { state: active, maxHp: 400 }), /15 HP dopo il prossimo attacco/);
  assert.equal(render(CanineBleedStatus, { state, maxHp: 400 }), '');
});

test('asset foto/audio locali, canino entro la sequenza e nessun servizio runtime richiesto', () => {
  const cue = COMBAT_SOUNDS.canine;
  assert.ok(cue.duration > 0 && cue.duration <= 3);
  for (const path of ['public/images/antonio-rinforzi.jpg', `public${cue.src}`]) {
    assert.ok(existsSync(path), path); assert.ok(statSync(path).size > 1000, path);
  }
});
