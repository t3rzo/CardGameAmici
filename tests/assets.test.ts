import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { soundUrl } from '../lib/assets';
import { findCard } from '../lib/data/cards';

test('A1: Il Trio Tarallo ha un file audio con nome esattamente uguale alla URL, incluse le maiuscole', () => {
  const card = findCard('Il Trio Tarallo');
  assert.ok(card);
  assert.equal(card.rarity, 'segreto');
  const filename = decodeURIComponent(soundUrl(card.name).replace('/sounds/', ''));
  // existsSync sul Mac potrebbe accettare un nome errato: confronta la voce reale della directory.
  assert.ok(readdirSync(new URL('../public/sounds/', import.meta.url)).includes(filename), filename);
});
