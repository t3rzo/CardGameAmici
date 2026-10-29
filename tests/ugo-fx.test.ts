import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createUgoCosmeticRandom, createUgoFxPool, ugoEventProgress, ugoReelDigit, projectUgoPoint, UGO_REEL_STOPS } from '../lib/ugo-fx';

test('visual time stays clamped and uses supplied encounter clock', () => {
  const event = { at: 500, duration: 450 };
  assert.equal(ugoEventProgress(event, 400), 0);
  assert.equal(ugoEventProgress(event, 725), .5);
  assert.equal(ugoEventProgress(event, 999), 1);
});

test('reels stop individually at 1500, 2100, 2700ms with the actual supplied result', () => {
  assert.deepEqual(UGO_REEL_STOPS, [1500, 2100, 2700]);
  for (let reel = 0; reel < 3; reel++) {
    const stopAt: number = UGO_REEL_STOPS[reel];
    assert.equal(ugoReelDigit(7, reel, stopAt), 7);
    assert.equal(ugoReelDigit(7, reel, 3000), 7);
    assert.ok(ugoReelDigit(7, reel, stopAt - 40) >= 0);
    assert.ok(ugoReelDigit(7, reel, stopAt - 40) <= 9);
  }
});

test('cosmetic randomness is reproducible and never calls gameplay Math.random', () => {
  const original = Math.random;
  Math.random = () => { throw new Error('gameplay RNG consumed'); };
  try {
    const a = createUgoCosmeticRandom(42), b = createUgoCosmeticRandom(42);
    for (let i = 0; i < 32; i++) { const value = a(); assert.equal(value, b()); assert.ok(value >= 0 && value < 1); }
  } finally { Math.random = original; }
});

test('particle and popup vectors are bounded, reused and expire from the paused encounter clock', () => {
  const pool = createUgoFxPool(2, 1);
  const particle = pool.particle(100, 250);
  pool.particle(100, 250);
  assert.equal(pool.particle(100, 250), particle);
  const text = pool.text(100, 350, 'ATK +3%');
  const rolling = text.rolling; rolling.push('ATK +1%');
  assert.equal(pool.text(100, 350, 'FORTUNA +3'), text);
  assert.equal(text.rolling, rolling); assert.equal(text.rolling.length, 0);
  assert.equal(pool.particles.length, 2); assert.equal(pool.texts.length, 1);
  pool.expire(349); assert.equal(particle.active, true); assert.equal(text.active, true);
  pool.expire(350); assert.equal(particle.active, false); assert.equal(text.active, true);
  pool.expire(450); assert.equal(text.active, false);
});

test('perspective writes into reused vectors and near vertices project larger', () => {
  const target = { x: 0, y: 0, z: 0 };
  assert.equal(projectUgoPoint(target, 1, 1, 0, 0, 0, 100), target);
  const near = target.x;
  projectUgoPoint(target, 1, 1, -1, 0, 0, 100);
  assert.ok(near > target.x);
  assert.ok(Number.isFinite(target.x) && Number.isFinite(target.y));
});

test('blocking cinematics stay in the viewport for their exact virtual-time interval', async () => {
  const { ugoCinematicEvent } = await import('../components/UgoFeverCanvas');
  const events = [
    {id:1,kind:'hit' as const,at:0,duration:350},
    {id:2,kind:'domain' as const,at:450,duration:2500},
    {id:3,kind:'slot' as const,at:3000,duration:3000},
  ];
  assert.equal(ugoCinematicEvent(events,449),null);
  assert.equal(ugoCinematicEvent(events,450),events[1]);
  assert.equal(ugoCinematicEvent(events,2949),events[1]);
  assert.equal(ugoCinematicEvent(events,2950),null);
  assert.equal(ugoCinematicEvent(events,3000),events[2]);
  assert.equal(ugoCinematicEvent(events,6000),null);
  for(const kind of ['coin','jackpot','death'] as const){
    const event={id:4,kind,at:10,duration:450};
    assert.equal(ugoCinematicEvent([event],100),event);
    assert.equal(ugoCinematicEvent([event],100),event);
  }
  assert.equal(ugoCinematicEvent([{id:5,kind:'dice',at:0,duration:450}],100),null);
});

test('frame scheduling sleeps idle arenas and wakes on live events without array replacement', async () => {
  const { ugoNeedsFrames } = await import('../components/UgoFeverCanvas');
  const events: import('../lib/ugo-fx').UgoVisualEvent[] = [];
  for(const phase of ['normal','rest','domain','jackpot'] as const) {
    assert.equal(ugoNeedsFrames(events,phase,100,true,true),false);
  }
  assert.equal(ugoNeedsFrames(events,'normal',100,true,false),false);
  assert.equal(ugoNeedsFrames(events,'rest',100,true,false),false);
  assert.equal(ugoNeedsFrames(events,'domain',100,true,false),true);
  assert.equal(ugoNeedsFrames(events,'jackpot',100,false,false),false);
  assert.equal(ugoNeedsFrames(events,'domain',100,true,false,false,true),false);
  events.push({id:1,kind:'crit',at:100,duration:600});
  assert.equal(ugoNeedsFrames(events,'normal',100,true,false),true);
  assert.equal(ugoNeedsFrames(events,'normal',699,true,false),true);
  assert.equal(ugoNeedsFrames(events,'normal',700,true,false),false);
  assert.equal(ugoNeedsFrames(events,'normal',200,false,false),false);
  events.push({id:2,kind:'slot',at:200,duration:3000});
  assert.equal(ugoNeedsFrames(events,'normal',500,false,false),true);
  assert.equal(ugoNeedsFrames(events,'normal',500,false,false),true);
  assert.equal(ugoNeedsFrames(events,'normal',500,false,false,true),false);
  assert.equal(ugoNeedsFrames(events,'normal',3200,false,false),false);
});
