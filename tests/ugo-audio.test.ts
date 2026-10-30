import test from 'node:test';
import assert from 'node:assert/strict';
import { createUgoAudio } from '../lib/ugo-audio';

class Param {
  value = 1;
  events: Array<[string, number, number]> = [];
  setValueAtTime(value: number, time: number) { this.value = value; this.events.push(['set', value, time]); }
  exponentialRampToValueAtTime(value: number, time: number) { assert.ok(value > 0); this.value = value; this.events.push(['exp', value, time]); }
  cancelScheduledValues(time: number) { this.events.push(['cancel', 0, time]); }
  cancelAndHoldAtTime(time: number) { this.events.push(['hold', 0, time]); }
}
class Gain { gain = new Param(); connect() {} disconnect() {} }
class Source {
  buffer: unknown; loop = false; loopEnd = 0; onended: (() => void) | null = null;
  starts: number[] = []; stops: number[] = []; gain?: Gain;
  connect(gain: Gain) { this.gain = gain; } disconnect() {}
  start(time: number) { this.starts.push(time); } stop(time = 0) { this.stops.push(time); }
}
class Context {
  state: AudioContextState = 'suspended'; currentTime = 10; destination = {};
  sources: Source[] = []; gains: Gain[] = []; calls: string[] = [];
  resumeGate?: Promise<void>;
  createGain() { const gain = new Gain(); this.gains.push(gain); return gain; }
  createBufferSource() { const source = new Source(); this.sources.push(source); return source; }
  async resume() { this.calls.push('resume'); await this.resumeGate; this.state = 'running'; }
  async suspend() { this.calls.push('suspend'); this.state = 'suspended'; }
  async close() { this.calls.push('close'); this.state = 'closed'; }
}
class Visibility {
  visibilityState = 'visible'; handler?: () => void;
  addEventListener(_name: string, callback: () => void) { this.handler = callback; }
  removeEventListener() { this.handler = undefined; }
  set(value: string) { this.visibilityState = value; this.handler?.(); }
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
function setup() {
  const context = new Context(), visibility = new Visibility();
  let loads = 0;
  const audio = createUgoAudio({ createContext: () => context as unknown as AudioContext,
    load: async () => { loads++; return { duration: 25.6 } as AudioBuffer; },
    visibility: visibility as unknown as Document });
  return { audio, context, visibility, loads: () => loads };
}
async function ready() { const fixture = setup(); fixture.audio.preload(); fixture.audio.unlock(); await flush(); return fixture; }

test('preloads once, reuses buffers and creates fresh sources for repeated effects', async () => {
  const { audio, context, loads } = await ready();
  audio.preload(); const count = loads();
  audio.play('normal'); audio.play('normal');
  assert.equal(loads(), count); assert.equal(context.sources.length, 2);
  assert.equal(context.sources[0].buffer, context.sources[1].buffer);
  assert.ok(context.sources[0].stops.at(-1)! <= 10.081);
  audio.dispose();
});
test('does not queue effects before buffers are available or when muted', async () => {
  const { audio, context } = setup(); audio.unlock(); await flush(); audio.play('normal');
  audio.preload(); await flush(); assert.equal(context.sources.length, 0);
  audio.setMuted(true); audio.play('normal'); assert.equal(context.sources.length, 0);
  audio.setVolume(0); audio.setMuted(false); audio.play('normal'); assert.equal(context.sources.length, 0);
  audio.setVolume(.8); audio.play('normal'); assert.equal(context.sources.length, 1);
  audio.dispose();
});
test('slot stop clacks preserve the independent spinning reels', async () => {
  const { audio, context } = await ready(); audio.play('slot-spin'); audio.play('slot-stop', 1500);
  assert.equal(context.sources[1].starts[0], 11.5);
  assert.equal(context.sources[0].stops[0], 13);
  audio.play('slot-pair'); assert.ok(context.sources[0].stops.at(-1)! < 10.1);
  audio.dispose();
});
test('music switches tracks and dice/coin ducking use strictly positive exponential ramps', async () => {
  const { audio, context } = await ready(); audio.setMusic('domain');
  assert.equal(context.sources[0].loop, true);
  audio.play('dice-positive');
  const duck = context.gains.flatMap(g => g.gain.events);
  assert.ok(duck.some(([kind, value, time]) => kind === 'exp' && Math.abs(value - 10 ** (-6 / 20)) < .001 && time === 10.05));
  assert.ok(duck.some(([kind, value, time]) => kind === 'exp' && value === 1 && time === 10.75));
  audio.play('coin');
  assert.ok(context.gains.flatMap(g => g.gain.events).some(([kind, value, time]) => kind === 'exp' && Math.abs(value - 10 ** (-10 / 20)) < .001 && time === 10.04));
  audio.setMusic('jackpot'); assert.equal(context.sources.at(-1)?.loop, true);
  assert.ok(context.sources[0].stops.length > 0); audio.dispose();
});
test('death takes priority over late cosmetic cues and cutTail fades a foreground voice', async () => {
  const { audio, context } = await ready(); audio.play('death'); audio.play('normal');
  assert.equal(context.sources.length, 1); audio.cutTail();
  assert.ok(context.sources[0].gain!.gain.events.some(([kind, value, time]) => kind === 'exp' && Math.abs(value - 10 ** (-18 / 20)) < .001 && time === 10.06));
  audio.dispose();
});
test('hidden page suspends all audio and resumes existing sources at the same context position', async () => {
  const { audio, context, visibility } = await ready(); audio.setMusic('domain'); audio.play('slot-spin');
  const sources = context.sources.length; visibility.set('hidden'); await flush();
  assert.equal(context.state, 'suspended'); audio.play('slot-stop'); assert.equal(context.sources.length, sources);
  visibility.set('visible'); await flush(); assert.equal(context.state, 'running');
  assert.equal(context.sources.length, sources); assert.equal(context.currentTime, 10); audio.dispose();
});
test('serializes hide during resume and never resumes again after disposal', async () => {
  const { audio, context, visibility } = setup(); let release!: () => void;
  context.resumeGate = new Promise(resolve => { release = resolve; });
  audio.unlock(); assert.deepEqual(context.calls, ['resume']); visibility.set('hidden'); release(); await flush();
  assert.equal(context.state, 'suspended'); assert.deepEqual(context.calls, ['resume', 'suspend']);
  audio.dispose(); visibility.set('visible'); await flush(); assert.equal(context.state, 'closed');
});
test('disposal during a pending unlock closes after resume instead of leaving a live context', async () => {
  const { audio, context } = setup(); let release!: () => void;
  context.resumeGate = new Promise(resolve => { release = resolve; });
  audio.unlock(); audio.dispose(); release(); await flush();
  assert.equal(context.state, 'closed'); assert.deepEqual(context.calls, ['resume', 'close']);
});
test('an effect waiting for gesture unlock expires instead of playing as stale feedback', async () => {
  const context = new Context(); let now = 0, release!: () => void;
  context.resumeGate = new Promise(resolve => { release = resolve; });
  const audio = createUgoAudio({ createContext: () => context as unknown as AudioContext, now: () => now,
    load: async () => ({ duration: 1 } as AudioBuffer) });
  audio.preload(); await flush(); audio.unlock(); audio.play('normal'); now = 200; release(); await flush();
  assert.equal(context.sources.length, 0); audio.dispose();
});
test('death cancels every scheduled reel clack so old effects cannot play over the outcome', async () => {
  const { audio, context } = await ready();
  audio.play('slot-stop', 1500); audio.play('slot-stop', 2100); audio.play('slot-stop', 2700);
  audio.play('death');
  for (const source of context.sources.slice(0, 3)) assert.ok(source.stops.at(-1)! <= context.currentTime);
  audio.dispose();
});
test('normal impact delayed120ms preserves the full dice hold and300ms release', async () => {
  const { audio, context } = await ready();
  audio.play('dice-positive'); audio.play('normal', 120);
  const events = context.gains[1].gain.events;
  assert.deepEqual(events.at(-1), ['exp', 1, 10.75]);
  assert.ok(events.slice(-4).some(([kind, value, time]) => kind === 'set' && Math.abs(value - 10 ** (-6 / 20)) < .001 && time === 10.45));
  audio.dispose();
});
test('coin keeps10dB attenuation through450ms when normal and heads overlap', async () => {
  const { audio, context } = await ready();
  audio.play('coin'); audio.play('normal', 120); audio.play('heads', 300);
  const events = context.gains[1].gain.events;
  assert.deepEqual(events.at(-1), ['exp', 1, 10.85]);
  assert.ok(events.slice(-4).some(([kind, value, time]) => kind === 'set' && Math.abs(value - 10 ** (-10 / 20)) < .001 && time === 10.45));
  audio.dispose();
});
test('overlapping ducks retain deepest attenuation latest hold and longest release', async () => {
  const { audio, context } = await ready();
  audio.play('coin'); context.currentTime = 10.2; audio.play('dice-six');
  const events = context.gains[1].gain.events;
  assert.ok(Math.abs(events.at(-1)![2] - 11.05) < 1e-9);
  assert.ok(events.slice(-4).some(([kind, value, time]) => kind === 'set' && Math.abs(value - 10 ** (-10 / 20)) < .001 && Math.abs(time - 10.65) < 1e-9));
  audio.dispose();
});
test('a delayed outcome holds and fades its preceding voice without resetting gain to one', async () => {
  const { audio, context } = await ready();
  audio.play('coin'); audio.play('heads', 300);
  const voice = context.sources[0];
  assert.ok(voice.gain!.gain.events.some(([kind, _value, time]) => kind === 'hold' && time === 10.3));
  assert.ok(!voice.gain!.gain.events.some(([kind, value, time]) => kind === 'set' && value === 1 && time === 10.3));
  assert.ok(voice.stops.at(-1)! <= 10.381);
  audio.dispose();
});
test('repeated tail cuts attenuate from the tracked gain instead of raising an already fading voice', async () => {
  const { audio, context } = await ready(); audio.play('normal'); audio.cutTail();
  context.currentTime = 10.03; audio.cutTail();
  const events = context.sources[0].gain!.gain.events;
  const ramps = events.filter(([kind, _value, time]) => kind === 'exp' && Math.abs(time - 10.09) < 1e-9);
  assert.ok(ramps.length > 0); assert.ok(ramps.at(-1)![1] < 10 ** (-18 / 20));
  audio.dispose();
});
test('shared battle cues reuse existing assets in Ugo context and freeze through hidden pages', async () => {
  const shared = {
    'battle-hit': ['/audio/combat-hit.m4a', .5],
    'battle-skill': ['/audio/combat-skill.m4a', .7],
    'battle-victory': ['/audio/combat-victory.m4a', 2.2],
    'battle-defeat': ['/audio/combat-defeat.m4a', 1.8],
  } as const;
  for (const [cue, [src, duration]] of Object.entries(shared)) {
    const context = new Context(), visibility = new Visibility(); let contexts = 0;
    const loaded: Array<[AudioContext, string]> = [];
    const audio = createUgoAudio({ createContext: () => { contexts++; return context as unknown as AudioContext; },
      load: async (ctx, path) => { loaded.push([ctx, path]); return { duration: 25.6 } as AudioBuffer; },
      visibility: visibility as unknown as Document });
    audio.preload(); audio.unlock(); await flush();
    assert.ok(loaded.some(([ctx, path]) => ctx === context as unknown as AudioContext && path === src), cue);
    audio.play(cue as Parameters<typeof audio.play>[0]);
    assert.equal(context.sources.length, 1, cue); assert.equal(contexts, 1);
    const source = context.sources[0]; assert.equal(source.stops[0], 10 + duration);
    visibility.set('hidden'); await flush(); assert.equal(context.state, 'suspended');
    assert.equal(source.stops.length, 1, 'hide suspends the clock without stopping the source');
    visibility.set('visible'); await flush(); assert.equal(context.state, 'running');
    assert.equal(context.sources.length, 1); assert.equal(context.currentTime, 10); audio.dispose();
  }
});
test('shared victory and defeat override scheduled normal effects and reject later low priority cues', async () => {
  for (const cue of ['battle-victory', 'battle-defeat'] as const) {
    const { audio, context } = await ready();
    audio.play('normal', 120); audio.play(cue as Parameters<typeof audio.play>[0]);
    assert.equal(context.sources.length, 2, cue); assert.equal(context.sources[0].stops.at(-1), 10);
    audio.play('normal'); assert.equal(context.sources.length, 2, cue); audio.dispose();
  }
});
test('domain impact preloads its own asset, lasts1.1s and honors master volume and mute', async () => {
  const context = new Context(), paths: string[] = [];
  const audio = createUgoAudio({ createContext: () => context as unknown as AudioContext,
    load: async (_ctx, src) => { paths.push(src); return { duration: 25.6 } as AudioBuffer; } });
  audio.preload(); audio.unlock(); await flush();
  assert.ok(paths.includes('/audio/ugo/domain-impact.mp3'));
  audio.setVolume(.35); assert.equal(context.gains[0].gain.value, .35);
  audio.setMuted(true); audio.play('domain-impact' as Parameters<typeof audio.play>[0]);
  assert.equal(context.sources.length, 0); assert.equal(context.gains[0].gain.value, 0);
  audio.setMuted(false); audio.play('domain-impact' as Parameters<typeof audio.play>[0]);
  assert.equal(context.sources.length, 1); assert.equal(context.sources[0].stops[0], 11.1);
  assert.equal(context.gains[0].gain.value, .35); audio.dispose();
});
test('domain impact overrides normal tails with outcome priority while death remains higher', async () => {
  const { audio, context } = await ready();
  audio.play('normal', 120); audio.play('domain-impact' as Parameters<typeof audio.play>[0]);
  assert.equal(context.sources.length, 2); assert.equal(context.sources[0].stops.at(-1), 10);
  audio.play('normal'); assert.equal(context.sources.length, 2);
  audio.play('death'); assert.equal(context.sources.length, 3);
  audio.play('domain-impact' as Parameters<typeof audio.play>[0]); assert.equal(context.sources.length, 3);
  audio.dispose();
});
test('domain impact ducks music12dB in15ms holds280ms and releases450ms', async () => {
  const { audio, context } = await ready(); audio.setMusic('domain');
  audio.play('domain-impact' as Parameters<typeof audio.play>[0]);
  const events = context.gains[1].gain.events, level = 10 ** (-12 / 20);
  assert.ok(events.some(([kind, value, time]) => kind === 'exp' && Math.abs(value - level) < 1e-9 && time === 10.015));
  assert.ok(events.some(([kind, value, time]) => kind === 'set' && Math.abs(value - level) < 1e-9 && time === 10.28));
  assert.ok(Math.abs(events.at(-1)![2] - 10.73) < 1e-9); assert.equal(events.at(-1)![1], 1);
  context.currentTime = 10.65; audio.play('domain-impact' as Parameters<typeof audio.play>[0]);
  assert.ok(context.gains[1].gain.events.some(([kind, value, time]) => kind === 'exp' && Math.abs(value - level) < 1e-9 && Math.abs(time - 10.665) < 1e-9));
  assert.ok(Math.abs(context.gains[1].gain.events.at(-1)![2] - 11.38) < 1e-9);
  audio.dispose();
});
test('jackpot plays the complete three second payout without bypassing mute or master volume', async () => {
  const context = new Context(), paths: string[] = [];
  const audio = createUgoAudio({ createContext: () => context as unknown as AudioContext,
    load: async (_ctx, src) => { paths.push(src); return { duration: 3 } as AudioBuffer; } });
  audio.preload(); audio.unlock(); await flush();
  assert.ok(paths.includes('/audio/ugo/jackpot.mp3'));
  audio.setVolume(.25); audio.setMuted(true); audio.play('jackpot');
  assert.equal(context.sources.length, 0); assert.equal(context.gains[0].gain.value, 0);
  audio.setMuted(false); audio.play('jackpot');
  assert.equal(context.sources.length, 1); assert.equal(context.sources[0].stops[0], 13);
  assert.equal(context.gains[0].gain.value, .25);
  audio.setMuted(true); assert.equal(context.sources[0].stops.at(-1), 10);
  audio.setMuted(false); audio.setVolume(0); audio.play('jackpot');
  assert.equal(context.sources.length, 1); audio.dispose();
});
test('jackpot ducks music for the whole payout and weaker overlapping hits cannot release it early', async () => {
  const { audio, context } = await ready(); audio.setMusic('jackpot'); audio.play('jackpot');
  const events = context.gains[1].gain.events, level = 10 ** (-18 / 20);
  assert.ok(events.some(([kind, value, time]) => kind === 'exp' && Math.abs(value - level) < 1e-9 && time === 10.01));
  assert.ok(events.some(([kind, value, time]) => kind === 'set' && Math.abs(value - level) < 1e-9 && time === 13));
  assert.deepEqual(events.at(-1), ['exp', 1, 13.5]);
  context.currentTime = 13.01; audio.play('normal');
  assert.ok(events.slice(-4).some(([kind, value]) => kind === 'exp' && Math.abs(value - level) < 1e-9));
  assert.deepEqual(events.at(-1), ['exp', 1, 13.51]); audio.dispose();
});
test('jackpot freezes with the hidden page and retains its source on return', async () => {
  const { audio, context, visibility } = await ready(); audio.play('jackpot');
  const source = context.sources[0]; visibility.set('hidden'); await flush();
  assert.equal(context.state, 'suspended'); assert.deepEqual(source.stops, [13]);
  audio.play('jackpot'); assert.equal(context.sources.length, 1);
  visibility.set('visible'); await flush();
  assert.equal(context.state, 'running'); assert.equal(context.sources.length, 1);
  assert.deepEqual(source.stops, [13]); audio.dispose();
});
