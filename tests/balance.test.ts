import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../lib/data/cards';
import { EQUIPMENT } from '../lib/data/equipment';
import { ZONES } from '../lib/data/zones';
import { RARITIES, rarityRank } from '../lib/rarity';
import { calcDamage, pickEnemy } from '../lib/game/battle';
import { genStats, sumStats } from '../lib/game/stats';
import { equippedPlayer, LOADOUTS, matchup } from '../scripts/balance-report';

test('bilanciamento: stesso budget per rarita con profili diversi e budget sempre crescente', () => {
  let previous = 0;
  for (const rarity of RARITIES) {
    const profiles = ['Alfa', 'Beta', ...CARDS.filter(c => c.rarity === rarity).map(c => c.name)].map(name => genStats(name, rarity));
    const totals = profiles.map(sumStats);
    assert.equal(new Set(totals).size, 1, rarity);
    assert.ok(totals[0] > previous, rarity);
    assert.ok(new Set(profiles.map(p => JSON.stringify(p))).size > 1, `${rarity}: profili distinti`);
    for (const p of profiles) assert.ok(Math.max(...Object.values(p)) - Math.min(...Object.values(p)) <= 12, rarity);
    previous = totals[0];
  }
});

test('bilanciamento: gli oggetti piu rari aumentano il budget nello stesso slot', () => {
  // Budget di confronto esplicito: ATK+DEF+HP/5+SPD/2+100*CRIT.
  const budget = (i: typeof EQUIPMENT[number]) => (i.bonus.attack ?? 0) + (i.bonus.defense ?? 0) + (i.bonus.health ?? 0) / 5 + (i.bonus.speed ?? 0) / 2 + (i.crit ?? 0) * 100;
  for (const slot of ['weapon','armor','accessory']) {
    const items = EQUIPMENT.filter(i => i.slot === slot).sort((a,b) => rarityRank(a.rarity) - rarityRank(b.rarity));
    for (let i = 1; i < items.length; i++) assert.ok(budget(items[i]) > budget(items[i-1]), `${items[i].nome} deve migliorare ${items[i-1].nome}`);
  }
});

test('bilanciamento: il boss e piu forte dei normali della propria zona', () => {
  for (const zone of ZONES) {
    const boss = pickEnemy(zone, () => 0);
    for (const name of zone.enemyPool.filter(n => n !== zone.boss)) {
      const normal = pickEnemy({ ...zone, boss: undefined, enemyPool: [name] }, () => 0);
      assert.ok(boss.stats.attack >= normal.stats.attack && boss.stats.health > normal.stats.health, `${zone.id}: ${boss.nome} vs ${normal.nome}`);
    }
  }
});

test('bilanciamento: set massimo migliora una segreta senza raddoppiare attacco o annullare Torre', () => {
  const normal = pickEnemy({ ...ZONES[2], boss: undefined, enemyPool: ['Umberto il Dio'] }, () => 0);
  for (const card of CARDS.filter(c => c.rarity === 'segreto')) {
    const p = equippedPlayer(card, LOADOUTS.max);
    assert.ok(p.attack > card.stats.attack && p.attack <= card.stats.attack * 1.5, card.name);
    assert.ok(p.critChance > .1 && p.critChance <= .35, card.name);
    assert.ok(calcDamage(normal.stats.attack, p.defense, () => .99).dmg >= p.health * .025, card.name);
  }
});

test('bilanciamento: le comuni possono vincere in Foresta senza oggetti', () => {
  const enemy = pickEnemy(ZONES[0], (() => {let i=0;return () => i++ ? 0 : .99})());
  for (const card of CARDS.filter(c => c.rarity === 'comune')) {
    const r = matchup(equippedPlayer(card, []), enemy.stats, card.name, 1000);
    assert.ok(r.winPct >= 60, `${card.name}: ${r.winPct}%`);
  }
});

test('bilanciamento: boss Torre affrontabile con epiche/leggendarie equipaggiate e non automatico', () => {
  const enemy = pickEnemy(ZONES[2], () => 0);
  const rows = CARDS.filter(c => ['epico','leggendario'].includes(c.rarity)).map(card => ({ name:card.name, ...matchup(equippedPlayer(card, LOADOUTS.torre), enemy.stats, card.name, 1000) }));
  const mean = rows.reduce((sum,r) => sum + r.winPct,0) / rows.length;
  assert.ok(mean >= 50 && mean <= 85, `media ${mean}%`);
  for (const row of rows) assert.ok(row.winPct >= 35, `${row.name}: muro ${row.winPct}%`);
});

test('bilanciamento: Matteo in Citta resta una sfida per le rare equipaggiate senza alterare il boss Foresta', () => {
  const city = pickEnemy({ ...ZONES[1], boss: undefined, enemyPool: ['Matteo Iazzetta'] }, () => 0);
  const forest = pickEnemy(ZONES[0], () => 0);
  const rareCards = CARDS.filter(c => c.rarity === 'raro');
  const results = rareCards.map(card => matchup(equippedPlayer(card, LOADOUTS.città), city.stats, card.name, 1000));
  const mean = results.reduce((sum,r) => sum + r.winPct,0) / results.length;
  assert.ok(mean >= 80 && mean <= 95, `Matteo Citta: ${mean}%`);
  assert.ok(results.every(r => r.winPct >= 65));
  assert.equal(city.nome, forest.nome);
  assert.ok(city.stats.health > forest.stats.health);
  city.stats.health = 1;
  assert.ok(pickEnemy({ ...ZONES[1], boss: undefined, enemyPool: ['Matteo Iazzetta'] }, () => 0).stats.health > 1, 'catalogo non mutato da uno scontro');
});
