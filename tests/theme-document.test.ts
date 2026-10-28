import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { build } from 'esbuild';

test('il documento iniziale usa Risonanza anche prima di aprire il salvataggio', async () => {
  const bundle = await build({
    stdin: { contents: "export { default } from './app/layout';", resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
  });
  const module = { exports: {} as { default: ComponentType<{ children: ReactNode }> } };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  const html = renderToStaticMarkup(createElement(module.exports.default, { children: 'contenuto' }));
  assert.match(html, /Il tuo mondo prende forma/);
  const classes = html.match(/<body[^>]*class="([^"]*)"/)?.[1].split(/\s+/) ?? [];
  assert.ok(classes.includes('rs-premium-body'), 'Il loader deve ricevere il tema Risonanza dal server, senza attendere JavaScript');
  assert.ok(!classes.includes('body-forest'), 'Il vecchio tema verde non deve essere presente nel documento iniziale');
});
