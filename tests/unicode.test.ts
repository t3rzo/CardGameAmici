import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const ROOT = join(__dirname, '..');
const DIRS = ['app', 'components', 'lib', 'tests'];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx|css)$/.test(name) ? [path] : [];
  });
}

// Su macOS una lettera accentata può essere salvata in forma scomposta: all'occhio è identica,
// ma per JavaScript "velocità" scomposta e "velocità" normale sono chiavi diverse.
test('tutti i sorgenti sono in forma Unicode normalizzata (NFC)', () => {
  const bad = DIRS.flatMap((d) => sources(join(ROOT, d))).filter((file) => {
    const text = readFileSync(file, 'utf8');
    return text !== text.normalize('NFC');
  });
  assert.deepEqual(bad.map((f) => relative(ROOT, f)), []);
});
