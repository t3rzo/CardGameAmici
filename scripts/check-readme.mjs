#!/usr/bin/env node
/**
 * Verifica che i riferimenti locali dei README esistano davvero.
 * Non modifica nulla.
 */
import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['README.md', 'docs/handoff/README.md'];
let missing = 0;
let checked = 0;

for (const file of files) {
  const source = resolve(root, file);
  const text = await readFile(source, 'utf8');
  const refs = [
    ...text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g),
    ...text.matchAll(/(?:src|href)="([^"]+)"/g),
  ];
  for (const match of refs) {
    const target = match[1];
    if (/^(https?:|mailto:|#|data:)/.test(target)) continue;
    const clean = decodeURI(target.split('#')[0]);
    if (!clean) continue;
    checked++;
    try {
      await access(resolve(dirname(source), clean));
    } catch {
      missing++;
      console.log('MISSING', file, '->', target);
    }
  }
}

console.log(`checked ${checked} local refs, missing: ${missing}`);
process.exitCode = missing ? 1 : 0;
