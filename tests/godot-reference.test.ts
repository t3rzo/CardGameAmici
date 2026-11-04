import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { findCard } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { playerBattleStats } from '../lib/game/battle';
import { exportEncounter } from '../tools/godot/export_reference.mjs';
import { referenceBattleCreate, referenceBattleResolve } from '../tools/godot/reference_battle';

test('Godot exports the existing encounter without save or reward data', () => {
  const output = mkdtempSync(join(tmpdir(), 'godot-reference-'));
  try {
    const run = spawnSync(process.execPath, ['--import', 'tsx', 'tools/godot/export_reference.mts', '--output', output], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const encounter = JSON.parse(readFileSync(join(output, 'prototype_encounter.json'), 'utf8'));
    assert.equal(encounter.baseline_sha, '4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f');
    assert.equal(encounter.card.name, 'Ugo e Cesarini');
    assert.deepEqual(encounter.player_stats, playerBattleStats(findCard('Ugo e Cesarini')));
    assert.equal(encounter.enemy.name, 'Matteo Iazzetta');
    assert.deepEqual(encounter.enemy.stats, ENEMIES.find(e => e.nome === 'Matteo Iazzetta')!.stats);
    assert.equal(encounter.zone.id, 'foresta');
    assert.deepEqual(encounter.skill_presets[0].keys, ['potere_furia', 'velocita_istantanea']);
    const keys = Object.keys(encounter).concat(Object.keys(encounter.enemy), Object.keys(encounter.zone));
    assert.equal(keys.some(key => /save|currency|reward|xpDrop|ffMin|ffMax/.test(key)), false);
    assert.equal(encounter.skill_presets.length, 3);
    assert.equal(new Set(encounter.skill_presets.flatMap((p: { keys: string[] }) => p.keys)).size, 6);
  } finally { rmSync(output, { recursive: true, force: true }); }
});

test('recorded original UI trace: domain, missed slot and Ultima cost before healing', () => {
  const encounter = exportEncounter(); encounter.player_stats.attack = 1;
  let state = referenceBattleCreate(encounter, ['scudo_duramento', 'rigenerazione']).state;
  const stream = [.99,.9,.9,.99,0,.9,.9,0,.9,.9,.99,.5,.2,.3,0,.9,.9,.99,.9,.9,0,.9,.9,.9,.9];
  let index = 0;
  const rng = () => stream[index++] ?? .9;
  for (let turn = 0; turn < 5; turn++) state = referenceBattleResolve(state, { type: 'attack' }, rng).state;
  assert.equal(state.player_hp, 383);
  assert.equal(state.enemy_hp, 145);
  assert.equal(state.ugo.luck, 75);
  assert.equal(state.ugo.negatives, 2);
  assert.equal(state.ugo.failed_slots, 1);
  const ultima = referenceBattleResolve(state, { type: 'ultima' }, rng);
  assert.deepEqual(ultima.events[0].payload, { heads: true, healed: 170 });
  assert.equal(ultima.state.player_hp, 395);
  assert.equal(ultima.state.actions_remaining, 1);
  state = referenceBattleResolve(ultima.state, { type: 'attack' }, rng).state;
  state = referenceBattleResolve(state, { type: 'attack' }, rng).state;
  assert.equal(state.ugo.turn, 8);
  assert.equal(state.player_hp, 0);
  assert.equal(state.outcome, 'defeat');
});

test('recorded original UI trace: Rapidità support rolls no die and shares one die across attacks', () => {
  const encounter = exportEncounter(); encounter.player_stats.attack = 1;
  let state = referenceBattleCreate(encounter, ['velocita_istantanea', 'potere_furia']).state;
  const stream = [.9,.2,.9,.9,.9,.9]; let index = 0;
  const rng = () => stream[index++] ?? .9;
  const support = referenceBattleResolve(state, { type: 'skill' }, rng);
  assert.equal(support.state.actions_remaining, 2);
  assert.equal(support.state.ugo.die, null);
  assert.equal(support.rng_draws, 1);
  const first = referenceBattleResolve(support.state, { type: 'attack' }, rng);
  assert.equal(first.state.actions_remaining, 1);
  assert.equal(first.state.player_hp, 392);
  assert.equal(first.state.ugo.die.face, 2);
  const second = referenceBattleResolve(first.state, { type: 'attack' }, rng);
  state = second.state;
  assert.equal(second.events.filter((e: any) => e.kind === 'die').length, 0);
  assert.equal(state.player_hp, 389);
  assert.equal(state.ugo.luck, 16);
  assert.equal(state.ugo.turn, 3);
});

test('slot presentation advances the turn but conceals its newly drawn rewards until reveal', () => {
  const encounter = exportEncounter(); encounter.player_stats.attack = 1;
  let state = referenceBattleCreate(encounter, ['scudo_duramento','rigenerazione']).state;
  const stream = [.99,.9,.9,.99,0,.9,.9,0,.9,.9,.99,.5,.2,.3]; let index = 0;
  const rng = () => stream[index++] ?? .9;
  state = referenceBattleResolve(state, {type:'attack'}, rng).state;
  state = referenceBattleResolve(state, {type:'attack'}, rng).state;
  const result = referenceBattleResolve(state, {type:'attack'}, rng);
  const slot = result.events.find((event:any) => event.kind === 'slot');
  assert.equal(slot.visible_state.ugo.turn, 4);
  assert.equal(slot.visible_state.ugo.luck, 69);
  assert.equal(slot.visible_state.ugo.failed_slots, 0);
  assert.equal(result.state.ugo.luck, 49);
  assert.equal(result.state.ugo.failed_slots, 1);
});
