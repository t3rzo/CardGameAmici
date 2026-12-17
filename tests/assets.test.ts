import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { CARD_AUDIO_AVAILABLE, hasCardSound, soundUrl } from '../lib/assets';
import { publicMediaUrl } from '../lib/battle2d-cdn';
import { CARDS, findCard } from '../lib/data/cards';

test('A1: Il Trio Tarallo ha un file audio con nome esattamente uguale alla URL, incluse le maiuscole', () => {
  const card = findCard('Il Trio Tarallo');
  assert.ok(card);
  assert.equal(card.rarity, 'segreto');
  const filename = decodeURIComponent(soundUrl(card.name).replace('/sounds/', ''));
  // existsSync sul Mac potrebbe accettare un nome errato: confronta la voce reale della directory.
  assert.ok(readdirSync(new URL('../public/sounds/', import.meta.url)).includes(filename), filename);
});

test('CARD_AUDIO_AVAILABLE corrisponde esattamente ai file .mp3 reali in public/sounds/', () => {
  const files = readdirSync(new URL('../public/sounds/', import.meta.url))
    .filter((f) => f.endsWith('.mp3'))
    .map((f) => f.slice(0, -4))
    .sort();
  assert.deepEqual([...CARD_AUDIO_AVAILABLE].sort(), files);

  for (const card of CARDS) {
    assert.equal(hasCardSound(card.name), files.includes(card.name), card.name);
  }
  assert.equal(hasCardSound('Michele Castaldo'), false);
  assert.equal(hasCardSound('Antonio Marino'), false);
  assert.equal(hasCardSound('Ugo e Cesarini'), true);
});

test('Le 4 illustrazioni della Homepage /hub esistono in public/images/hub/', () => {
  for (const id of ['battle', 'summon', 'gallery', 'collection']) {
    const url = new URL(`../public/images/hub/${id}.webp`, import.meta.url);
    assert.ok(existsSync(url), `Manca public/images/hub/${id}.webp`);
  }
});

test('publicMediaUrl mantiene percorsi locali senza CDN e prepone origin HTTPS valido quando configurato', () => {
  assert.equal(publicMediaUrl('/sounds/Ugo%20e%20Cesarini.mp3', ''), '/sounds/Ugo%20e%20Cesarini.mp3');
  assert.equal(publicMediaUrl('/gif/bruno.mp4', undefined), '/gif/bruno.mp4');
  assert.equal(
    publicMediaUrl('/images/hub/battle-hover.mp4', 'https://t3rzo.github.io/CardGameAmici/'),
    'https://t3rzo.github.io/CardGameAmici/images/hub/battle-hover.mp4',
  );
  assert.equal(
    publicMediaUrl('sounds/Ugo%20e%20Cesarini.mp3', 'https://pub-123.r2.dev'),
    'https://pub-123.r2.dev/sounds/Ugo%20e%20Cesarini.mp3',
  );
  assert.equal(publicMediaUrl('/gif/matteo.mp4', 'http://evil.example.com'), '/gif/matteo.mp4');
});
