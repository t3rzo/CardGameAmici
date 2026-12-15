import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatSfx } from '../lib/audio/combat-sfx';

function createMockAudioContext() {
  const oscCalls: Array<{ type: OscillatorType; startHz: number; started: boolean }> = [];
  const noiseCalls: number[] = [];
  let compressorCreated = 0;
  let gainValue = 0;
  let closed = 0;

  const makeParam = (onSet?: (v: number) => void) => ({
    value: 0,
    setValueAtTime(v: number) {
      this.value = v;
      onSet?.(v);
    },
    linearRampToValueAtTime(v: number) {
      this.value = v;
    },
    exponentialRampToValueAtTime(v: number) {
      this.value = v;
    },
    setTargetAtTime(v: number) {
      this.value = v;
      onSet?.(v);
    },
  });

  const ctx = {
    state: 'running' as AudioContextState,
    currentTime: 10,
    sampleRate: 44100,
    destination: {},
    createGain() {
      const g = makeParam((v) => {
        gainValue = v;
      });
      return {
        get gain() {
          return g;
        },
        connect() {},
        disconnect() {},
      };
    },
    createDynamicsCompressor() {
      compressorCreated++;
      return {
        threshold: makeParam(),
        knee: makeParam(),
        ratio: makeParam(),
        attack: makeParam(),
        release: makeParam(),
        connect() {},
        disconnect() {},
      };
    },
    createWaveShaper() {
      return { curve: null as Float32Array | null, connect() {}, disconnect() {} };
    },
    createBiquadFilter() {
      return {
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(),
        Q: makeParam(),
        connect() {},
        disconnect() {},
      };
    },
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createBufferSource() {
      return {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start() {
          noiseCalls.push(1);
        },
        stop() {},
      };
    },
    createOscillator() {
      const entry = { type: 'sine' as OscillatorType, startHz: 0, started: false };
      oscCalls.push(entry);
      const freq = makeParam((v) => {
        if (!entry.startHz) entry.startHz = v;
      });
      return {
        get type() {
          return entry.type;
        },
        set type(v: OscillatorType) {
          entry.type = v;
        },
        frequency: freq,
        onended: null as (() => void) | null,
        connect() {},
        disconnect() {},
        start() {
          entry.started = true;
        },
        stop() {},
      };
    },
    resume() {
      return Promise.resolve();
    },
    close() {
      closed++;
      return Promise.resolve();
    },
  };

  return {
    ctx: ctx as unknown as AudioContext,
    oscCalls,
    noiseCalls,
    getCompressorCount: () => compressorCreated,
    getGainValue: () => gainValue,
    getClosed: () => closed,
  };
}

test('combat-sfx: sintetizza layer con limiter master, variazione pitch e supporto crit/passive/switch', () => {
  let clock = 1000;
  const mock = createMockAudioContext();
  const sfx = createCombatSfx({
    createContext: () => mock.ctx,
    now: () => clock,
    hasUserActivation: () => true,
  });

  sfx.unlock();
  assert.equal(mock.getCompressorCount(), 1);

  sfx.playAttack();
  sfx.playHit(false);
  const afterNormalHit = mock.oscCalls.length;
  sfx.playHit(true);
  assert.ok(mock.oscCalls.length - afterNormalHit >= 4, 'Il critico deve sintetizzare piu layer armonici');

  sfx.playPassive('founder');
  sfx.playPassive('siphon');
  sfx.playPassive('counter');
  sfx.playPassive('bleed');
  sfx.playSwitch();
  sfx.playVsClash();
  sfx.playHeal();
  sfx.playVictory();
  sfx.playDefeat();
  sfx.playTurnReady();
  const countAfterFirstTurn = mock.oscCalls.length;
  sfx.playTurnReady(); // cooldown 280ms: non spamma
  assert.equal(mock.oscCalls.length, countAfterFirstTurn);

  clock += 350;
  sfx.playUiHover();
  const countAfterHover = mock.oscCalls.length;
  sfx.playUiHover(); // cooldown 95ms: non spamma
  assert.equal(mock.oscCalls.length, countAfterHover);

  sfx.playUiConfirm();
  assert.ok(mock.noiseCalls.length >= 4, 'Deve usare noise filtrato per attacchi, impatti e cambio Amico');

  sfx.setMuted(true);
  const mutedCount = mock.oscCalls.length;
  sfx.playHit(true);
  assert.equal(mock.oscCalls.length, mutedCount, 'Da silenziato non deve avviare oscillatori');

  sfx.dispose();
  assert.equal(mock.getClosed(), 1);
});

test('combat-sfx: contesto assente o errore del browser non lancia eccezioni', () => {
  const sfx = createCombatSfx({
    createContext: () => {
      throw new Error('AudioContext non disponibile');
    },
  });
  assert.doesNotThrow(() => {
    sfx.unlock();
    sfx.playAttack();
    sfx.playHit(true);
    sfx.playPassive('surge');
    sfx.playSwitch();
    sfx.playVsClash();
    sfx.playUiConfirm();
    sfx.dispose();
  });
});
