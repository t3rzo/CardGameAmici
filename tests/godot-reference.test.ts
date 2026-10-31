import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { findCard } from '../lib/data/cards';
import { ENEMIES } from '../lib/data/enemies';
import { playerBattleStats } from '../lib/game/battle';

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
