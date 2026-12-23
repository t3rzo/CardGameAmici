import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatSfx, type CombatAttackVariant } from '../lib/audio/combat-sfx';

function createMockAudioContext() {
  const oscCalls: Array<{ type: OscillatorType; startHz: number; endHz: number | null; started: boolean }> = [];
  const noiseCalls: number[] = [];
  const shaperCurves: Float32Array[] = [];
  let compressorCreated = 0;
  let gainValue = 0;
  let closed = 0;

  const makeParam = (onSet?: (v: number) => void, onRamp?: (v: number) => void) => ({
    value: 0,
    setValueAtTime(v: number) {
      this.value = v;
      onSet?.(v);
    },
    linearRampToValueAtTime(v: number) {
      this.value = v;
      onRamp?.(v);
    },
    exponentialRampToValueAtTime(v: number) {
      this.value = v;
      onRamp?.(v);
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
      let curveRef: Float32Array | null = null;
      return {
        get curve() {
          return curveRef;
        },
        set curve(c: Float32Array | null) {
          curveRef = c;
          if (c) shaperCurves.push(c);
        },
        connect() {},
        disconnect() {},
      };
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
      const entry = { type: 'sine' as OscillatorType, startHz: 0, endHz: null as number | null, started: false };
      oscCalls.push(entry);
      const freq = makeParam(
        (v) => {
          if (!entry.startHz) entry.startHz = v;
        },
        (v) => {
          entry.endHz = v;
        },
      );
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
    shaperCurves,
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

test('combat-sfx: Fire Force SFX dinamici (varianti attacco/hit, block, special, ultimate, ko e ducking)', () => {
  const mock = createMockAudioContext();
  const ducks: Array<{ db: number; holdMs: number }> = [];
  const sfx = createCombatSfx({
    createContext: () => mock.ctx,
    hasUserActivation: () => true,
    onDuckMusic: (db, holdMs) => ducks.push({ db, holdMs }),
  });

  sfx.unlock();

  // Cycling dinamico automatico tra punch/kick/slash quando variant è omesso
  const beforeCycle = mock.oscCalls.length;
  sfx.playAttack();
  sfx.playAttack();
  sfx.playAttack();
  assert.ok(mock.oscCalls.length - beforeCycle >= 6, 'Il ciclo automatico deve generare 3 varianti distinte');

  // Varianti esplicite di attacco e impatto normale
  const variants: CombatAttackVariant[] = ['punch', 'slash', 'kick', 'heavy'];
  for (const variant of variants) {
    const o0 = mock.oscCalls.length;
    sfx.playAttack(variant);
    assert.ok(mock.oscCalls.length > o0, `playAttack(${variant}) deve avviare oscillatori`);
    const h0 = mock.oscCalls.length;
    sfx.playHit(false, variant);
    assert.ok(mock.oscCalls.length - h0 >= 3, `playHit(false, ${variant}) deve stratificare sub + crunch + accento`);
  }

  // Verifica saturazione asimmetrica Fire Force normalizzata entro [-1, 1]
  assert.ok(mock.shaperCurves.length > 0, 'Deve applicare WaveShaper Fire Force');
  for (const curve of mock.shaperCurves) {
    let maxAbs = 0;
    for (let i = 0; i < curve.length; i++) {
      const a = Math.abs(curve[i]);
      if (a > maxAbs) maxAbs = a;
    }
    assert.ok(maxAbs <= 1.001, 'La curva di saturazione non deve mai superare 0 dBFS');
  }

  // Critico Fire Force Bass Drop + ducking (-9 dB, 340 ms)
  ducks.length = 0;
  sfx.playHit(true, 'heavy');
  assert.deepEqual(ducks, [{ db: -9, holdMs: 340 }]);

  // Block normale e counter
  const b0 = mock.oscCalls.length;
  sfx.playBlock(false);
  const blockOscs = mock.oscCalls.length - b0;
  const b1 = mock.oscCalls.length;
  sfx.playBlock(true);
  const counterOscs = mock.oscCalls.length - b1;
  assert.ok(blockOscs >= 3, 'Block deve avere sub-thud + risonanze metalliche');
  assert.ok(counterOscs > blockOscs, 'Counter block deve aggiungere layer metallici extra');

  // Special cutin + impact su tutti i VFX
  ducks.length = 0;
  sfx.playSpecial('fire', 'cutin');
  assert.deepEqual(ducks, [{ db: -8, holdMs: 450 }]);

  const vfxKinds = ['fire', 'lightning', 'slash', 'shatter', 'shield', 'drain', 'flurry', 'burst'];
  for (const vfx of vfxKinds) {
    ducks.length = 0;
    const s0 = mock.oscCalls.length;
    sfx.playSpecial(vfx, 'impact');
    assert.ok(mock.oscCalls.length > s0, `playSpecial(${vfx}, impact) deve sintetizzare audio`);
    assert.deepEqual(ducks, [{ db: -7, holdMs: 280 }]);
  }

  // Ultimate cutin + impact catastrophic bass drop
  ducks.length = 0;
  const u0 = mock.oscCalls.length;
  sfx.playUltimate('fire', 'cutin');
  assert.ok(mock.oscCalls.length - u0 >= 5, 'Ultimate cutin deve avere riser multi-stadio');
  assert.deepEqual(ducks, [{ db: -12, holdMs: 700 }]);

  ducks.length = 0;
  const u1 = mock.oscCalls.length;
  sfx.playUltimate('slash', 'impact');
  assert.ok(mock.oscCalls.length - u1 >= 5, 'Ultimate impact deve stratificare bass drop + roar');
  assert.deepEqual(ducks, [{ db: -13, holdMs: 520 }]);

  // KO slow-motion sub drop
  ducks.length = 0;
  const k0 = mock.oscCalls.length;
  sfx.playKo();
  assert.ok(mock.oscCalls.length - k0 >= 3, 'playKo deve sintetizzare sub-drop e boato');
  assert.deepEqual(ducks, [{ db: -14, holdMs: 700 }]);

  // Da muto non deve chiamare onDuckMusic
  ducks.length = 0;
  sfx.setMuted(true);
  sfx.playUltimate('burst', 'impact');
  sfx.playKo();
  assert.equal(ducks.length, 0, 'SFX silenziato non deve eseguire ducking sulla musica');

  sfx.dispose();
});

test('combat-sfx: contesto assente o errore del browser non lancia eccezioni', () => {
  const sfx = createCombatSfx({
    createContext: () => {
      throw new Error('AudioContext non disponibile');
    },
  });
  assert.doesNotThrow(() => {
    sfx.unlock();
    sfx.playAttack('slash');
    sfx.playHit(true, 'heavy');
    sfx.playBlock(true);
    sfx.playSpecial('fire', 'cutin');
    sfx.playSpecial('lightning', 'impact');
    sfx.playUltimate('burst', 'cutin');
    sfx.playUltimate('shatter', 'impact');
    sfx.playKo();
    sfx.playPassive('surge');
    sfx.playSwitch();
    sfx.playVsClash();
    sfx.playUiConfirm();
    sfx.playCardRankMerge(3);
    sfx.playComboChainStep(2);
    sfx.playStanceLock(true);
    sfx.playPostureBreak();
    sfx.playTagAssist(true);
    sfx.playCardStrike(3, 'heavy');
    sfx.dispose();
  });
});

test('combat-sfx: Milestone 2 Fire Force SFX (rank merge, combo chain, stance lock, posture break, tag assist, rank escalation)', () => {
  const mock = createMockAudioContext();
  const ducks: Array<{ db: number; holdMs: number }> = [];
  const sfx = createCombatSfx({
    createContext: () => mock.ctx,
    hasUserActivation: () => true,
    onDuckMusic: (db, holdMs) => ducks.push({ db, holdMs }),
  });

  sfx.unlock();

  // Rank Merge ★2 vs ★3
  const m2Start = mock.oscCalls.length;
  sfx.playCardRankMerge(2);
  const m2Oscs = mock.oscCalls.length - m2Start;
  const m3Start = mock.oscCalls.length;
  sfx.playCardRankMerge(3);
  const m3Oscs = mock.oscCalls.length - m3Start;
  assert.ok(m2Oscs >= 4, 'Rank 2 merge deve sintetizzare sub-lock + arpeggio metallico');
  assert.ok(m3Oscs > m2Oscs, 'Rank 3 merge deve aggiungere armonica dorata extra');

  // Combo Chain ascending harmonic punch
  ducks.length = 0;
  const c1Start = mock.oscCalls.length;
  sfx.playComboChainStep(1);
  sfx.playComboChainStep(2);
  sfx.playComboChainStep(3);
  assert.ok(mock.oscCalls.length - c1Start >= 9, 'Catena Amici x1/x2/x3 deve stratificare punch ascendenti');
  assert.deepEqual(ducks, [{ db: -6, holdMs: 220 }]);

  // Stance Lock (base vs counter)
  const s0 = mock.oscCalls.length;
  sfx.playStanceLock(false);
  const baseStanceOscs = mock.oscCalls.length - s0;
  const s1 = mock.oscCalls.length;
  sfx.playStanceLock(true);
  assert.ok(mock.oscCalls.length - s1 > baseStanceOscs, 'Stance counter lock deve aggiungere armonica brillante');

  // Posture Break (ROTTO!) glass/armor shatter + Fire Force bass drop + ducking
  ducks.length = 0;
  const pb0 = mock.oscCalls.length;
  sfx.playPostureBreak();
  assert.ok(mock.oscCalls.length - pb0 >= 7, 'Posture Break deve sintetizzare sub-drop + cascata schegge vetro');
  assert.deepEqual(ducks, [{ db: -10, holdMs: 420 }]);

  // Tag-Assist (ATTACCO LEGATO! bonded vs standard)
  ducks.length = 0;
  const ta0 = mock.oscCalls.length;
  sfx.playTagAssist(false);
  const standardAssist = mock.oscCalls.length - ta0;
  const ta1 = mock.oscCalls.length;
  sfx.playTagAssist(true);
  assert.ok(mock.oscCalls.length - ta1 > standardAssist, 'ATTACCO LEGATO deve stratificare accordo armonico');
  assert.deepEqual(ducks, [{ db: -8, holdMs: 300 }]);

  // Rank ★1 / ★2 / ★3 escalated strike & hit bass
  ducks.length = 0;
  const r1 = mock.oscCalls.length;
  sfx.playCardStrike(1, 'slash');
  const r1Oscs = mock.oscCalls.length - r1;
  const r3 = mock.oscCalls.length;
  sfx.playCardStrike(3, 'slash');
  const r3Oscs = mock.oscCalls.length - r3;
  assert.ok(r3Oscs > r1Oscs, 'Rank 3 strike deve aggiungere sub-bass overdrive + shimmer');
  assert.deepEqual(ducks, [{ db: -7, holdMs: 260 }]);

  ducks.length = 0;
  const h3 = mock.oscCalls.length;
  sfx.playHit(false, 'heavy', 3);
  assert.ok(mock.oscCalls.length - h3 >= 5, 'Rank 3 hit deve aggiungere bass drop overdrive');
  assert.deepEqual(ducks, [{ db: -8, holdMs: 300 }]);

  sfx.dispose();
});
