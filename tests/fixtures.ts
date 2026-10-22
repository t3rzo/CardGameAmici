import { SAVE_KEY } from '../lib/storage';
import type { FakeStorage } from './fakeStorage';

export const PUGNALE = { nome: 'Pugnale da Cucina', slot: 'weapon', rarity: 'comune', desc: 'x', icon: '🔪', attacco: 5, velocità: 2 };
export const MAGLIA = { nome: 'Maglia di Lana', slot: 'armor', rarity: 'comune', desc: 'x', icon: '🧥', vita: 10, difesa: 3 };

/** Dati legacy così come li scrivono GameProvider e le vecchie pagine PHP. */
export function seedLegacy(store: FakeStorage) {
  store.setItem('gachaCurrency', '320');
  store.setItem('welcomeBonus', 'true');
  store.setItem('cardGameSave', JSON.stringify({ level: 4, xp: 250, equipped: { 'Michele Castaldo': { weapon: PUGNALE, armor: MAGLIA } } }));
  store.setItem(
    'cardGameCollection',
    JSON.stringify({
      'Michele Castaldo': { rarity: 'comune', collectedAt: 1000, stats: {}, stats_rpg: {}, level: 3, xp: 40, equipped: {} },
      // voce scritta dal vecchio search.php: niente level/xp/stats_rpg
      'Marco Manna': { rarity: 'raro', collectedAt: 2000, stats: { forza: 50 } },
    }),
  );
  store.setItem('equippedItems', JSON.stringify({ potions: 2, inventory: [PUGNALE, PUGNALE, 'Anello del Ritardo'] }));
}

export const snapshot = (store: FakeStorage, exclude = SAVE_KEY) =>
  JSON.stringify([...store.data.entries()].filter(([k]) => k !== exclude).sort());

