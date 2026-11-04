import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findCard } from '../../lib/data/cards';
import { ENEMIES } from '../../lib/data/enemies';
import { ZONES } from '../../lib/data/zones';
import { SKILLS } from '../../lib/data/skills';
import { playerBattleStats } from '../../lib/game/battle';
import { exportRuleVectors, exportBattleVectors, exportDemoCases } from './reference_battle';

export const BASELINE = '4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f';

export function exportEncounter() {
  const card = findCard('Ugo e Cesarini')!;
  const enemy = ENEMIES.find(e => e.nome === 'Matteo Iazzetta')!;
  const zone = ZONES.find(z => z.id === 'foresta')!;
  return {
    baseline_sha: BASELINE,
    card: { name: card.name, rarity: card.rarity, portrait: 'res://assets/battle/ugo-card.jpg' },
    player_stats: playerBattleStats(card),
    enemy: { name: enemy.nome, stats: enemy.stats, portrait: 'res://assets/battle/matteo-card.jpg' },
    zone: { id: zone.id, name: zone.nome, description: zone.descrizione },
    skill_presets: [
      { id: 'offensive', label: 'Prova: Furia / Rapidità', keys: ['potere_furia', 'velocita_istantanea'] },
      { id: 'defensive', label: 'Prova: Scudo / Rigenerazione', keys: ['scudo_duramento', 'rigenerazione'] },
      { id: 'tactical', label: 'Prova: Critico / Trappola', keys: ['colpo_critico', 'trappola'] },
    ],
    skill_defs: SKILLS,
  };
}

function writeJSON(path: string, value: unknown) {
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const index = process.argv.indexOf('--output');
  const output = index >= 0 ? process.argv[index + 1] : 'godot/data';
  if (!output) throw new Error('--output requires a directory');
  mkdirSync(output, { recursive: true });
  writeJSON(join(output, 'prototype_encounter.json'), exportEncounter());
	writeJSON(join(output, 'demo_cases.json'), exportDemoCases(exportEncounter()));
	const fixtureOutput = index >= 0 ? output : 'godot/tests/fixtures';
	mkdirSync(fixtureOutput, { recursive: true });
	const vectors = [...exportRuleVectors(), ...exportBattleVectors(exportEncounter())];
	// One generated vector per line keeps review diffs bounded; values stay unchanged.
	writeFileSync(join(fixtureOutput, 'reference.json'), `{"baseline_sha":${JSON.stringify(BASELINE)},"vectors":[\n${vectors.map(vector => JSON.stringify(vector)).join(',\n')}\n]}\n`);
  console.log(`Exported source encounter (${BASELINE.slice(0, 7)}) to ${output}`);
}
