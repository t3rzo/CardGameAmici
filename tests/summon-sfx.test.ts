import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSummonSfx,
  highestPullRarity,
  rarityToSummonTier,
} from '../lib/audio/summon-sfx';

class MockAudioParam {
  value = 1;
  setValueAtTime(v: number) {
    this.value = v;
  }
  linearRampToValueAtTime(v: number) {
    this.value = v;
  }
  exponentialRampToValueAtTime(v: number) {
    this.value = v;
  }
}

function installMockAudioContext() {
  const oscCalls: Array<{ type: string; freq: number }> = [];
  const noiseCalls: number[] = [];

  class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = {};
    resume() {
      return Promise.resolve();
    }
    createGain() {
      return { gain: new MockAudioParam(), connect() {} };
    }
    createDynamicsCompressor() {
      return {
        threshold: new MockAudioParam(),
        knee: new MockAudioParam(),
        ratio: new MockAudioParam(),
        attack: new MockAudioParam(),
        release: new MockAudioParam(),
        connect() {},
      };
    }
    createWaveShaper() {
      return { curve: null as Float32Array | null, oversample: 'none', connect() {} };
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: new MockAudioParam(),
        Q: new MockAudioParam(),
        connect() {},
      };
    }
    createBuffer(_ch: number, len: number, sr: number) {
      return {
        sampleRate: sr,
        getChannelData: () => new Float32Array(len),
      };
    }
    createBufferSource() {
      return {
        buffer: null as unknown,
        connect() {},
        start() {
          noiseCalls.push(1);
        },
        stop() {},
      };
    }
    createOscillator() {
      const freq = new MockAudioParam();
      const osc = {
        type: 'sine',
        frequency: freq,
        connect() {},
        start() {
          oscCalls.push({ type: osc.type, freq: freq.value });
        },
        stop() {},
      };
      return osc;
    }
  }

  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;
  g.window = { AudioContext: MockAudioContext };
  return {
    oscCalls,
    noiseCalls,
    restore() {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
    },
  };
}

test('summon-sfx: mappatura tier e highestPullRarity', () => {
  assert.equal(rarityToSummonTier('comune'), 'standard');
  assert.equal(rarityToSummonTier('non-comune'), 'standard');
  assert.equal(rarityToSummonTier('raro'), 'rare');
  assert.equal(rarityToSummonTier('epico'), 'epic');
  assert.equal(rarityToSummonTier('leggendario'), 'legendary');
  assert.equal(rarityToSummonTier('mitico'), 'mythic');
  assert.equal(rarityToSummonTier('esotico'), 'mythic');
  assert.equal(rarityToSummonTier('segreto'), 'mythic');

  assert.equal(highestPullRarity(['comune', 'raro', 'epico']), 'epico');
  assert.equal(highestPullRarity(['comune', 'mitico', 'leggendario']), 'mitico');
  assert.equal(highestPullRarity(['mitico', 'segreto']), 'segreto');
});

test('summon-sfx: charge, shatter, reveal per rarità e ducking musica', () => {
  const mock = installMockAudioContext();
  try {
    const ducks: Array<{ amount: number; holdMs: number }> = [];
    const sfx = createSummonSfx({
      initialVolume: 0.9,
      initialMuted: false,
      onDuckMusic: (amount, holdMs) => ducks.push({ amount, holdMs }),
    });

    sfx.playBannerSwitch();
    assert.ok(mock.oscCalls.length >= 2, 'playBannerSwitch deve suonare chime');
    assert.ok(mock.noiseCalls.length >= 1, 'playBannerSwitch deve suonare whoosh');

    const beforeCharge = mock.oscCalls.length;
    sfx.playCharge(10, 'mitico');
    assert.ok(mock.oscCalls.length - beforeCharge >= 8, 'playCharge x10 mitico deve generare riser + meteore + surge');
    assert.ok(ducks.length >= 1, 'playCharge deve fare ducking sulla musica');

    const beforeReveal = mock.oscCalls.length;
    sfx.playCardReveal('mitico');
    assert.ok(mock.oscCalls.length - beforeReveal >= 8, 'playCardReveal mitico deve generare bass drop + shimmer');

    sfx.playSummaryFanfare('leggendario');
    sfx.stopAll();

    // Silenziato: nessuna nota né ducking
    sfx.setMuted(true);
    const mutedOscCount = mock.oscCalls.length;
    const mutedDucks = ducks.length;
    sfx.playShatter('mitico');
    sfx.playCardReveal('segreto');
    assert.equal(mock.oscCalls.length, mutedOscCount);
    assert.equal(ducks.length, mutedDucks);
  } finally {
    mock.restore();
  }
});
