import test from "node:test";
import assert from "node:assert/strict";
import { BattleTimeline } from "../lib/battle-timeline";
function fixture() {
  let now = 0,
    id = 0;
  const jobs = new Map<number, { fn: () => void; at: number }>();
  const clock = new BattleTimeline({
    now: () => now,
    set: (fn, ms) => {
      jobs.set(++id, { fn, at: now + ms });
      return id;
    },
    clear: (id) => {
      jobs.delete(id as number);
    },
  });
  return {
    clock,
    jobs,
    advance(ms: number) {
      now += ms;
      for (const [k, j] of [...jobs])
        if (j.at <= now) {
          jobs.delete(k);
          j.fn();
        }
    },
  };
}
test("pagina nascosta conserva tempo residuo senza callbacks o avanzamento virtuale", () => {
  const f = fixture();
  let n = 0;
  f.clock.schedule(() => n++, 2500);
  f.advance(1000);
  f.clock.pause();
  assert.equal(f.clock.now(), 1000);
  f.advance(20000);
  assert.equal(n, 0);
  assert.equal(f.clock.now(), 1000);
  f.clock.resume();
  f.advance(1499);
  assert.equal(n, 0);
  f.advance(1);
  assert.equal(n, 1);
  assert.equal(f.clock.now(), 2500);
});
test("scheduling durante pausa, pause ripetute e dispose non duplicano callbacks", () => {
  const f = fixture();
  let n = 0;
  f.clock.pause();
  f.clock.pause();
  f.clock.schedule(() => n++, 450);
  f.advance(5000);
  f.clock.resume();
  f.clock.resume();
  f.advance(450);
  assert.equal(n, 1);
  f.clock.schedule(() => n++, 10);
  f.clock.dispose();
  f.advance(100);
  assert.equal(n, 1);
  assert.equal(f.jobs.size, 0);
});
