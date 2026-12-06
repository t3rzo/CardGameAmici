import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ENEMIES } from '../lib/data/enemies';
import { projectedDropResult, removeSquadSlot, resolveEnemyPhotoUrl } from '../lib/game/battle-prep';

test('projectedDropResult: aggiunge carta rispettando budget 10', () => {
  const res = projectedDropResult(['Michele Castaldo'], 1, 'Antonio Marino', { costCap: 10 });
  assert.equal(res.ok, true);
  assert.deepEqual(res.nextSquad, ['Michele Castaldo', 'Antonio Marino']);
  assert.equal(res.totalCost, 3);
  assert.equal(res.error, undefined);
});

test('projectedDropResult: blocca superamento budget 10 con errore chiaro', () => {
  // Umberto Cesarini (mitico = 6) + Bruno Silvati (mitico = 6) = 12 > 10
  const res = projectedDropResult(['Umberto Cesarini'], 1, 'Bruno Silvati', { costCap: 10 });
  assert.equal(res.ok, false);
  assert.equal(res.totalCost, 12);
  assert.match(res.error ?? '', /Budget 10 superato/i);
});

test('projectedDropResult: scambia slot esistenti senza duplicati', () => {
  const res = projectedDropResult(['Michele Castaldo', 'Antonio Marino'], 0, 'Antonio Marino', { costCap: 10 });
  assert.equal(res.ok, true);
  assert.deepEqual(res.nextSquad, ['Antonio Marino', 'Michele Castaldo']);
});

test('removeSquadSlot: rimuove riserva ma non lascia mai vuota la squadra', () => {
  assert.deepEqual(removeSquadSlot(['Michele Castaldo', 'Antonio Marino'], 1), ['Michele Castaldo']);
  assert.deepEqual(removeSquadSlot(['Michele Castaldo'], 0), ['Michele Castaldo']);
});

test('resolveEnemyPhotoUrl: tutti i nemici hanno un file immagine reale in public/images', () => {
  for (const enemy of ENEMIES) {
    const url = resolveEnemyPhotoUrl(enemy);
    const decoded = decodeURIComponent(url.replace(/^\/images\//, ''));
    const full = path.join(process.cwd(), 'public', 'images', decoded);
    assert.equal(fs.existsSync(full), true, `Missing enemy image for ${enemy.nome}: ${full}`);
  }
});
