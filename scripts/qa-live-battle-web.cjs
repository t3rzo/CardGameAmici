#!/usr/bin/env node
/**
 * Automated real-browser WebGL QA harness for CardGameAmici Battle 2D.
 * Boots the built Next.js production server locally, launches isolated headless Chrome
 * (profile under gitignored .tools/), validates:
 *   Suite A: Direct Godot WebGL runtime + ?cdn= fetch routing + all 11 fighter packs
 *            + Training Dummy idle/sleep/hit/stationary-shot/KO + screenshot pixel checks.
 *   Suite B: Real Next.js /battle?mode=single & /battle?zone=prova Dojo gameplay loop.
 *
 * Exits non-zero on ANY JS dialog/alert, console error, Godot ERROR:, page exception,
 * HTTP >= 400 asset failure, missing pack load, blank canvas, or stuck battle UI.
 */
const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const GODOT_ERROR_RE = /\b(ERROR:|Corrupted header|Couldn't load|project\.binary|is the \.pck file missing)\b/i;
const TRACKED_URL_RE = /(\/battle-2d\/|\.wasm(\?|$)|\.pck(\?|$)|\/_next\/|\/battle(\?|$))/i;

function makeSnapshot({
  playerName,
  enemyName,
  zoneId = 'foresta',
  isBoss = false,
  playerHp = 155,
  playerMaxHp = 155,
  enemyHp = 220,
  enemyMaxHp = 220,
  enemyDormant,
  outcome = '',
  paused = false,
  nowMs = 1000,
  cues = [],
}) {
  const snap = {
    playerForm: 'base',
    scene: { zoneId, isBoss },
    player: { name: playerName, hp: playerHp, maxHp: playerMaxHp, attack: 48, defense: 18, speed: 30 },
    enemy: { name: enemyName, hp: enemyHp, maxHp: enemyMaxHp, attack: 26, defense: 12, speed: 20 },
    phase: 'normal',
    turn: 1,
    luck: 0,
    skill: { name: '', cooldown: 0 },
    paused,
    outcome,
    nowMs,
    reducedEffects: false,
    cues,
  };
  if (typeof enemyDormant === 'boolean') snap.enemyDormant = enemyDormant;
  return snap;
}

function checkImageNonBlank(filePath) {
  const py = [
    'from PIL import Image',
    'import sys',
    'im = Image.open(sys.argv[1]).convert("RGB")',
    'w, h = im.size',
    'bg = im.getpixel((4, 4))',
    'step = 6',
    'total = 0; diff = 0',
    'for y in range(0, h, step):',
    '  for x in range(0, w, step):',
    '    p = im.getpixel((x, y))',
    '    total += 1',
    '    if abs(p[0]-bg[0]) + abs(p[1]-bg[1]) + abs(p[2]-bg[2]) > 24:',
    '      diff += 1',
    'print(f"{diff/max(1,total):.4f}")',
  ].join('\n');
  const out = execFileSync('python', ['-c', py, filePath], { encoding: 'utf8' }).trim();
  return Number.parseFloat(out);
}

async function waitForHttp(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Timed out waiting for HTTP 200 at ${url}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
  }
  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const cb = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (cb) msg.error ? cb.reject(new Error(msg.error.message)) : cb.resolve(msg.result);
      } else if (msg.method) {
        const list = this.handlers.get(msg.method) || [];
        for (const fn of list) fn(msg.params);
      }
    });
  }
  on(method, fn) {
    const list = this.handlers.get(method) || [];
    list.push(fn);
    this.handlers.set(method, list);
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) {
      throw new Error(`Eval exception: ${res.exceptionDetails.text || JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }
  close() {
    try { this.ws.close(); } catch {}
  }
}

async function attachTracker(cdp, state) {
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  await cdp.send('Log.enable');

  cdp.on('Page.javascriptDialogOpening', async (params) => {
    state.dialogs.push({ type: params.type, message: params.message, url: params.url });
    try {
      await cdp.send('Page.handleJavaScriptDialog', { accept: true });
    } catch {}
  });
  cdp.on('Runtime.consoleAPICalled', (params) => {
    const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
    state.consoleAll.push(`[${params.type}] ${text}`);
    if (params.type === 'error' || GODOT_ERROR_RE.test(text)) {
      state.consoleErrors.push(`[${params.type}] ${text}`);
    }
  });
  cdp.on('Log.entryAdded', (params) => {
    const entry = params.entry || {};
    const text = `${entry.source || ''}: ${entry.text || ''}`;
    if (entry.level === 'error' && !/favicon\.ico/i.test(entry.url || '')) {
      if (TRACKED_URL_RE.test(entry.url || '') || GODOT_ERROR_RE.test(text)) {
        state.consoleErrors.push(`[log:${entry.level}] ${text} (${entry.url || ''})`);
      }
    }
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    const d = params.exceptionDetails || {};
    state.exceptions.push(d.exception?.description || d.text || JSON.stringify(d));
  });
  cdp.on('Network.responseReceived', (params) => {
    const { url, status } = params.response || {};
    if (!url) return;
    if (/\/packs\/[a-z0-9_-]+\.pck(\?|$)/i.test(url) && status === 200) {
      const match = url.match(/\/packs\/([a-z0-9_-]+\.pck)/i);
      if (match) state.loadedPacks.add(match[1]);
    }
    if (/index\.(wasm|pck)(\?|$)/i.test(url) && status === 200) {
      state.loadedCore.add(path.basename(new URL(url).pathname));
    }
    if (status >= 400 && !/favicon\.ico/i.test(url)) {
      if (TRACKED_URL_RE.test(url) || url.startsWith(state.origin)) {
        state.failedRequests.push({ url, status });
      }
    }
  });
  cdp.on('Network.loadingFailed', (params) => {
    if (params.canceled) return;
    const text = params.errorText || 'loadingFailed';
    if (params.blockedReason) {
      state.failedRequests.push({ url: '(blocked)', status: params.blockedReason, error: text });
    }
  });
}

async function waitUntil(fn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const val = await fn();
    if (val) return val;
    await sleep(150);
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for: ${label}`);
}

async function main() {
  const rootDir = process.cwd();
  const port = Number(process.env.QA_PORT || 3199);
  const origin = `http://127.0.0.1:${port}`;
  const manifestPath = path.join(rootDir, 'public', 'battle-2d', 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const runtimeDir = path.join(rootDir, 'public', 'battle-2d', manifest.id);
  const shotsDir = path.join(rootDir, '.tools', 'qa-live-shots');
  const profileDir = path.join(rootDir, '.tools', `qa-chrome-profile-${Date.now()}`);
  await fs.rm(shotsDir, { recursive: true, force: true });
  await fs.mkdir(shotsDir, { recursive: true });
  await fs.mkdir(profileDir, { recursive: true });

  // Tiny cross-origin mock CDN mirroring gh-pages layout (/battle-2d/engine/<sha16>/index.wasm + /battle-2d/<id>/*.pck)
  const cdnServer = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      const pathname = reqUrl.pathname;
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
      let filePath = null;
      if (manifest.wasmPath && pathname === manifest.wasmPath) {
        filePath = path.join(runtimeDir, 'index.wasm');
      } else if (pathname.startsWith(`/battle-2d/${manifest.id}/`) && /\.(wasm|pck)$/i.test(pathname)) {
        const rel = pathname.slice(`/battle-2d/${manifest.id}/`.length);
        if (!rel.includes('..')) filePath = path.join(runtimeDir, ...rel.split('/'));
      }
      if (!filePath) { res.writeHead(404); res.end('Not found'); return; }
      const data = await fs.readFile(filePath);
      res.writeHead(200, {
        'Content-Type': filePath.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream',
        'Content-Length': String(data.length),
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch {
      res.writeHead(404);
      res.end('Not found');
    }
  });
  await new Promise((resolve) => cdnServer.listen(0, '127.0.0.1', resolve));
  const cdnOrigin = `http://127.0.0.1:${cdnServer.address().port}`;

  const nextBin = path.join(rootDir, 'node_modules', 'next', 'dist', 'bin', 'next');
  const server = spawn(process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: rootDir,
    env: { ...process.env, NEXT_PUBLIC_BATTLE_2D_CDN_URL: '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverLog = '';
  server.stdout.on('data', (d) => { serverLog += d.toString(); });
  server.stderr.on('data', (d) => { serverLog += d.toString(); });

  let browser;
  const cdpClients = [];
  const state = {
    origin,
    dialogs: [],
    consoleAll: [],
    consoleErrors: [],
    exceptions: [],
    failedRequests: [],
    loadedPacks: new Set(),
    loadedCore: new Set(),
    shots: {},
    checks: {},
  };

  try {
    await waitForHttp(`${origin}/battle-2d/manifest.json`, 30000);
    console.log(`Next.js server ready on ${origin} (runtime ${manifest.id})`);

    browser = spawn(CHROME_PATH, [
      '--headless=new',
      '--no-first-run',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--autoplay-policy=no-user-gesture-required',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      '--window-size=1280,960',
      'about:blank',
    ], { windowsHide: true, stdio: 'ignore' });

    let debugPort = 0;
    for (let i = 0; i < 120; i += 1) {
      try {
        const raw = await fs.readFile(path.join(profileDir, 'DevToolsActivePort'), 'utf8');
        debugPort = Number(raw.split('\n')[0].trim());
        if (debugPort > 0) break;
      } catch {}
      await sleep(100);
    }
    if (!debugPort) throw new Error('Isolated Chrome did not expose DevToolsActivePort');

    const tabs = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
    const firstTab = tabs.find((t) => t.type === 'page');
    const cdpA = new CdpClient(firstTab.webSocketDebuggerUrl);
    await cdpA.open();
    cdpClients.push(cdpA);
    await attachTracker(cdpA, state);

    const shot = async (cdp, name) => {
      const res = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const outPath = path.join(shotsDir, name);
      await fs.writeFile(outPath, Buffer.from(res.data, 'base64'));
      const nonBg = checkImageNonBlank(outPath);
      state.shots[name] = { nonBgRatio: nonBg };
      console.log(`  shot ${name}: nonBg=${(nonBg * 100).toFixed(1)}%`);
      if (nonBg < 0.03) throw new Error(`Screenshot ${name} appears blank/flat (nonBgRatio=${nonBg})`);
    };

    // ================= SUITE A: Direct Godot WebGL + CDN fetch routing + All 11 packs =================
    console.log(`\n=== Suite A: Direct Godot WebGL & All Fighter Packs (mock CDN: ${cdnOrigin}) ===`);
    const directUrl = `${origin}${manifest.entry}?cdn=${encodeURIComponent(cdnOrigin)}#qa-direct-1`;
    // main.gd enforces same-origin iframe host (window.parent !== window), so host inside an iframe on origin.
    await cdpA.send('Page.navigate', { url: `${origin}/battle-2d/manifest.json` });
    await cdpA.eval(`(() => {
      document.open();
      document.write('<!doctype html><html><body style="margin:0;background:#0b111b"><iframe id="qa-frame" style="width:1280px;height:720px;border:0;display:block"></iframe></body></html>');
      document.close();
      window.__qaReplies = [];
      window.addEventListener('message', (e) => {
        if (e.origin === location.origin && e.data && e.data.protocol === 1) window.__qaReplies.push(e.data);
      });
      document.getElementById('qa-frame').src = ${JSON.stringify(directUrl)};
      return true;
    })()`);
    await waitUntil(async () => {
      if (state.dialogs.length > 0) return true;
      return cdpA.eval(`(() => {
        const f = document.getElementById('qa-frame');
        const c = f && f.contentDocument && f.contentDocument.querySelector('canvas[data-startup-ms]');
        return !!c && window.__qaReplies.some(r => r.type === 'ready' && r.session === 'qa-direct-1');
      })()`);
    }, 30000, 'Godot iframe canvas[data-startup-ms] + ready reply').catch(async (err) => {
      const diag = await cdpA.eval('(() => { const f = document.getElementById("qa-frame"); const d = f && f.contentDocument; return { href: f && f.src, msg: d && d.querySelector("#message") && d.querySelector("#message").textContent, replies: window.__qaReplies, canvas: !!(d && d.querySelector("canvas")) }; })()').catch((e) => ({ evalError: e.message }));
      console.error('SUITE A TIMEOUT DIAG:', JSON.stringify({ diag, dialogs: state.dialogs, consoleErrors: state.consoleErrors, exceptions: state.exceptions, failedRequests: state.failedRequests, loadedCore: [...state.loadedCore] }, null, 2));
      throw err;
    });
    if (state.dialogs.length > 0) {
      throw new Error(`Godot showed JS dialog on startup: ${JSON.stringify(state.dialogs)}`);
    }
    const startupMs = await cdpA.eval('document.getElementById("qa-frame").contentDocument.querySelector("canvas")?.dataset?.startupMs');
    console.log(`  Godot iframe started cleanly in ${startupMs}ms`);

    let rev = 0;
    const sendSnap = async (snap, waitPacks = [], expectAria = '') => {
      const packet = { protocol: 1, type: 'snapshot', session: 'qa-direct-1', revision: ++rev, snapshot: snap };
      await cdpA.eval(`document.getElementById('qa-frame').contentWindow.postMessage(${JSON.stringify(packet)}, location.origin); true`);
      for (const p of waitPacks) {
        await waitUntil(() => state.loadedPacks.has(p), 20000, `pack ${p} HTTP 200`);
      }
      if (expectAria) {
        await waitUntil(async () => {
          const aria = await cdpA.eval('document.getElementById("qa-frame").contentDocument.querySelector("canvas")?.getAttribute("aria-label") || ""');
          return aria.includes(expectAria);
        }, 10000, `canvas aria-label includes "${expectAria}"`);
      }
      await sleep(750);
    };

    // 1. Michele Castaldo vs Mario Postongino (exact user screenshot scenario)
    await sendSnap(makeSnapshot({ playerName: 'Michele Castaldo', enemyName: 'Mario Postongino', zoneId: 'foresta' }), ['michele.pck', 'mario.pck'], 'Michele Castaldo');
    await shot(cdpA, '01-michele-vs-mario.png');

    // 2. Dojo Training Dummy (idle, sleep, hit, stationary ranged shot, KO)
    await sendSnap(makeSnapshot({ playerName: 'Michele Castaldo', enemyName: 'Avversario di prova', zoneId: 'prova', enemyHp: 100000, enemyMaxHp: 100000, enemyDormant: false }), ['dummy.pck'], 'Avversario di prova');
    await shot(cdpA, '02-dummy-idle.png');

    await sendSnap(makeSnapshot({ playerName: 'Michele Castaldo', enemyName: 'Avversario di prova', zoneId: 'prova', enemyHp: 100000, enemyMaxHp: 100000, enemyDormant: true }));
    await shot(cdpA, '03-dummy-sleep.png');

    await sendSnap(makeSnapshot({
      playerName: 'Michele Castaldo', enemyName: 'Avversario di prova', zoneId: 'prova',
      enemyHp: 99950, enemyMaxHp: 100000, enemyDormant: false, paused: true, nowMs: 920,
      cues: [
        { id: 101, kind: 'attack', side: 'player', at: 0, duration: 1600 },
        { id: 102, kind: 'impact', side: 'enemy', at: 880, duration: 400 },
      ],
    }));
    await shot(cdpA, '04-dummy-hit.png');

    await sendSnap(makeSnapshot({
      playerName: 'Michele Castaldo', enemyName: 'Avversario di prova', zoneId: 'prova',
      enemyHp: 99950, enemyMaxHp: 100000, enemyDormant: false, paused: true, nowMs: 880,
      cues: [{ id: 103, kind: 'attack', side: 'enemy', at: 0, duration: 1600 }],
    }));
    await shot(cdpA, '05-dummy-shot.png');

    await sendSnap(makeSnapshot({
      playerName: 'Michele Castaldo', enemyName: 'Avversario di prova', zoneId: 'prova',
      enemyHp: 0, enemyMaxHp: 100000, enemyDormant: false, outcome: 'victory', nowMs: 3000,
    }));
    await sleep(1600);
    await shot(cdpA, '06-dummy-ko.png');

    // 3. Marco Manna vs Matteo Iazzetta
    await sendSnap(makeSnapshot({ playerName: 'Marco Manna', enemyName: 'Matteo Iazzetta', zoneId: 'città' }), ['marco.pck', 'matteo.pck'], 'Marco Manna');
    await shot(cdpA, '07-marco-vs-matteo.png');

    // 4. Ugo e Cesarini vs Mario Postongino
    await sendSnap(makeSnapshot({ playerName: 'Ugo e Cesarini', enemyName: 'Mario Postongino', zoneId: 'foresta' }), ['ugo.pck'], 'Ugo e Cesarini');
    await shot(cdpA, '08-ugo-vs-mario.png');

    // 5. Antonio Marino vs Matteo Iazzetta
    await sendSnap(makeSnapshot({ playerName: 'Antonio Marino', enemyName: 'Matteo Iazzetta', zoneId: 'foresta' }), ['antonio.pck'], 'Antonio Marino');

    // 6. Michele e Bruno vs Mario Postongino
    await sendSnap(makeSnapshot({ playerName: 'Michele e Bruno', enemyName: 'Mario Postongino', zoneId: 'foresta' }), ['michele_bruno.pck'], 'Michele e Bruno');

    // 7. Solo variants in a fresh iframe (ugo.pck / michele_bruno.pck pre-mark solo packs as loaded in the same session)
    const soloUrl = `${origin}${manifest.entry}?cdn=${encodeURIComponent(cdnOrigin)}#qa-direct-solo`;
    await cdpA.eval(`(() => {
      window.__qaSoloReplies = [];
      window.addEventListener('message', (e) => {
        if (e.origin === location.origin && e.data && e.data.protocol === 1 && e.data.session === 'qa-direct-solo') {
          window.__qaSoloReplies.push(e.data);
        }
      });
      const old = document.getElementById('qa-frame');
      if (old) old.remove();
      const next = document.createElement('iframe');
      next.id = 'qa-frame';
      next.style.cssText = 'width:1280px;height:720px;border:0;display:block';
      document.body.appendChild(next);
      next.src = ${JSON.stringify(soloUrl)};
      return true;
    })()`);
    await waitUntil(async () => {
      if (state.dialogs.length > 0) return true;
      return cdpA.eval(`(() => {
        const f = document.getElementById('qa-frame');
        const c = f && f.contentDocument && f.contentDocument.querySelector('canvas[data-startup-ms]');
        return !!c && window.__qaSoloReplies.some(r => r.type === 'ready' && r.session === 'qa-direct-solo');
      })()`);
    }, 30000, 'Solo Godot iframe ready');
    let soloRev = 0;
    const sendSoloSnap = async (snap, waitPacks = [], expectAria = '') => {
      const packet = { protocol: 1, type: 'snapshot', session: 'qa-direct-solo', revision: ++soloRev, snapshot: snap };
      await cdpA.eval(`document.getElementById('qa-frame').contentWindow.postMessage(${JSON.stringify(packet)}, location.origin); true`);
      for (const p of waitPacks) {
        await waitUntil(() => state.loadedPacks.has(p), 20000, `pack ${p} HTTP 200`);
      }
      if (expectAria) {
        await waitUntil(async () => {
          const aria = await cdpA.eval('document.getElementById("qa-frame").contentDocument.querySelector("canvas")?.getAttribute("aria-label") || ""');
          return aria.includes(expectAria);
        }, 10000, `solo canvas aria-label includes "${expectAria}"`);
      }
      await sleep(500);
    };
    await sendSoloSnap(makeSnapshot({ playerName: 'Ugo Verola', enemyName: 'Mario Postongino', zoneId: 'foresta' }), ['ugo_solo.pck'], 'Ugo Verola');
    await sendSoloSnap(makeSnapshot({ playerName: 'Umberto Cesarini', enemyName: 'Mario Postongino', zoneId: 'foresta' }), ['cesarini_solo.pck'], 'Umberto Cesarini');
    await sendSoloSnap(makeSnapshot({ playerName: 'Bruno Silvati', enemyName: 'Mario Postongino', zoneId: 'foresta' }), ['bruno_solo.pck'], 'Bruno Silvati');

    state.checks.suiteA = {
      startupMs: Number(startupMs),
      loadedCore: [...state.loadedCore].sort(),
      loadedPacks: [...state.loadedPacks].sort(),
    };
    console.log(`  Suite A loaded ${state.loadedPacks.size} packs: ${[...state.loadedPacks].sort().join(', ')}`);

    // ================= SUITE B: Full Next.js /battle & Dojo Gameplay =================
    console.log('\n=== Suite B: Next.js /battle & Training Dojo Gameplay ===');
    const createdTab = await (await fetch(`http://127.0.0.1:${debugPort}/json/new?about:blank`, { method: 'PUT' })).json();
    const cdpB = new CdpClient(createdTab.webSocketDebuggerUrl);
    await cdpB.open();
    cdpClients.push(cdpB);
    await attachTracker(cdpB, state);

    // Enter through the real StartPanel gate on a fresh isolated session, then seed a valid owned-card save
    await cdpB.send('Page.navigate', { url: `${origin}/battle?mode=single` });
    await waitUntil(() => cdpB.eval('!!document.querySelector("button[data-sp-play=\\"true\\"]") || !!document.querySelector(".rs-live-status")'), 20000, 'StartPanel or battle view');
    const seedSave = {
      version: 1,
      updatedAt: Date.now(),
      player: { level: 3, xp: 0 },
      currency: { fragments: 500 },
      collection: {
        'Michele Castaldo': { collectedAt: Date.now(), level: 3, xp: 0 },
      },
      equipment: {},
      inventory: { potions: 1, items: [] },
      dailyTasks: {},
      flags: { welcomeBonusGranted: true },
      settings: { theme: 'default' },
    };
    await cdpB.eval(`localStorage.setItem('cardGame', ${JSON.stringify(JSON.stringify(seedSave))}); true`);
    const hasStartBtn = await cdpB.eval('!!document.querySelector("button[data-sp-play=\\"true\\"]")');
    if (hasStartBtn) {
      await cdpB.eval('document.querySelector("button[data-sp-play=\\"true\\"]").click(); true');
      await waitUntil(() => cdpB.eval('location.pathname === "/hub" || !!document.querySelector(".rs-live-status")'), 20000, 'enter game from StartPanel');
    }
    await cdpB.send('Page.navigate', { url: `${origin}/battle?mode=single` });
    await waitUntil(() => cdpB.eval(`!!document.querySelector('.rs-live-status') || Array.from(document.querySelectorAll('button')).some(b => b.textContent && b.textContent.includes('Inizia scontro'))`), 20000, 'Battle scouting or live arena');
    await cdpB.eval(`(() => {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Inizia scontro') && !b.disabled);
      if (btn) btn.click();
      return true;
    })()`);
    await waitUntil(async () => {
      if (state.dialogs.length > 0) return true;
      return cdpB.eval(`(() => {
        const status = document.querySelector('.rs-live-status')?.getAttribute('data-mode');
        const iframe = document.querySelector('iframe[title="Arena 2D del combattimento reale"]');
        const canvasReady = !!iframe?.contentDocument?.querySelector('canvas[data-startup-ms]');
        return status === 'ready' && canvasReady;
      })()`);
    }, 45000, 'Next.js /battle?mode=single Godot iframe ready').catch(async (err) => {
      const diag = await cdpB.eval(`(() => {
        const iframe = document.querySelector('iframe[title="Arena 2D del combattimento reale"]');
        return {
          url: location.href,
          status: document.querySelector('.rs-live-status')?.getAttribute('data-mode'),
          statusText: document.querySelector('.rs-live-status')?.textContent,
          iframeSrc: iframe?.getAttribute('src'),
          bodyText: document.body?.innerText?.slice(0, 600),
          canvas: !!iframe?.contentDocument?.querySelector('canvas'),
          msg: iframe?.contentDocument?.querySelector('#message')?.textContent,
        };
      })()`).catch((e) => ({ evalError: e.message }));
      console.error('SUITE B TIMEOUT DIAG:', JSON.stringify({ diag, dialogs: state.dialogs, consoleErrors: state.consoleErrors, exceptions: state.exceptions, failedRequests: state.failedRequests }, null, 2));
      throw err;
    });
    if (state.dialogs.length > 0) throw new Error(`Dialog during /battle?mode=single: ${JSON.stringify(state.dialogs)}`);
    await sleep(1200);
    await shot(cdpB, '09-next-battle-live.png');

    // Performance benchmark: measure live WebGL battle FPS + frame-time p95 over 1.2s
    const perfBench = await cdpB.eval(`new Promise((resolve) => {
      const deltas = [];
      let prev = performance.now();
      const start = prev;
      function step(now) {
        deltas.push(now - prev);
        prev = now;
        if (now - start < 1100) requestAnimationFrame(step);
        else {
          deltas.sort((a, b) => a - b);
          const avgMs = deltas.reduce((s, v) => s + v, 0) / Math.max(1, deltas.length);
          const p95Ms = deltas[Math.min(deltas.length - 1, Math.floor(deltas.length * 0.95))] || avgMs;
          const dropped = deltas.filter((d) => d > 50).length;
          const blurCount = Array.from(document.querySelectorAll('.rs-combat-immersive *')).filter((el) => {
            const st = getComputedStyle(el);
            return (st.backdropFilter && st.backdropFilter !== 'none') || (st.webkitBackdropFilter && st.webkitBackdropFilter !== 'none');
          }).length;
          resolve({
            frames: deltas.length,
            avgFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
            p95FrameMs: Number(p95Ms.toFixed(1)),
            droppedFrames: dropped,
            backdropBlurLayers: blurCount,
          });
        }
      }
      requestAnimationFrame(step);
    })`);

    // Queue a skill card & execute to verify tactical card-call ribbon or half-screen cut-in + turn resolution!
    await waitUntil(() => cdpB.eval('!!document.querySelector("[data-testid^=\\"rs-hand-card-\\"]:not(:disabled)")'), 20000, 'card tray hand card enabled');
    await cdpB.eval(`(() => {
      const cards = Array.from(document.querySelectorAll('[data-testid^="rs-hand-card-"]:not(:disabled)'));
      if (cards[0]) cards[0].click();
      if (cards[1]) cards[1].click();
      return cards.length;
    })()`);
    await waitUntil(() => cdpB.eval('!!document.querySelector("[data-testid=\\"rs-execute-btn\\"]:not(:disabled)")'), 5000, 'execute combo button enabled');
    await cdpB.eval('document.querySelector("[data-testid=\\"rs-execute-btn\\"]:not(:disabled)")?.click(); true');
    await sleep(320);
    const specialHighlightVisible = await cdpB.eval('!!document.querySelector("[data-testid=\\"tactical-card-ribbon\\"], [data-testid=\\"halfscreen-comic-cutin\\"]")');
    await shot(cdpB, '10-next-battle-special.png');
    await waitUntil(() => cdpB.eval('!!document.querySelector("[data-testid=\\"rs-card-tray\\"][data-my-turn=\\"true\\"] [data-testid^=\\"rs-hand-card-\\"]:not(:disabled)") || !!document.querySelector(".rs-outcome, .rs-result, dialog.rs-battle-result[open]") || /Vittoria|Sconfitta/.test(document.body.innerText)'), 20000, 'card combo turn resolution');
    await shot(cdpB, '10-next-battle-turn.png');
    const overflowBattle = await cdpB.eval('document.documentElement.scrollWidth > innerWidth');

    // Mobile landscape benchmark (844x390) on live battle
    await cdpB.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } });
    await sleep(500);
    await shot(cdpB, '13-mobile-landscape-battle.png');
    const overflowMobileLandscape = await cdpB.eval('document.documentElement.scrollWidth > innerWidth');
    await cdpB.send('Emulation.clearDeviceMetricsOverride');

    // Capture Hub animated carousel stage screenshot + verify clicking Next switches active card!
    await cdpB.send('Page.navigate', { url: `${origin}/hub` });
    await waitUntil(() => cdpB.eval('!!document.querySelector(".hub-deck.hub-carousel")'), 15000, 'Hub carousel loaded');
    await sleep(600);
    const hubInitialSection = await cdpB.eval('document.querySelector(".hub-deck.hub-carousel")?.getAttribute("data-active-section") || ""');
    await shot(cdpB, '14-hub-rpg-theme.png');
    await cdpB.eval('document.querySelector(".hub-stage-nav.is-next")?.click(); true');
    await sleep(650);
    const hubSwitchedSection = await cdpB.eval('document.querySelector(".hub-deck.hub-carousel")?.getAttribute("data-active-section") || ""');
    await shot(cdpB, '15-hub-carousel-switched.png');
    const hubCarouselSwitched = Boolean(hubInitialSection && hubSwitchedSection && hubInitialSection !== hubSwitchedSection);
    const overflowHub = await cdpB.eval('document.documentElement.scrollWidth > innerWidth');

    // Real Training Dojo page (/battle?zone=prova&card=Michele%20Castaldo)
    await cdpB.send('Page.navigate', { url: `${origin}/battle?zone=prova&card=Michele%20Castaldo` });
    await waitUntil(async () => {
      if (state.dialogs.length > 0) return true;
      return cdpB.eval(`(() => {
        const status = document.querySelector('.rs-live-status')?.getAttribute('data-mode');
        const iframe = document.querySelector('iframe[title="Arena 2D del combattimento reale"]');
        const canvasReady = !!iframe?.contentDocument?.querySelector('canvas[data-startup-ms]');
        const panelReady = !!document.querySelector('.rs-training-lab');
        return status === 'ready' && canvasReady && panelReady;
      })()`);
    }, 45000, 'Next.js Dojo /battle?zone=prova ready');
    await sleep(1200);
    await shot(cdpB, '11-next-dojo-dummy.png');

    // Toggle dormant sleep -> fire shot -> test Dummy KO
    const clickButtonText = async (labelPart) => {
      const ok = await cdpB.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes(${JSON.stringify(labelPart)}) && !b.disabled);
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      if (!ok) throw new Error(`Button not found or disabled: "${labelPart}"`);
    };
    await clickButtonText('Fermo (non attacca)');
    await sleep(800);
    await clickButtonText('Fatti colpire ora');
    await sleep(900);
    await waitUntil(() => cdpB.eval(`Array.from(document.querySelectorAll('button')).some(b => b.textContent && b.textContent.includes('Prova KO manichino') && !b.disabled)`), 15000, 'Prova KO manichino re-enabled');
    await clickButtonText('Prova KO manichino');
    await sleep(2200);
    await shot(cdpB, '12-next-dojo-ko.png');
    const overflowDojo = await cdpB.eval('document.documentElement.scrollWidth > innerWidth');

    state.checks.suiteB = {
      specialHighlightVisible,
      hubCarouselSwitched,
      perfBench,
      overflowBattle,
      overflowMobileLandscape,
      overflowHub,
      overflowDojo,
    };

    const requiredPacks = [
      'antonio.pck', 'bruno_solo.pck', 'cesarini_solo.pck', 'dummy.pck', 'marco.pck',
      'mario.pck', 'matteo.pck', 'michele.pck', 'michele_bruno.pck', 'ugo.pck', 'ugo_solo.pck',
    ];
    const missingPacks = requiredPacks.filter((p) => !state.loadedPacks.has(p));

    const summary = {
      runtimeId: manifest.id,
      dialogs: state.dialogs,
      consoleErrors: state.consoleErrors,
      exceptions: state.exceptions,
      failedRequests: state.failedRequests,
      missingPacks,
      loadedCore: [...state.loadedCore].sort(),
      loadedPacks: [...state.loadedPacks].sort(),
      shots: state.shots,
      checks: state.checks,
    };
    console.log('\n=== QA SUMMARY ===');
    console.log(JSON.stringify(summary, null, 2));

    if (
      state.dialogs.length > 0 ||
      state.consoleErrors.length > 0 ||
      state.exceptions.length > 0 ||
      state.failedRequests.length > 0 ||
      missingPacks.length > 0 ||
      !specialHighlightVisible ||
      !hubCarouselSwitched ||
      perfBench.backdropBlurLayers > 0 ||
      overflowBattle ||
      overflowMobileLandscape ||
      overflowHub ||
      overflowDojo
    ) {
      throw new Error('QA checks failed — inspect QA SUMMARY above.');
    }
    console.log('\nALL QA CHECKS PASSED.');
  } finally {
    for (const c of cdpClients) c.close();
    if (browser && browser.exitCode === null) browser.kill();
    if (server && server.exitCode === null) server.kill();
    cdnServer.close();
    await sleep(300);
    await fs.rm(profileDir, { recursive: true, force: true }).catch(() => {});
    if (process.exitCode && state.consoleAll.length) {
      console.error('\n--- Console tail ---\n' + state.consoleAll.slice(-20).join('\n'));
    }
    if (process.exitCode && serverLog) {
      console.error('\n--- Next.js server log tail ---\n' + serverLog.slice(-1500));
    }
  }
}

main().catch((err) => {
  console.error(`\nQA FAILED: ${err.message}`);
  process.exitCode = 1;
});
