import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as battle from '../lib/game/battle';
import * as zones from '../lib/data/zones';
import { ENEMIES } from '../lib/data/enemies';
import { createGameStore } from '../lib/game/store';
import { FakeStorage } from './fakeStorage';

function training() {
  const access = battle.resolveBattleZone('prova', 1);
  assert.equal(access.zone.id, 'prova', 'la prova deve essere riconosciuta anche al livello1');
  assert.equal(access.allowed, true);
  return access.zone;
}
function session() {
  const storage = new FakeStorage();
  const store = createGameStore(storage, { clock: () => 1800000000000 });
  store.updateSave(save => ({ ...save, xp: 250 }));
  return { storage, store, game: { ...store, snapshot: store.getState } };
}

test('prova100000HP: accesso a livello1 e nessuna interferenza con la progressione', () => {
  const zone = training();
  assert.ok(!zones.ZONES.some(z => z.id === zone.id));
  assert.ok(zones.BATTLE_ZONES.includes(zone));
  assert.ok(!battle.availableZones(16).includes(zone));
  assert.equal(battle.nextZone(16, 'trono'), null);
  assert.equal(battle.nextZone(16, 'prova'), null);
  assert.equal(battle.nextZone(12, 'torre')?.id, 'lungomare');
});
test('prova: avversario fisso100000HP, nessuna estrazione boss e copie isolate', () => {
  const zone = training();
  const noRng = () => { throw Error('la prova non deve estrarre nemici o premi'); };
  const a = battle.pickEnemy(zone, noRng);
  assert.equal(a.nome, 'Avversario di prova');
  assert.equal(a.stats.health, 100000);
  assert.ok(a.stats.attack > 0, 'risponde per attivare passive a bassa vita');
  assert.ok(!ENEMIES.some(e => e.nome === a.nome), 'mai nei fallback degli incontri normali');
  a.stats.health = 1;
  assert.equal(battle.pickEnemy(zone, noRng).stats.health, 100000);
});
for (const victory of [true, false]) {
  test(`prova ${victory ? 'vittoria' : 'sconfitta o interruzione'}: nessuna scrittura, premio, giornaliera o perditaXP`, () => {
    const zone = training();
    const { storage, store, game } = session();
    const before = structuredClone(store.getState());
    const persisted = new Map(storage.data);
    let writes = 0;
    storage.failSet = () => { writes++; return false; };
    const outcome = battle.applyBattleOutcome(game, battle.pickEnemy(zone), zone, victory, () => { throw Error('nessun sorteggio premi'); });
    assert.deepEqual(outcome, { training: true, victory });
    assert.deepEqual(store.getState(), before);
    assert.deepEqual(storage.data, persisted);
    assert.equal(writes, 0);
  });
}
test('gli esiti normali continuano ad accreditare premi e applicare la perditaXP', () => {
  assert.equal(typeof battle.applyBattleOutcome, 'function', 'manca la gestione condivisa degli esiti');
  const { store, game } = session();
  const initial = store.getState();
  const win = battle.applyBattleOutcome(game, ENEMIES[0], zones.ZONES[0], true, () => .99);
  assert.ok(!('training' in win) && win.victory);
  assert.equal(win.result.xpGain, 20);
  assert.equal(store.getState().save.level, 2);
  assert.equal(store.getState().save.xp, 70);
  assert.equal(store.getState().currency, initial.currency + 12);
  const loss = battle.applyBattleOutcome(game, ENEMIES[0], zones.ZONES[0], false);
  assert.ok(!('training' in loss) && !loss.victory);
  assert.equal(loss.lostXp, 7);
  assert.equal(store.getState().save.xp, 63);
});
