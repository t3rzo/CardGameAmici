import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../lib/data/cards';
import { GODOT_CHARACTER_FIGHTERS, GODOT_TRAINING_DUMMY, supportsGodotBattle } from '../lib/godot-battle';
import {
  characterSandboxActions,
  computeTrainingDummyDamage,
  DEFAULT_TRAINING_SANDBOX_CONFIG,
  isFixedTrainingDamage,
  TRAINING_DAMAGE_OPTIONS,
} from '../lib/game/training-sandbox';

test('supportsGodotBattle abilita tutti i personaggi animati contro il Manichino in prova', () => {
  for (const fighter of GODOT_CHARACTER_FIGHTERS) {
    assert.equal(supportsGodotBattle(fighter, GODOT_TRAINING_DUMMY, 'prova'), true, `${fighter} vs dummy in prova`);
    assert.equal(supportsGodotBattle(fighter, GODOT_TRAINING_DUMMY, 'foresta'), false, `${fighter} vs dummy fuori prova`);
  }
  assert.equal(supportsGodotBattle('Stepan Maksyimiv', GODOT_TRAINING_DUMMY, 'prova'), false);
});

test('computeTrainingDummyDamage calcola esattamente 1 HP, percentuali 10%-70%, normale e letale', () => {
  assert.equal(DEFAULT_TRAINING_SANDBOX_CONFIG.dummyMode, 'attack');
  assert.equal(isFixedTrainingDamage('normal'), false);
  assert.equal(isFixedTrainingDamage('20pct'), true);

  assert.equal(computeTrainingDummyDamage('normal', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 42);
  assert.equal(computeTrainingDummyDamage('1hp', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 1);
  assert.equal(computeTrainingDummyDamage('10pct', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 20);
  assert.equal(computeTrainingDummyDamage('20pct', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 40);
  assert.equal(computeTrainingDummyDamage('35pct', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 70);
  assert.equal(computeTrainingDummyDamage('50pct', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 100);
  assert.equal(computeTrainingDummyDamage('70pct', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }), 140);
  assert.ok(computeTrainingDummyDamage('lethal', { normalDamage: 42, playerHp: 200, playerMaxHp: 200 }) >= 200);
  assert.equal(TRAINING_DAMAGE_OPTIONS.length, 8);
});

test('characterSandboxActions copre tutti i 25 personaggi del catalogo con pulsanti dedicati', () => {
  for (const card of CARDS) {
    const actions = characterSandboxActions(card.name);
    assert.ok(actions.length >= 2, `${card.name} deve avere almeno 2 azioni di prova`);
  }
  assert.ok(characterSandboxActions('Michele Castaldo').some((a) => a.id === 'michele-transform'));
  assert.ok(characterSandboxActions('Michele Castaldo').some((a) => a.id === 'michele-founder'));
  assert.ok(characterSandboxActions('Marco Manna').some((a) => a.id === 'marco-ira'));
  assert.ok(characterSandboxActions('Antonio Marino').some((a) => a.id === 'antonio-canine-entry'));
  assert.ok(characterSandboxActions('Ugo e Cesarini').some((a) => a.id === 'ugo-slot-jackpot'));
  assert.ok(characterSandboxActions('Ugo e Cesarini').some((a) => a.id === 'ugo-open-domain'));
});
