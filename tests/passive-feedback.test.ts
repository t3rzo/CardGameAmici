import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { PassiveFeedbackEvent, PassiveFeedbackKind } from '../components/PassiveCombatFeedback';

let Feedback: ComponentType<{ event: PassiveFeedbackEvent | null }>;
before(async () => {
  const bundle = await build({
    entryPoints: ['components/PassiveCombatFeedback.tsx'], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  Feedback = (module.exports as { default: typeof Feedback }).default;
});

const kinds: PassiveFeedbackKind[] = ['breeze', 'tasks', 'popolano', 'reunion', 'confusion', 'bleed', 'founder', 'surge', 'growth', 'siphon', 'ward', 'counter'];
const css = readFileSync(new URL('../components/redesign/passive-feedback.css', import.meta.url), 'utf8');

test('passive cue renders nothing without a discrete event', () => {
  assert.equal(renderToStaticMarkup(createElement(Feedback, { event: null })), '');
});

test('each passive has its own glyph, palette and six bounded decorative particles', () => {
  const glyphs = new Set<string>();
  const colors = new Set<string>();
  for (const kind of kinds) {
    const html = renderToStaticMarkup(createElement(Feedback, { event: { id: 42, kind, label: `Passiva ${kind}` } }));
    assert.match(html, new RegExp(`data-kind="${kind}"`));
    assert.match(html, /data-event-id="42"/);
    assert.equal((html.match(/class="rs-passive-feedback-particle"/g) ?? []).length, 6);
    assert.match(html, /class="rs-passive-feedback-art" aria-hidden="true"/);
    assert.doesNotMatch(html, /<button|<audio|<canvas/);
    glyphs.add(html.match(/<path d="([^"]+)"/)![1]);
    colors.add(css.match(new RegExp(`\\[data-kind="${kind}"\\] \\{ --passive-color:(#[a-f0-9]+)`))![1]);
  }
  assert.equal(glyphs.size, kinds.length);
  assert.equal(colors.size, kinds.length);
});

test('cue announces the supplied label politely and React escapes it', () => {
  const html = renderToStaticMarkup(createElement(Feedback, { event: { id: 5, kind: 'tasks', label: 'Task <completata> & pronta' } }));
  assert.match(html, /role="status" aria-live="polite" aria-atomic="true"/);
  assert.match(html, /Task &lt;completata&gt; &amp; pronta/);
  assert.doesNotMatch(html, /aria-label=/);
});

test('visual lifetime is finite, at most 900ms, and never intercepts combat input', () => {
  const durations = [...css.matchAll(/animation:[^;]*? (\d+)ms/g)].map(match => Number(match[1]));
  assert.equal(durations.length, 5);
  assert.ok(durations.every(duration => duration > 0 && duration <= 900));
  assert.doesNotMatch(css, /infinite|animation-delay|filter:brightness/);
  assert.match(css, /position:fixed/,'feedback remains visible while controls are scrolled into view');
  assert.match(css, /pointer-events:none/);
  assert.match(css, /@keyframes rs-passive-envelope[\s\S]*?100% \{ opacity:0; \}/);
});

test('reduced motion keeps the readable label and replaces all motion with a static emblem', () => {
  const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion:reduce)'));
  assert.match(reduced, /\.rs-passive-feedback,\.rs-passive-feedback \* \{ animation:none; \}/);
  assert.match(reduced, /\.rs-passive-feedback \{ opacity:1; \}/);
  assert.match(reduced, /\.rs-passive-feedback-emblem \{ box-shadow:none; \}/);
  assert.match(reduced, /\.rs-passive-feedback-particle \{ display:none; \}/);
  assert.doesNotMatch(reduced, /\.rs-passive-feedback-label[^}]*display:none/);
});
