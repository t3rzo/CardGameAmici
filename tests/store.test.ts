import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCard } from '../lib/data/cards';
import { EQUIPMENT } from '../lib/data/equipment';
import { createGameStore } from '../lib/game/store';
import { COST_SINGLE, COST_TEN, pullOne, pullTen } from '../lib/game/gacha';
import { newGameSave } from '../lib/save';
import { SAVE_KEY, getBrowserStorage } from '../lib/storage';
import { FakeStorage } from './fakeStorage';
import { seedLegacy, snapshot } from './fixtures';

const NOW = 1_800_000_000_000;
const clock = () => NOW;

function open(storage: FakeStorage) {
  const notices: string[] = [];
  const store = createGameStore(storage, { clock, notify: (m) => notices.push(m) });
  return { store, notices };
}
const card = (name: string) => {
  const c = findCard(name);
  assert.ok(c, name);
  return c;
};
const stored = (s: FakeStorage) => JSON.parse(s.data.get(SAVE_KEY) ?? 'null');

test('B5: aggiungere ripetutamente una carta posseduta preserva progressi e storage senza scritture', () => {
  const storage = new FakeStorage();
  const save = newGameSave(NOW);
  save.flags.welcomeBonusGranted = true;
  save.player = { level: 4, xp: 250 };
  save.currency.fragments = 320;
  save.collection = {
    'Marco Manna': { collectedAt: 1000, level: 7, xp: 123 },
    'Carta Rimossa': { collectedAt: 2000, level: 9, xp: 75 },
  };
  save.equipment = { 'Marco Manna': { weapon: 'Pugnale da Cucina' } };
  save.inventory = { potions: 3, items: ['Pugnale da Cucina', 'Oggetto Rimosso'] };
  storage.data.set(SAVE_KEY, JSON.stringify(save));
  const { store } = open(storage);
  const before = storage.getItem(SAVE_KEY);
  let writes = 0;
  let notifications = 0;
  storage.failSet = () => { writes++; return false; };
  store.subscribe(() => notifications++);
  for (let i = 0; i < 3; i++) assert.equal(store.addCards([card('Marco Manna')]), 0);
  assert.equal(writes, 0);
  assert.equal(notifications, 0);
  assert.equal(storage.getItem(SAVE_KEY), before, 'conserva anche timestamp, equipaggiamento e campi sconosciuti');
  assert.deepEqual(open(storage).store.getState().collection, save.collection);
});

test('prima apertura: 100 Fragment, salvataggio creato, avviso di benvenuto una sola volta', () => {
  const storage = new FakeStorage();
  const { store, notices } = open(storage);
  const s = store.getState();
  assert.equal(s.currency, 100);
  assert.deepEqual([s.save.level, s.save.xp], [1, 0]);
  assert.deepEqual(s.collection, {});
  assert.equal(s.saving, true);
  assert.equal(notices.length, 1);
  assert.match(notices[0], /100 Fragment/);
  assert.equal(stored(storage).currency.fragments, 100);
  assert.equal(stored(storage).flags.welcomeBonusGranted, true);
  assert.deepEqual([...storage.data.keys()], [SAVE_KEY], 'nessuna chiave legacy creata');

  const again = open(storage);
  assert.deepEqual(again.store.getState(), s);
  assert.deepEqual(again.notices, []);
});

test('dati della versione precedente: stessi dati nelle viste, chiavi vecchie intatte, scrive solo il nuovo salvataggio', () => {
  const storage = new FakeStorage();
  seedLegacy(storage);
  const legacyBefore = snapshot(storage);
  const { store, notices } = open(storage);
  const s = store.getState();

  assert.equal(s.currency, 320);
  assert.deepEqual([s.save.level, s.save.xp], [4, 250]);
  assert.deepEqual(Object.keys(s.collection).sort(), ['Marco Manna', 'Michele Castaldo']);
  assert.equal(s.collection['Michele Castaldo'].level, 3);
  assert.deepEqual(Object.keys(s.collection['Michele Castaldo']).sort(), ['collectedAt', 'level', 'xp'], 'solo dati salvati: niente rarità né statistiche');
  assert.equal(s.collection['Marco Manna'].level, 1);
  assert.equal(s.save.equipped['Michele Castaldo'].weapon?.nome, 'Pugnale da Cucina');
  assert.equal(s.save.equipped['Michele Castaldo'].armor?.nome, 'Maglia di Lana');
  assert.equal(s.items.potions, 2);
  assert.deepEqual(s.items.inventory?.map((i) => i.nome), ['Pugnale da Cucina', 'Pugnale da Cucina', 'Anello del Ritardo']);
  assert.match(notices.join('|'), /importati/);
  assert.equal(notices.length, 1, 'nessun bonus di benvenuto per chi ha già dati');

  store.addCards([card('Ugo Verola')]);
  store.spend(50);
  store.earn(7);
  assert.equal(snapshot(storage), legacyBefore, 'le chiavi vecchie non vengono mai scritte');
});

test('le modifiche arrivano su disco e al riavvio ci sono ancora', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  assert.equal(store.addCards([card('Ugo Verola'), card('Marco Manna')]), 2);
  assert.equal(store.spend(50), true);
  assert.equal(store.toggleCard(card('Marco Manna')), false);
  store.updateSave((s) => ({ ...s, level: 3, xp: 12 }));
  store.updateItems((i) => ({ ...i, potions: (i.potions ?? 0) + 2 }));

  const r = open(storage).store.getState();
  assert.equal(r.currency, 50);
  assert.deepEqual(Object.keys(r.collection), ['Ugo Verola']);
  assert.deepEqual([r.save.level, r.save.xp], [3, 12]);
  assert.equal(r.items.potions, 2);
});

test('equipaggiare un oggetto: salvato come nome, visibile al riavvio', () => {
  const storage = new FakeStorage();
  const seed = newGameSave(NOW);
  seed.collection['Marco Manna'] = { collectedAt: NOW, level: 1, xp: 0 };
  seed.inventory.items = ['Fucile da Caccia'];
  storage.setItem(SAVE_KEY, JSON.stringify(seed));
  const { store } = open(storage);
  const fucile = EQUIPMENT.find((i) => i.nome === 'Fucile da Caccia');
  assert.ok(fucile);
  store.updateSave((s) => ({ ...s, equipped: { ...s.equipped, 'Marco Manna': { weapon: fucile } } }));
  assert.equal(stored(storage).equipment['Marco Manna'].weapon, 'Fucile da Caccia');
  assert.equal(open(storage).store.getState().save.equipped['Marco Manna'].weapon?.nome, 'Fucile da Caccia');
});

test('spesa non possibile: nessun cambiamento, nessuna scrittura, nessun avviso agli ascoltatori', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  const before = storage.data.get(SAVE_KEY);
  let calls = 0;
  store.subscribe(() => calls++);
  assert.equal(store.spend(101), false);
  assert.equal(store.addCards([]), 0);
  assert.equal(storage.data.get(SAVE_KEY), before);
  assert.equal(calls, 0);
  assert.equal(store.spend(100), true);
  assert.equal(store.getState().currency, 0);
  assert.equal(calls, 1);
});

test('importo non valido: errore e stato intatto', () => {
  const { store } = open(new FakeStorage());
  assert.throws(() => store.earn(-5), RangeError);
  assert.throws(() => store.spend(2.5), RangeError);
  assert.equal(store.getState().currency, 100);
});

test('ascoltatori: ricevono lo stato nuovo e si possono togliere', () => {
  const { store } = open(new FakeStorage());
  const seen: number[] = [];
  const off = store.subscribe((s) => seen.push(s.currency));
  store.earn(10);
  store.earn(5);
  off();
  store.earn(1);
  assert.deepEqual(seen, [110, 115]);
});

test('la data di raccolta viene dall\'orologio iniettato', () => {
  const storage = new FakeStorage();
  const { store } = open(storage);
  store.addCards([card('Marco Manna')]);
  assert.equal(stored(storage).collection['Marco Manna'].collectedAt, NOW);
});

test('salvataggio illeggibile: copia conservata, si riparte da zero, avviso, poi si salva normalmente', () => {
  const storage = new FakeStorage();
  storage.setItem(SAVE_KEY, '{rotto');
  seedLegacy(storage);
  const { store, notices } = open(storage);
  assert.equal(storage.data.get(`${SAVE_KEY}.backup.${NOW}`), '{rotto');
  assert.equal(store.getState().currency, 0, 'i dati vecchi non vengono usati');
  assert.match(notices.join('|'), /illeggibile/);
  assert.equal(store.getState().saving, true);
  store.earn(5);
  assert.equal(stored(storage).currency.fragments, 5);
  assert.equal(storage.data.get(`${SAVE_KEY}.backup.${NOW}`), '{rotto');
});

test('versione non supportata: il gioco funziona ma non scrive nulla e lo dice', () => {
  const storage = new FakeStorage();
  const raw = JSON.stringify({ version: 2, currency: { fragments: 999 } });
  storage.setItem(SAVE_KEY, raw);
  const before = snapshot(storage, '');
  const { store, notices } = open(storage);
  assert.equal(store.getState().saving, false);
  assert.match(notices.join('|'), /non scrivibile/);
  store.earn(10);
  assert.equal(store.getState().currency, 10, 'funziona in memoria');
  assert.equal(snapshot(storage, ''), before, 'disco intatto');
});

test('storage illeggibile: sola lettura e avviso', () => {
  const storage = new FakeStorage();
  storage.failGet = true;
  const { store, notices } = open(storage);
  assert.equal(store.getState().saving, false);
  assert.match(store.getState().saveWarning ?? '', /Sessione temporanea/);
  assert.equal(notices.length, 1);
  store.earn(1);
  assert.equal(storage.data.size, 0);
});

for (const format of ['canonical', 'legacy'] as const) {
  test(`getter negato con dati ${format}: memoria temporanea, disco intatto e recupero solo al nuovo avvio`, () => {
    const storage = new FakeStorage();
    seedLegacy(storage);
    if (format === 'canonical') {
      const saved = newGameSave(NOW);
      saved.currency.fragments = 777;
      saved.collection['Ugo Verola'] = { collectedAt: 123, level: 5, xp: 42 };
      storage.setItem(SAVE_KEY, JSON.stringify(saved));
    }
    const rawBefore = snapshot(storage, '');
    const legacyBefore = snapshot(storage);
    let denied = true;
    let accesses = 0;
    const source = {
      get localStorage() {
        accesses++;
        if (denied) throw new DOMException('Accesso negato', 'SecurityError');
        return storage;
      },
    };
    const notices: string[] = [];
    const store = createGameStore(getBrowserStorage(source), { clock, notify: (m) => notices.push(m) });
    assert.equal(store.getState().saving, false);
    assert.equal(store.getState().currency, 0);
    assert.deepEqual(store.getState().collection, {});
    assert.match(store.getState().saveWarning ?? '', /precedenti non sono caricati/);
    assert.equal(notices.length, 1);
    assert.match(notices[0], /non scrivibile/);

    denied = false;
    store.earn(1000);
    store.addCards([card('Marco Manna')]);
    store.updateSave((s) => ({ ...s, level: 3, xp: 12 }));
    store.updateItems((i) => ({ ...i, potions: 2 }));
    assert.equal(store.getState().currency, 1000, 'le normali operazioni restano solo in memoria');
    assert.equal(store.getState().save.level, 3);
    assert.equal(store.getState().items.potions, 2);
    for (const count of [1, 10] as const) {
      assert.deepEqual(store.summon(count, () => { throw new Error('Non deve estrarre'); }),
        { ok: false, reason: 'save-unavailable' });
    }
    assert.equal(store.getState().currency, 1000);
    assert.equal(store.getState().saving, false);
    assert.match(store.getState().saveWarning ?? '', /Sessione temporanea/);
    assert.equal(accesses, 1, 'il ritorno del permesso non promuove lo stato temporaneo a salvataggio');
    assert.equal(snapshot(storage, ''), rawBefore, 'nessuna scrittura, cancellazione o copia di sicurezza');

    const refreshed = createGameStore(getBrowserStorage(source), { clock }).getState();
    assert.equal(accesses, 2);
    assert.equal(refreshed.saving, true);
    assert.equal(refreshed.saveWarning, undefined);
    assert.equal(refreshed.currency, format === 'canonical' ? 777 : 320);
    assert.ok(Object.hasOwn(refreshed.collection, format === 'canonical' ? 'Ugo Verola' : 'Michele Castaldo'));
    assert.notEqual(refreshed.save.level, 3, 'le modifiche temporanee non vengono importate');
    assert.equal(snapshot(storage), legacyBefore);
  });
}

test('errore di scrittura: un solo avviso, poi si riprende quando torna possibile', () => {
  const storage = new FakeStorage();
  const { store, notices } = open(storage);
  notices.length = 0;
  storage.failSet = (k) => k === SAVE_KEY;
  store.earn(1);
  store.earn(1);
  assert.equal(store.getState().saving, false);
  assert.equal(notices.filter((m) => /Impossibile salvare/.test(m)).length, 1);
  storage.failSet = () => false;
  store.earn(1);
  assert.equal(store.getState().saving, true);
  assert.equal(stored(storage).currency.fragments, 103);
  assert.equal(open(storage).store.getState().currency, 103);
});

test('primo salvataggio che fallisce: gioco in memoria, avviso, e al riavvio si riprova senza duplicare il bonus', () => {
  const storage = new FakeStorage();
  storage.failSet = () => true;
  const first = open(storage);
  assert.equal(first.store.getState().currency, 100);
  assert.equal(first.store.getState().saving, false);
  assert.match(first.notices.join('|'), /Impossibile salvare/);
  assert.equal(storage.data.size, 0);
  storage.failSet = () => false;
  const second = open(storage);
  assert.equal(second.store.getState().currency, 100);
  assert.equal(open(storage).store.getState().currency, 100);
});

class CountingStorage extends FakeStorage {
  writes: string[] = [];
  override setItem(key: string, value: string): void {
    this.writes.push(key);
    super.setItem(key, value);
  }
}

for (const count of [1, 10] as const) {
  const cost = count === 1 ? COST_SINGLE : COST_TEN;

  test(`evocazione x${count}: saldo esatto, una scrittura con tutte le carte prima del risultato`, () => {
    const storage = new CountingStorage();
    const { store } = open(storage);
    if (cost > 100) store.earn(cost - 100);
    else store.spend(100 - cost);
    storage.writes = [];
    const seen: Array<{ currency: number; names: string[] }> = [];
    store.subscribe((s) => seen.push({ currency: s.currency, names: Object.keys(s.collection).sort() }));

    const result = store.summon(count, () => 0);
    assert.ok(result.ok);
    const expected = count === 1 ? [pullOne(() => 0)] : pullTen(() => 0);
    assert.deepEqual(result.cards, expected, 'algoritmo e garanzia preesistenti invariati');
    const names = [...new Set(expected.map((c) => c.name))].sort();
    assert.deepEqual(storage.writes, [SAVE_KEY]);
    assert.deepEqual(seen, [{ currency: 0, names }], 'nessuno stato intermedio con solo addebito');

    // Riaprire subito equivale a interrompere la schermata prima di qualsiasi animazione/conferma.
    const refreshed = open(storage).store.getState();
    assert.equal(refreshed.currency, 0);
    assert.deepEqual(Object.keys(refreshed.collection).sort(), names);
    for (const [cardName, entry] of Object.entries(refreshed.collection)) {
      if (count === 10 && cardName === expected[0].name) {
        assert.deepEqual(entry, { collectedAt: NOW, level: 2, xp: 100 });
      } else {
        assert.deepEqual(entry, { collectedAt: NOW, level: 1, xp: 0 });
      }
    }
    assert.deepEqual(store.summon(count, () => { throw new Error('Non deve estrarre senza saldo'); }),
      { ok: false, reason: 'insufficient-funds' });
    assert.deepEqual(storage.writes, [SAVE_KEY], 'nessun secondo addebito dopo esaurimento del saldo');
  });

  test(`evocazione x${count}: saldo insufficiente, nessuna estrazione o scrittura`, () => {
    const storage = new CountingStorage();
    const { store } = open(storage);
    if (cost > 100) store.earn(cost - 101);
    else store.spend(101 - cost);
    const before = store.getState();
    const raw = storage.getItem(SAVE_KEY);
    storage.writes = [];
    let notifications = 0;
    store.subscribe(() => notifications++);
    assert.deepEqual(store.summon(count, () => { throw new Error('Non deve estrarre'); }),
      { ok: false, reason: 'insufficient-funds' });
    assert.deepEqual(store.getState(), before);
    assert.equal(storage.getItem(SAVE_KEY), raw);
    assert.deepEqual(storage.writes, []);
    assert.equal(notifications, 0);
  });

  test(`evocazione x${count}: errore di scrittura annulla costo e carte, poi si può riprovare`, () => {
    const storage = new CountingStorage();
    const { store } = open(storage);
    if (cost > 100) store.earn(cost - 100);
    const before = store.getState();
    const raw = storage.getItem(SAVE_KEY);
    storage.failSet = (key) => key === SAVE_KEY;
    storage.writes = [];

    assert.deepEqual(store.summon(count, () => 0), { ok: false, reason: 'save-unavailable' });
    assert.deepEqual(store.getState(), { ...before, saving: false });
    assert.equal(storage.getItem(SAVE_KEY), raw);
    assert.deepEqual(storage.writes, [SAVE_KEY]);
    assert.deepEqual(open(storage).store.getState(), before, 'al riavvio nessun addebito o carta parziale');

    storage.failSet = () => false;
    assert.equal(store.summon(count, () => 0).ok, true);
    assert.equal(store.getState().saving, true);
    assert.equal(store.getState().currency, before.currency - cost);
    assert.ok(Object.keys(store.getState().collection).length > 0);
    assert.deepEqual(storage.writes, [SAVE_KEY, SAVE_KEY]);
    assert.deepEqual(open(storage).store.getState(), store.getState());
  });
}

test('evocazione duplicata: mantiene livello, XP e data della carta già posseduta', () => {
  const storage = new CountingStorage();
  const save = newGameSave(NOW);
  const selected = pullOne(() => 0);
  const entry = { collectedAt: 1234, level: 7, xp: 42 };
  save.collection[selected.name] = entry;
  storage.setItem(SAVE_KEY, JSON.stringify(save));
  seedLegacy(storage);
  const legacy = snapshot(storage);
  const { store } = open(storage);
  storage.writes = [];
  const result = store.summon(1, () => 0);
  assert.ok(result.ok);
  assert.equal(result.cards[0].name, selected.name);
  assert.equal(store.getState().currency, 50);
  assert.deepEqual(Object.keys(store.getState().collection), [selected.name]);
  assert.deepEqual(open(storage).store.getState().collection[selected.name], { ...entry, xp: entry.xp + 25 });
  assert.deepEqual(storage.writes, [SAVE_KEY]);
  assert.equal(snapshot(storage), legacy, 'le chiavi legacy rimangono intatte');
});

test('evocazione in sola lettura: rifiutata anche con valuta in memoria', () => {
  const storage = new CountingStorage();
  storage.setItem(SAVE_KEY, JSON.stringify({ version: 2 }));
  const { store } = open(storage);
  store.earn(1000);
  const before = store.getState();
  const raw = storage.getItem(SAVE_KEY);
  storage.writes = [];
  assert.deepEqual(store.summon(10, () => { throw new Error('Non deve estrarre'); }),
    { ok: false, reason: 'save-unavailable' });
  assert.deepEqual(store.getState(), before);
  assert.equal(storage.getItem(SAVE_KEY), raw);
  assert.deepEqual(storage.writes, []);
});

test('errore durante l’estrazione: nessun addebito e nessuna scrittura', () => {
  const storage = new CountingStorage();
  const { store } = open(storage);
  const before = store.getState();
  const raw = storage.getItem(SAVE_KEY);
  storage.writes = [];
  assert.throws(() => store.summon(1, () => { throw new Error('Estrazione interrotta'); }), /Estrazione interrotta/);
  assert.deepEqual(store.getState(), before);
  assert.equal(storage.getItem(SAVE_KEY), raw);
  assert.deepEqual(storage.writes, []);
});

test('due store: il guadagno dalla scheda obsoleta non cancella la carta né annulla la spesa', () => {
  const storage = new CountingStorage();
  const first = open(storage).store;
  const stale = open(storage).store;
  first.spend(50);
  first.addCards([card('Ugo Verola')]);
  const raw = storage.getItem(SAVE_KEY);
  const before = stale.getState();
  storage.writes = [];
  stale.earn(10);
  assert.equal(storage.getItem(SAVE_KEY), raw);
  assert.deepEqual(storage.writes, []);
  assert.equal(stale.getState().currency, before.currency);
  assert.deepEqual(stale.getState().collection, before.collection);
  assert.equal(stale.getState().saving, false);
  assert.match(stale.getState().saveWarning ?? '', /Ricarica/);

  assert.equal(stale.addCards([card('Marco Manna')]), 0);
  assert.equal(stale.toggleCard(card('Marco Manna')), false);
  assert.equal(stale.spend(1), false);
  assert.deepEqual(stale.summon(1, () => { throw new Error('Non deve estrarre'); }),
    { ok: false, reason: 'save-unavailable' });
  stale.updateSave(() => { throw new Error('Non deve aggiornare'); });
  stale.updateItems(() => { throw new Error('Non deve aggiornare'); });
  stale.earn(1);
  assert.deepEqual(storage.writes, []);

  const refreshed = open(storage).store;
  assert.equal(refreshed.getState().currency, 50);
  assert.ok(Object.hasOwn(refreshed.getState().collection, 'Ugo Verola'));
  assert.equal(refreshed.getState().saving, true);
  assert.equal(refreshed.summon(1, () => 0).ok, true);
  assert.equal(refreshed.getState().currency, 0);
  assert.ok(Object.hasOwn(refreshed.getState().collection, 'Ugo Verola'));
});

for (const count of [1, 10] as const) {
  test(`gacha x${count} obsoleto: niente addebito, ricompense o scritture`, () => {
    const storage = new CountingStorage();
    const first = open(storage).store;
    first.earn(500);
    const stale = open(storage).store;
    const before = stale.getState();
    first.addCards([card('Ugo Verola')]);
    const raw = storage.getItem(SAVE_KEY);
    storage.writes = [];
    assert.deepEqual(stale.summon(count, () => 0), { ok: false, reason: 'save-unavailable' });
    assert.equal(storage.getItem(SAVE_KEY), raw);
    assert.deepEqual(storage.writes, []);
    assert.equal(stale.getState().currency, before.currency);
    assert.deepEqual(stale.getState().collection, before.collection);
    assert.equal(stale.getState().saving, false);
  });
}


test('B4: updateSave rifiuta oggetto non posseduto', () => {
  const storage = new FakeStorage();
  const seed = newGameSave(NOW);
  seed.collection = { 'Michele Castaldo': { collectedAt: NOW, level: 1, xp: 0 } };
  storage.setItem(SAVE_KEY, JSON.stringify(seed));
  const { store } = open(storage);
  const before = storage.getItem(SAVE_KEY);
  let writes = 0;
  storage.failSet = () => { writes++; return false; };
  store.updateSave(s => ({ ...s, equipped: { 'Michele Castaldo': { weapon: EQUIPMENT[0] } } }));
  assert.equal(storage.getItem(SAVE_KEY), before);
  assert.equal(writes, 0);
});

test('B4: updateSave non assegna due volte una sola copia', () => {
  const storage = new FakeStorage();
  const seed = newGameSave(NOW);
  seed.collection = { 'Michele Castaldo': { collectedAt: NOW, level: 1, xp: 0 }, 'Marco Manna': { collectedAt: NOW, level: 1, xp: 0 } };
  seed.inventory.items = ['Pugnale da Cucina'];
  seed.equipment = { 'Michele Castaldo': { weapon: 'Pugnale da Cucina' } };
  storage.setItem(SAVE_KEY, JSON.stringify(seed));
  const { store } = open(storage);
  const before = storage.getItem(SAVE_KEY);
  store.updateSave(s => ({ ...s, equipped: { ...s.equipped, 'Marco Manna': { weapon: EQUIPMENT[0] } } }));
  assert.equal(storage.getItem(SAVE_KEY), before);
  assert.equal(store.getState().save.equipped['Marco Manna']?.weapon, undefined);
});
