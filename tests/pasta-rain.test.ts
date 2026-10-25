import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { pastaRain } from '../lib/fx';

function environment(t: TestContext, reduced: boolean) {
  let nextTimer = 0;
  const timers = new Map<number, () => void>();
  const delays: number[] = [];
  const nodes: Array<{
    src: string; alt: string; className: string; style: Record<string, string>;
    events: Map<string, () => void>; removed: boolean;
    addEventListener(event: string, callback: () => void): void; remove(): void;
  }> = [];
  const browser = {
    matchMedia(query: string) { assert.equal(query, '(prefers-reduced-motion: reduce)'); return { matches: reduced }; },
    setTimeout(callback: () => void, delay: number) {
      const id = ++nextTimer;
      delays.push(delay);
      timers.set(id, () => { timers.delete(id); callback(); });
      return id;
    },
  };
  const document = {
    createElement(tag: string) {
      assert.equal(tag, 'img');
      return {
        src: '', alt: '', className: '', style: {} as Record<string, string>,
        events: new Map<string, () => void>(), removed: false,
        addEventListener(event: string, callback: () => void) { this.events.set(event, callback); },
        remove() { this.removed = true; },
      };
    },
    body: { appendChild(node: typeof nodes[number]) { nodes.push(node); } },
  };
  for (const [name, value] of Object.entries({ window: browser, document, clearTimeout: (id: number) => timers.delete(id) })) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  return { timers, delays, nodes };
}

test('A5: movimento ridotto non programma timer né crea immagini della pioggia', t => {
  const env = environment(t, true);
  const cleanup = pastaRain();
  assert.equal(env.timers.size, 0);
  assert.equal(env.nodes.length, 0);
  assert.doesNotThrow(() => { cleanup(); cleanup(); });
});

test('A5: movimento normale conserva 80 immagini e rilascio alla fine delle animazioni', t => {
  const env = environment(t, false);
  const cleanup = pastaRain();
  assert.equal(env.timers.size, 80);
  assert.equal(env.nodes.length, 0);
  assert.equal(env.delays[0], 0);
  assert.equal(env.delays.at(-1), 8690);
  for (const run of [...env.timers.values()]) run();
  assert.equal(env.nodes.length, 80);
  for (const node of env.nodes) {
    assert.equal(node.src, '/images/Pasta.png');
    assert.equal(node.className, 'pasta-particle');
    assert.equal(node.alt, '');
    assert.ok(parseFloat(node.style.animationDuration) >= 3 && parseFloat(node.style.animationDuration) <= 5);
    node.events.get('animationend')?.();
    assert.equal(node.removed, true);
  }
  cleanup();
});

test('A5: uscita anticipata rimuove i nodi creati e annulla i timer ancora pendenti', t => {
  const env = environment(t, false);
  const cleanup = pastaRain();
  for (const run of [...env.timers.values()].slice(0, 2)) run();
  assert.equal(env.nodes.length, 2);
  assert.equal(env.timers.size, 78);
  cleanup();
  assert.equal(env.timers.size, 0);
  assert.ok(env.nodes.every(node => node.removed));
});
