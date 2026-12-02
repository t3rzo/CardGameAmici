import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createGameStore } from '../lib/game/store';
import { FakeStorage } from './fakeStorage';

let ui: { List: ComponentType; Result: ComponentType<Record<string, unknown>>; Home: ComponentType<{ screen: 'hub' | 'summon' }>; setGame(game: unknown): void };
before(async () => {
  const bundle = await build({
    stdin: { contents: `export { default as List } from './components/DailyTaskList'; export { BattleResult as Result } from './components/Battle'; export { default as Home } from './components/redesign/NextAdapter'; export {setGame} from 'test-game';`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
    plugins: [{ name: 'daily-ui-boundary', setup(builder) {
      builder.onLoad({ filter: /[\\/]components[\\/]GameProvider\.tsx$/ }, () => ({ contents: `export {useGame} from 'test-game'`, loader: 'ts' }));
      builder.onLoad({ filter: /[\\/]components[\\/]Battle\.tsx$/ }, async args => ({ contents: (await (await import('node:fs/promises')).readFile(args.path, 'utf8')) + '\nexport {BattleResult};', loader: 'tsx', resolveDir: process.cwd() + '/components' }));
      builder.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: 'router', namespace: 'router' }));
      builder.onLoad({ filter: /.*/, namespace: 'router' }, () => ({ contents: 'export function useRouter(){return {push(){throw Error("Unexpected navigation during render")}}}export function usePathname(){return "/"}', loader: 'js' }));
      builder.onResolve({ filter: /^test-game$/ }, () => ({ path: 'game', namespace: 'fixture' }));
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: 'let game;export function setGame(g){game=g}export function useGame(){return game}', loader: 'js' }));
    } }],
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  ui = module.exports as typeof ui;
});
function game() {
  const store = createGameStore(new FakeStorage(), { clock: () => Date.parse('2026-10-26T11:00:00Z') });
  return { store, set: () => ui.setGame({ ...store.getState(), ...store, ready: true }) };
}

for (const screen of ['summon'] as const) {
  test(`B11 UI: ${screen} rende raggiungibili premi giornalieri e collezione rapida`, () => {
    const g = game(); g.store.recordBattleWin(); g.set();
    const html = renderToStaticMarkup(createElement(ui.Home, { screen }));
    const header = html.match(/<header[^>]*>[\s\S]*?<\/header>/)?.[0] ?? '';
    assert.match(header, /<button[^>]*aria-label="Task giornalieri[^\"]*"/);
    assert.match(header, /class="daily-task-badge"[^>]*>1<\/span>/);
    assert.match(header, /<button[^>]*aria-label="Apri la collezione rapida"/);
  });
}

test('B11 UI: la finestra vittoria mostra l’avviso dei premi giornalieri disponibili', () => {
  const g = game();g.store.recordBattleWin();g.set();
  const html = renderToStaticMarkup(createElement(ui.Result, { outcome: { victory: true, xpGain: 20, ffGain: 11, levelUp: false, next: null }, name: 'Michele Castaldo', onRetry() {}, onNavigate() {} }));
  assert.match(html, /role="status"/);
  assert.match(html, /Vinci 1 battaglia/);
  assert.match(html, /Task giornalieri/);
  assert.match(html, /Riscuoti/);
});

test('B11 UI: il pannello abilita solo Riscuoti del premio completo e disabilita il riscosso', () => {
  const g = game();g.set();
  let html = renderToStaticMarkup(createElement(ui.List));
  assert.equal((html.match(/disabled=""/g) ?? []).length, 4);
  g.store.recordBattleWin();g.set();
  html = renderToStaticMarkup(createElement(ui.List));
  assert.equal((html.match(/disabled=""/g) ?? []).length, 3);
  assert.match(html, /Completata/);
  assert.match(html, /1\/1/);
  g.store.claimDailyTask('win_1_battle', '2026-10-26');g.set();
  html = renderToStaticMarkup(createElement(ui.List));
  assert.equal((html.match(/disabled=""/g) ?? []).length, 4);
  assert.match(html, /Premio riscosso: Vinci 1 battaglia/);
});
