import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { BattleCommandsProps } from '../components/BattleCommands';
import { SKILLS } from '../lib/data/skills';
import { skillPreview } from '../components/redesign/combat-presentation';

let Commands: ComponentType<BattleCommandsProps>;
before(async () => {
  const bundle = await build({
    entryPoints: ['components/BattleCommands.tsx'], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
  Commands = (module.exports as { default: typeof Commands }).default;
});

const player = { attack: 30, defense: 10, health: 100, speed: 20 };
const enemy = { attack: 20, defense: 10, health: 100, speed: 10 };
const noop = () => {};
const defaults: BattleCommandsProps = {
  passiveOnly: false, ready: true, over: false, transforming: false, training: false,
  estimate: { min: 21, max: 31 }, guaranteedCrit: false, skill: SKILLS.potere_furia,
  ability: skillPreview(SKILLS.potere_furia, player, enemy, 100), cooldown: 0, potions: 0, canUsePotion: false,
  onAttack: noop, onSkill: noop, onUsePotion: noop, onFlee: noop, onEndTraining: noop,
};
const render = (props: Partial<BattleCommandsProps> = {}) => renderToStaticMarkup(createElement(Commands, { ...defaults, ...props }));
const button = (html: string, className: string) => html.match(new RegExp(`<button\\b[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>`))?.[0] ?? '';

test('legacy: keeps attack, active skill and retreat controls with existing copy', () => {
  const html = render();
  assert.equal((html.match(/<button\b/g) ?? []).length, 4);
  assert.match(html, /aria-label="Azioni di combattimento"/);
  assert.match(html, /Attacco base/);
  assert.match(html, /21–31/);
  assert.match(html, /Un colpo diretto\. Include il possibile critico\./);
  assert.match(html, /Furia/);
  assert.match(html, /Abilità pronta/);
  assert.match(html, /Tenta la fuga/);
  assert.doesNotMatch(button(html, 'rs-command-attack'), /disabled/);
  assert.doesNotMatch(button(html, 'rs-command-skill'), /disabled/);
  assert.doesNotMatch(button(html, 'rs-flee-action'), /disabled/);
});

test('legacy: no-skill slot stays visible and disabled; cooldown labels retain singular and plural', () => {
  const absent = render({ skill: null, ability: skillPreview(null, player, enemy, 100) });
  assert.match(absent, /Nessuna abilità/);
  assert.match(absent, /Non disponibile/);
  assert.match(button(absent, 'rs-command-skill'), /disabled/);
  for (const [cooldown, label] of [[1, '1 turno'], [2, '2 turni']] as const) {
    const html = render({ cooldown });
    assert.ok(html.includes(`Ricarica: ${label}`));
    assert.ok(html.includes(`aria-label="${label} di ricarica"`));
    assert.match(button(html, 'rs-command-skill'), /disabled/);
  }
});

test('legacy: readiness locks combat controls and guaranteed critical copy is preserved', () => {
  const html = render({ ready: false, guaranteedCrit: true });
  for (const className of ['rs-command-attack', 'rs-command-skill', 'rs-flee-action']) {
    assert.match(button(html, className), /disabled/, className);
  }
  assert.match(html, /Un colpo diretto\. Critico garantito attivo\./);
});

test('training: end control remains available between turns and locks on outcome or transformation', () => {
  const training = render({ training: true, ready: false });
  assert.match(training, /Termina la prova/);
  assert.match(training, /Prova senza penalità\./);
  assert.doesNotMatch(training, /Tenta la fuga/);
  assert.doesNotMatch(button(training, 'rs-flee-action'), /disabled/);
  for (const lock of [{ over: true }, { transforming: true }]) {
    assert.match(button(render({ training: true, ...lock }), 'rs-flee-action'), /disabled/);
  }
});

test('passive-only: exposes one normal attack and retreat, ignoring stale active skill and cooldown props', () => {
  for (const skill of [SKILLS.potere_furia, SKILLS.scudo_duramento, null]) {
    const html = render({ passiveOnly: true, skill, ability: skillPreview(skill, player, enemy, 100), cooldown: 4 });
    assert.equal((html.match(/<button\b/g) ?? []).length, 3);
    assert.match(html, /data-passive-only="true"/);
    assert.match(html, /Attacco normale/);
    assert.match(html, /Le passive si attivano automaticamente\./);
    assert.match(html, /Tenta la fuga/);
    assert.doesNotMatch(html, /rs-command-skill|rs-cooldown-badge|Ricarica|Furia|Scudo|Nessuna abilità/);
    assert.doesNotMatch(button(html, 'rs-command-attack'), /disabled/);
    assert.doesNotMatch(button(html, 'rs-flee-action'), /disabled/);
  }
  assert.match(render(), /data-passive-only="false"/);
});

test('passive-only: readiness locks attack and retreat while training keeps its existing end semantics', () => {
  const waiting = render({ passiveOnly: true, ready: false });
  assert.match(button(waiting, 'rs-command-attack'), /disabled/);
  assert.match(button(waiting, 'rs-flee-action'), /disabled/);
  const training = render({ passiveOnly: true, training: true, ready: false });
  assert.equal((training.match(/<button\b/g) ?? []).length, 2);
  assert.match(training, /Termina la prova/);
  assert.doesNotMatch(training, /Tenta la fuga|rs-command-skill/);
  assert.doesNotMatch(button(training, 'rs-flee-action'), /disabled/);
  for (const lock of [{ over: true }, { transforming: true }]) {
    assert.match(button(render({ passiveOnly: true, training: true, ...lock }), 'rs-flee-action'), /disabled/);
  }
});
