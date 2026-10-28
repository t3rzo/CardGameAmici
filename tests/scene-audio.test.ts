import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSceneAudio } from '../lib/scene-audio';

const tick = () => new Promise<void>(done => setImmediate(done));
const cues = { hit: { src: '/hit.m4a', duration: .5 }, win: { src: '/win.m4a', duration: 2 } };
function setup() {
  const sources: Array<{ buffer: unknown; starts: number[]; stops: number; disconnected: boolean }> = [];
  const gain = { value: 0 };
  let clock = 0, resumes = 0, closes = 0, loads = 0;
  const ctx = {
    state: 'running', currentTime: 20, destination: {},
    createGain: () => ({ gain, connect() {}, disconnect() {} }),
    createBufferSource() {
      const node = { buffer: null as unknown, starts: [] as number[], stops: 0, disconnected: false,
        connect() {}, disconnect() { this.disconnected = true; }, start(time: number) { this.starts.push(time); }, stop() { this.stops++; }, onended: null as (() => void) | null };
      sources.push(node); return node;
    },
    resume() { resumes++; return Promise.resolve(); },
    close() { closes++; return Promise.resolve(); },
  };
  const buffers = { '/hit.m4a': {} as AudioBuffer, '/win.m4a': {} as AudioBuffer };
  const options = { createContext: () => ctx as unknown as AudioContext, now: () => clock,
    load: async (_ctx: AudioContext, src: string) => { loads++; return buffers[src as keyof typeof buffers]; } };
  return { ctx, sources, gain, options, buffers, later: (time: number) => { clock = time; }, counts: () => ({ resumes, closes, loads }) };
}

test('campioni: preload unico e silenzioso, play immediato sul clock e sostituzione senza sovrapposizioni', async () => {
  const e = setup(); const sound = createSceneAudio(cues, e.options);
  sound.preload(); sound.preload(); await tick();
  assert.equal(e.counts().loads, 2); assert.equal(e.sources.length, 0);
  sound.play('hit'); assert.equal(e.sources[0].buffer, e.buffers['/hit.m4a']); assert.deepEqual(e.sources[0].starts, [20]);
  sound.play('win'); assert.equal(e.sources[0].stops, 2); // stop programmato + interruzione anticipata. assert.equal(e.sources[0].disconnected, true);
  assert.equal(e.sources[1].buffer, e.buffers['/win.m4a']); sound.dispose(); assert.equal(e.counts().closes, 1);
});

test('campioni: rete tardiva o fallita non accoda mai il suono e non blocca le azioni', async () => {
  const e = setup(); let finish!: (buffer: AudioBuffer) => void;
  const sound = createSceneAudio({ hit: cues.hit }, { ...e.options, load: () => new Promise(done => { finish = done; }) });
  sound.preload(); await tick(); sound.play('hit'); sound.stop(); finish({} as AudioBuffer); await tick();
  assert.equal(e.sources.length, 0); sound.play('hit'); assert.equal(e.sources.length, 1); sound.dispose();
  const failed = createSceneAudio(cues, { ...e.options, load: async () => { throw Error('404'); } });
  failed.preload(); await tick(); assert.doesNotThrow(() => failed.play('hit')); assert.equal(e.sources.length, 1); failed.dispose();
});

test('campioni: mute/volume live e dispose annullano sorgenti e richieste future', async () => {
  const e = setup(); const sound = createSceneAudio(cues, e.options); sound.preload(); await tick();
  sound.setVolume(.4); sound.play('hit'); assert.equal(e.gain.value, .4);
  sound.setMuted(true); assert.equal(e.gain.value, 0); sound.play('win'); assert.equal(e.sources.length, 1);
  sound.setMuted(false); sound.setVolume(2); assert.equal(e.gain.value, 1);
  sound.setVolume(NaN); assert.equal(e.gain.value, 0); sound.play('hit'); assert.equal(e.sources.length, 1);
  sound.dispose(); sound.unlock(); sound.play('win'); assert.equal(e.sources.length, 1);
});

test('campioni: resume rapido conserva il primo gesto; resume tardivo e stop non fanno partire suoni arretrati', async () => {
  const e = setup(); const sound = createSceneAudio(cues, e.options); sound.preload(); await tick();
  let resume!: () => void; e.ctx.state = 'suspended'; e.ctx.resume = () => new Promise<void>(done => { resume = done; });
  sound.unlock(); sound.play('hit'); assert.equal(e.sources.length, 0);
  e.ctx.state = 'running'; resume(); await tick(); assert.equal(e.sources.length, 1);
  e.ctx.state = 'suspended'; sound.unlock(); sound.play('win'); e.later(500); e.ctx.state = 'running'; resume(); await tick();
  assert.equal(e.sources.length, 1);
  e.ctx.state = 'suspended'; sound.unlock(); sound.play('win'); sound.stop(); e.ctx.state = 'running'; resume(); await tick();
  assert.equal(e.sources.length, 1); sound.dispose();
});

test('campioni: API audio assente o constructor fallito restano opzionali', () => {
  const sound = createSceneAudio(cues, { createContext: () => { throw Error('Audio assente'); } });
  assert.doesNotThrow(() => { sound.preload(); sound.unlock(); sound.play('hit'); sound.dispose(); });
});
