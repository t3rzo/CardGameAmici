import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTransformationAudio } from '../lib/transformation-audio';

class Param { value = 0; setValueAtTime(v: number) { this.value = v; } linearRampToValueAtTime() {} exponentialRampToValueAtTime() {} }
class Node { gain = new Param(); frequency = new Param(); type = ''; buffer: unknown; loop = false; starts = 0; stops = 0; disconnects = 0; startTimes: number[] = []; stopTimes: number[] = []; onended: (() => void) | null = null;
  connect() {} disconnect() { this.disconnects++; } start(time = 0) { this.starts++; this.startTimes.push(time); } stop(time = 0) { this.stops++; this.stopTimes.push(time); }
}
class Context {
  state = 'running'; currentTime = 10; sampleRate = 64; destination = {}; nodes: Node[] = []; closed = 0; resumed = 0;
  make() { const n = new Node(); this.nodes.push(n); return n; }
  createGain() { return this.make(); } createOscillator() { return this.make(); } createBufferSource() { return this.make(); }
  createBuffer(_channels: number, length: number) { return { getChannelData: () => new Float32Array(length) }; }
  resume() { this.resumed++; return Promise.resolve(); } close() { this.closed++; return Promise.resolve(); }
}

test('trasformazione più lunga: carica e scariche restano sincronizzate per tutti i cinque secondi', () => {
  const ctx = new Context();
  const audio = createTransformationAudio(() => ctx as unknown as AudioContext);
  audio.unlock(); audio.play();
  const voices = ctx.nodes.filter(n => n.starts);
  assert.equal(voices.length, 3);
  for (const voice of voices) assert.equal(voice.stopTimes[0] - voice.startTimes[0], 5);
  audio.dispose();
});

test('audio: volume e mute immediati, stop e dispose cancellano tutte le sorgenti', () => {
  const ctx = new Context();
  const audio = createTransformationAudio(() => ctx as unknown as AudioContext);
  audio.setVolume(.4); audio.unlock(); audio.play();
  assert.ok(ctx.nodes.some(n => n.starts === 1));
  const bus = ctx.nodes[0]; assert.equal(bus.gain.value, .4);
  audio.setMuted(true); assert.equal(bus.gain.value, 0);
  audio.setMuted(false); assert.equal(bus.gain.value, .4);
  audio.setVolume(2); assert.equal(bus.gain.value, 1);
  audio.stop();
  for (const node of ctx.nodes.filter(n => n.starts)) assert.ok(node.stops >= 1);
  audio.dispose(); assert.equal(ctx.closed, 1);
  const count = ctx.nodes.length; audio.play(); assert.equal(ctx.nodes.length, count);
});

test('audio silenziato o sospeso: nessun suono accodato al clic successivo', async () => {
  const ctx = new Context(); ctx.state = 'suspended';
  let creations = 0;
  const audio = createTransformationAudio(() => { creations++; return ctx as unknown as AudioContext; });
  audio.setMuted(true); audio.play(); assert.equal(creations, 0);
  audio.setMuted(false); audio.unlock(); assert.equal(ctx.resumed, 1);
  audio.play(); assert.equal(ctx.nodes.length, 0);
  ctx.state = 'running'; await Promise.resolve(); assert.equal(ctx.nodes.length, 0);
  audio.setVolume(0); audio.play(); assert.equal(ctx.nodes.length, 0);
  audio.dispose();
});

test('audio non disponibile: nessuna eccezione né dipendenza dal completamento sonoro', () => {
  const audio = createTransformationAudio(() => { throw Error('API assente'); });
  assert.doesNotThrow(() => { audio.unlock(); audio.play(); audio.stop(); audio.dispose(); });
});


test('audio ki: precarica il campione senza suonare e lo riproduce una volta sul clock della trasformazione', async () => {
  const ctx = new Context();
  const buffer = {} as AudioBuffer;
  let loads = 0;
  const audio = createTransformationAudio(() => ctx as unknown as AudioContext, async () => { loads++; return buffer; });
  audio.unlock(); audio.unlock();
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(loads, 1);
  assert.equal(ctx.nodes.filter(n => n.starts).length, 0);
  audio.play();
  const sources = ctx.nodes.filter(n => n.starts);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].buffer, buffer);
  assert.equal(sources[0].startTimes[0], 10);
  assert.equal(sources[0].stopTimes[0], 15);
  audio.setMuted(true); assert.equal(ctx.nodes[0].gain.value, 0);
  audio.stop(); assert.equal(sources[0].stops, 2);
  audio.dispose();
});

test('audio ki: caricamento tardivo non riavvia il suono dopo stop o dispose', async () => {
  const ctx = new Context();
  let finish!: (buffer: AudioBuffer) => void;
  const audio = createTransformationAudio(() => ctx as unknown as AudioContext, () => new Promise(resolve => { finish = resolve; }));
  audio.unlock();
  await Promise.resolve();
  audio.play(); // fallback subito, senza attendere la rete né spostare il combattimento.
  assert.equal(ctx.nodes.filter(n => n.starts).length, 3);
  audio.stop(); audio.dispose();
  const count = ctx.nodes.length;
  finish({} as AudioBuffer);
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(ctx.nodes.length, count);
  audio.play(); assert.equal(ctx.nodes.length, count);
});

test('audio ki: asset non disponibile conserva il fallback e non produce rejection non gestite', async () => {
  const ctx = new Context();
  const audio = createTransformationAudio(() => ctx as unknown as AudioContext, async () => { throw Error('offline'); });
  audio.unlock();
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.doesNotThrow(() => audio.play());
  assert.equal(ctx.nodes.filter(n => n.starts).length, 3);
  audio.dispose();
});
