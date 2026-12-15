import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projectedDropResult } from '../lib/game/battle-prep';
import { PVP_COST_CAP } from '../lib/game/pvp-rules';
import { cardCost, DEFAULT_COST_CAP, SQUAD_MAX_SIZE, validateSquad } from '../lib/game/squad';
import { findCard } from '../lib/data/cards';
import { createRoomService } from '../lib/multiplayer/service';
import { createMemoryRoomStore } from '../lib/multiplayer/store';

test('Budget 10: confine esatto 10 valido, 11 rifiutato, duplicati e >3 carte rifiutati', () => {
  assert.equal(PVP_COST_CAP, 10);
  assert.equal(DEFAULT_COST_CAP, 10);
  assert.equal(SQUAD_MAX_SIZE, 3);

  // Costo esatto 10: Ugo e Cesarini (mitico=6) + Marco e Cesarini (epico=4) = 10
  const exact10Two = validateSquad(['Ugo e Cesarini', 'Marco e Cesarini'], { costCap: DEFAULT_COST_CAP });
  assert.equal(exact10Two.ok, true);
  assert.equal(exact10Two.totalCost, 10);

  // Costo esatto 10 con 3 carte: Antonio e Bruno (raro=3) + Marco e Stepan (raro=3) + Stepan Maksyimiv (epico=4) = 10
  const exact10Three = validateSquad(['Antonio e Bruno', 'Marco e Stepan', 'Stepan Maksyimiv'], {
    costCap: DEFAULT_COST_CAP,
  });
  assert.equal(exact10Three.ok, true);
  assert.equal(exact10Three.totalCost, 10);

  // Costo 11: Ugo e Cesarini (6) + Antonio e Cesarini (leggendario=5) = 11 -> RIFIUTATO
  const over11 = validateSquad(['Ugo e Cesarini', 'Antonio e Cesarini'], { costCap: DEFAULT_COST_CAP });
  assert.equal(over11.ok, false);
  assert.equal(over11.totalCost, 11);
  assert.ok(over11.errors.some((e) => e.includes('11/10')));

  // Duplicati rifiutati anche entro budget
  const dup = validateSquad(['Michele Castaldo', 'Michele Castaldo'], { costCap: DEFAULT_COST_CAP });
  assert.equal(dup.ok, false);
  assert.ok(dup.errors.some((e) => /duplicata/i.test(e)));

  // Più di 3 carte rifiutate anche se costo totale <= 10 (1+1+1+2 = 5)
  const fourCards = validateSquad(
    ['Michele Castaldo', 'Michele e Bruno', 'Stepan e Cesarini', 'Antonio Marino'],
    { costCap: DEFAULT_COST_CAP },
  );
  assert.equal(fourCards.ok, false);
  assert.ok(fourCards.errors.some((e) => /Massimo 3/i.test(e)));

  // Squadra vuota rifiutata
  const empty = validateSquad([], { costCap: DEFAULT_COST_CAP });
  assert.equal(empty.ok, false);
});

test('projectedDropResult: blocca drop oltre Budget 10 e scambia senza duplicati', () => {
  const start = ['Ugo e Cesarini', 'Marco Manna']; // 6 + 3 = 9
  const reject = projectedDropResult(start, 2, 'Antonio Marino', { costCap: DEFAULT_COST_CAP }); // +2 = 11
  assert.equal(reject.ok, false);
  assert.equal(reject.totalCost, 11);
  assert.ok(reject.error && reject.error.includes('11/10'));

  const allow = projectedDropResult(start, 2, 'Michele Castaldo', { costCap: DEFAULT_COST_CAP }); // +1 = 10
  assert.equal(allow.ok, true);
  assert.equal(allow.totalCost, 10);
  assert.deepEqual(allow.nextSquad, ['Ugo e Cesarini', 'Marco Manna', 'Michele Castaldo']);

  // Swap interno senza duplicati
  const swap = projectedDropResult(allow.nextSquad, 0, 'Michele Castaldo', { costCap: DEFAULT_COST_CAP });
  assert.equal(swap.ok, true);
  assert.deepEqual(swap.nextSquad, ['Michele Castaldo', 'Marco Manna', 'Ugo e Cesarini']);
});

test('Server-authoritative validation: rifiuta payload manomessi, costo >10, carte inesistenti e tentativi di alzare il cap', async () => {
  const service = createRoomService(createMemoryRoomStore(), { clock: () => 1_700_000_000_000 });
  const created = await service.createRoom({ playerName: 'Host' });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const { code } = created.data.room;
  const p1Token = created.data.playerToken;

  // 1. Payload con oggetti manomessi (statistiche/costi falsificati)
  const tamperedObj = await service.applyAction(code, p1Token, {
    type: 'set_squad',
    squad: [{ name: 'Ugo e Cesarini', cost: 1, stats: { attack: 9999, health: 99999 } }],
  });
  assert.equal(tamperedObj.ok, false);
  assert.equal(tamperedObj.status, 400);

  // 2. Payload non-array
  const tamperedStr = await service.applyAction(code, p1Token, {
    type: 'set_squad',
    squad: 'Michele Castaldo',
  });
  assert.equal(tamperedStr.ok, false);
  assert.equal(tamperedStr.status, 400);

  // 3. Carta inesistente nel catalogo
  const fakeCard = await service.applyAction(code, p1Token, {
    type: 'set_squad',
    squad: ['Drago Inventato 9999'],
  });
  assert.equal(fakeCard.ok, false);
  assert.equal(fakeCard.status, 400);

  // 4. Budget 11 su set_squad e set_ready rifiutato lato server
  const overBudget = await service.applyAction(code, p1Token, {
    type: 'set_ready',
    ready: true,
    squad: ['Ugo e Cesarini', 'Antonio e Cesarini'], // 6 + 5 = 11
  });
  assert.equal(overBudget.ok, false);
  assert.equal(overBudget.status, 400);
  assert.equal(overBudget.code, 'invalid-squad');

  // 5. Squadra valida esattamente 10 accettata e normalizzata ai nomi canonici
  const lowerValid = await service.applyAction(code, p1Token, {
    type: 'set_squad',
    squad: ['ugo e cesarini', 'marco e cesarini'],
  });
  assert.equal(lowerValid.ok, true);
  if (!lowerValid.ok) return;
  assert.deepEqual(lowerValid.data.room.players.p1.squad, ['Ugo e Cesarini', 'Marco e Cesarini']);
  assert.equal(
    lowerValid.data.room.players.p1.squadCost,
    cardCost(findCard('Ugo e Cesarini')!) + cardCost(findCard('Marco e Cesarini')!),
  );
  assert.equal(lowerValid.data.room.settings.costCap, 10);
});
