#!/usr/bin/env node
/**
 * Impedisce che in public/ tornino build Arena non referenziate o che il peso
 * del deploy superi il budget concordato. Non modifica nulla.
 */
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const PUBLIC = path.resolve('public');
const BUILDS = path.join(PUBLIC, 'battle-2d');
const BUDGET_MB = 260;
const KEEP_ALWAYS = new Set(['manifest.json']);

async function sizeOf(dir) {
  let total = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? await sizeOf(full) : (await stat(full)).size;
  }
  return total;
}

const manifest = JSON.parse(await readFile(path.join(BUILDS, 'manifest.json'), 'utf8'));
if (typeof manifest.id !== 'string' || !manifest.id) {
  console.error('manifest.json non dichiara un id di build.');
  process.exit(1);
}

const entries = await readdir(BUILDS, { withFileTypes: true });
const dirs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const orphans = dirs.filter((name) => name !== manifest.id);
const missing = dirs.includes(manifest.id) ? [] : [manifest.id];

if (orphans.length) console.error('Build non referenziate: ' + orphans.join(', '));
if (missing.length) console.error('Build dichiarata dal manifest ma assente: ' + missing.join(', '));

const totalMb = (await sizeOf(PUBLIC)) / 1024 / 1024;
if (totalMb > BUDGET_MB) console.error(`public/ pesa ${totalMb.toFixed(1)} MB, budget ${BUDGET_MB} MB.`);

if (orphans.length || missing.length || totalMb > BUDGET_MB) process.exit(1);
console.log(`public/ ${totalMb.toFixed(1)} MB; build attiva ${manifest.id}; nessuna build orfana.`);
