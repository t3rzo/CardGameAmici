import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const ROOT = join(__dirname, '..');

// Il codice di gioco usa solo i nomi canonici (attack, health, defense, speed).
// I nomi storici sopravvivono solo dove servono: lettura/scrittura dei salvataggi e conversione.
// Sono quindi esclusi lib/game/stats.ts, lib/game/collection.ts, lib/types.ts, lib/migrate.ts e i test.
const SCANNED = ['components', 'lib/data', 'lib/game/battle.ts', 'lib/game/gacha.ts', 'lib/game/equipment.ts', 'app'];
const LEGACY = /\.(attacco|vita|difesa|velocità|velocita|forza|mentalità|mentalita|tecnica|maxVita)(?![\p{L}\p{N}_])/u;

function files(path: string): string[] {
  if (statSync(path).isDirectory()) return readdirSync(path).flatMap((n) => files(join(path, n)));
  return /\.(ts|tsx)$/.test(path) ? [path] : [];
}

test('nel codice di gioco non compaiono più i nomi storici delle statistiche', () => {
  const hits = SCANNED.flatMap((p) => files(join(ROOT, p))).flatMap((file) =>
    readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line, i) => (LEGACY.test(line) ? [`${relative(ROOT, file)}:${i + 1}: ${line.trim()}`] : [])),
  );
  assert.deepEqual(hits, []);
});
