import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { resolveVictory } from '../lib/game/battle';
import { ENEMIES } from '../lib/data/enemies';
import { EQUIPMENT } from '../lib/data/equipment';
import { ZONES } from '../lib/data/zones';
import { DEFAULT_SAVE } from '../lib/types';
import type { VictoryResult } from '../lib/game/battle';

let Rewards: ComponentType<{ result: VictoryResult; cardName: string; saving?: boolean; saveWarning?: string }>;
before(async () => {
  const bundle = await build({
    entryPoints: ['components/BattleRewards.tsx'], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  Rewards = (module.exports as { default: typeof Rewards }).default;
});

const boss = () => resolveVictory(DEFAULT_SAVE, ENEMIES[1], ZONES[0], () => 0);
function render(result: VictoryResult, options: { saving?: boolean; saveWarning?: string } = {}) {
  return renderToStaticMarkup(createElement(Rewards, { result, cardName: 'Michele e Cesarini', ...options }));
}
const visible = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test('risultato boss: distingue premio base, bonus e totale senza raddoppiare i premi', () => {
  const text = visible(render(boss()));
  assert.match(text, /Esperienza.*Base.*35.*Bonus boss.*25.*Totale.*60/);
  assert.match(text, /Fragment.*Base.*8.*Bonus boss.*10.*Totale.*18/);
  assert.match(text, /Pozione ×1 aggiunta all’inventario/);
});

test('drop: nome completo, rarità, tipo, malus leggibili e collegamento di gestione reale', () => {
  const result = { ...boss(), drop: EQUIPMENT.find(e => e.nome === 'Fucile da Caccia')! };
  const html = render(result);
  const text = visible(html);
  assert.match(text, /Fucile da Caccia/); assert.match(text, /Raro.*Arma/);
  assert.match(text, /Attacco \+8/); assert.match(text, /Velocità −2/);
  assert.match(text, /1 copia aggiunta all’inventario/);
  assert.match(text, /I bonus si applicano quando equipaggi l’oggetto/);
  assert.match(text, /dal prossimo combattimento/);
  assert.doesNotMatch(text, /non sono ancora applicati/);
  assert.match(html, /href="\/gallery\?author=Michele%20e%20Cesarini"/);
});

test('assenza drop e pozione: stato esplicito e probabilità effettiva senza falso oggetto', () => {
  const r = resolveVictory(DEFAULT_SAVE, ENEMIES[2], ZONES[1], () => .99);
  const text = visible(render(r));
  assert.match(text, /Nessuna pozione ottenuta/);
  assert.match(text, /Nessun equipaggiamento ottenuto/);
  assert.match(text, /45%/);
  assert.doesNotMatch(text, /1 copia aggiunta|Gestisci equipaggiamento/);
});

test('proprietà critico esplicita e ricompensa normale senza bonus boss', () => {
  const r = resolveVictory(DEFAULT_SAVE, ENEMIES[1], ZONES[1], () => 0);
  const text = visible(render({ ...r, drop: EQUIPMENT.find(e => e.nome === 'Macheta Termica')! }));
  assert.match(text, /Critico \+4%/);
  assert.match(text, /Esperienza.*Totale.*52/);
  assert.doesNotMatch(text, /Bonus boss/);
});

test('errore di persistenza: avviso visibile nel risultato, senza avviso quando il salvataggio riesce', () => {
  const html = render(boss(), { saving: false });
  assert.match(html, /role="alert"/);
  assert.match(visible(html), /salvataggio non è completo/);
  assert.doesNotMatch(render(boss(), { saving: true }), /role="alert"/);
  assert.match(visible(render(boss(), { saving: false, saveWarning: 'Salvataggio modificato in un’altra scheda.' })), /Salvataggio modificato in un’altra scheda/);
});
