import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cardByName, findCard } from '../lib/data/cards';
import { collectionPoints, isOwned, ownedCards, type CollectionData } from '../lib/game/collection';
import { sumStats } from '../lib/game/stats';

const entry = (level = 1) => ({ collectedAt: 1, level, xp: 0 });
const mixed: CollectionData = {
  'Ugo Verola': entry(2),
  'Carta Rimossa': entry(9),
  'Michele Castaldo': entry(3),
  'michele castaldo': entry(5), // chiave sbagliata: non è il nome esatto di nessuna carta
};

test('cardByName cerca il nome esatto, findCard ignora maiuscole e spazi', () => {
  assert.equal(cardByName('Michele Castaldo')?.name, 'Michele Castaldo');
  assert.equal(cardByName('michele castaldo'), undefined);
  assert.equal(cardByName(' Michele Castaldo'), undefined);
  assert.equal(findCard('  michele castaldo ')?.name, 'Michele Castaldo');
});

test('ownedCards: solo carte del catalogo con nome esatto, nell\'ordine del salvataggio, con i dati salvati', () => {
  const owned = ownedCards(mixed);
  assert.deepEqual(owned.map((o) => o.card.name), ['Ugo Verola', 'Michele Castaldo']);
  assert.equal(owned[0].entry.level, 2);
  assert.equal(owned[1].entry.level, 3);
  assert.equal(Object.keys(mixed).length, 4, 'la collezione salvata non viene toccata');
  assert.deepEqual(ownedCards({}), []);
});

test('isOwned usa le chiavi proprie: nomi come constructor o __proto__ non risultano posseduti', () => {
  assert.equal(isOwned(mixed, 'Ugo Verola'), true);
  assert.equal(isOwned(mixed, 'Marco Manna'), false);
  for (const name of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) assert.equal(isOwned(mixed, name), false, name);
  assert.equal(isOwned({}, 'Ugo Verola'), false);
});

test('collectionPoints somma solo le carte che il catalogo conosce', () => {
  const ugo = cardByName('Ugo Verola');
  const mike = cardByName('Michele Castaldo');
  assert.ok(ugo && mike);
  assert.equal(collectionPoints(mixed), sumStats(ugo.stats) + sumStats(mike.stats));
  assert.equal(collectionPoints({}), 0);
  assert.equal(collectionPoints({ 'Carta Rimossa': entry() }), 0);
});
