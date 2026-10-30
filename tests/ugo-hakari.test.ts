import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as fx from '../lib/ugo-fx';

test('Hakari: verde globale soltanto per Jackpot attivo, mai dominio o esito concluso', () => {
  assert.equal(typeof fx.ugoGlobalJackpot, 'function');
  assert.equal(fx.ugoGlobalJackpot('jackpot', false), true);
  for (const phase of ['normal', 'domain', 'rest'] as const) assert.equal(fx.ugoGlobalJackpot(phase, false), false);
  assert.equal(fx.ugoGlobalJackpot('jackpot', true), false);
});
test('soldi: budget abbondante ma limitato su desktop/mobile e statico con movimento ridotto', () => {
  assert.equal(typeof fx.ugoMoneyBudget, 'function');
  assert.equal(fx.ugoMoneyBudget(1280, false), 96);
  assert.equal(fx.ugoMoneyBudget(320, false), 48);
  assert.equal(fx.ugoMoneyBudget(1280, true), 0);
});
test('banconote: moto deterministico, distinto e finito senza consumare RNG del combattimento', () => {
  assert.equal(typeof fx.ugoBanknotePose, 'function');
  const saved = Math.random;
  Math.random = () => { throw Error('nessun RNG di gioco per i soldi'); };
  try {
    const first = fx.ugoBanknotePose(0, 1000, 320, 900);
    assert.deepEqual(first, fx.ugoBanknotePose(0, 1000, 320, 900));
    assert.notDeepEqual(first, fx.ugoBanknotePose(1, 1000, 320, 900));
    assert.notDeepEqual(first, fx.ugoBanknotePose(0, 2000, 320, 900));
    for (let i = 0; i < 96; i++) {
      const p = fx.ugoBanknotePose(i, 123456, 1280, 900);
      assert.ok(Object.values(p).every(Number.isFinite));
      assert.ok(p.width >= 24 && p.width <= 72);
      assert.ok(p.opacity >= .2 && p.opacity <= .75);
    }
  } finally { Math.random = saved; }
});
