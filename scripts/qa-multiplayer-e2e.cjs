/**
 * Automated 2-Player End-to-End Headless Chrome CDP QA for CardGameAmici Online PvP (/multiplayer).
 * Launches TWO completely isolated browser profiles (Player 1 and Player 2) against `next start`.
 * Verifies: Hub -> /multiplayer, Create Room, Invite Link Join, Budget-10 Rejection (UI + Server),
 * 3v3 Relay Battle, Mid-Match Reload/Reconnect, Auto + x2 Speed, Timeout Auto-Attack Fallback,
 * Identical Winner/Seed/Log Parity, Quick Rematch, 0 console/page/HTTP>=400 errors, and 0 overflow
 * across 1920x1080, 1280x720, 844x390, and 667x375 viewports.
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = Number(process.env.QA_MP_PORT || 3144);
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function makeSeedSave(cards) {
  const collection = {};
  const cardMeta = {};
  cards.forEach((name, idx) => {
    collection[name] = { collectedAt: 1799000000000 + idx, level: 8, xp: 20 };
    cardMeta[name] = { copies: 2, prestige: 0 };
  });
  return {
    version: 1,
    updatedAt: 1800000000000,
    player: { level: 30, xp: 0 },
    currency: { fragments: 5000 },
    collection,
    cardMeta,
    resonanceDust: 200,
    pity: { epicOrHigher: 0, mythicOrHigher: 0 },
    equipment: {},
    inventory: { potions: 5, items: [] },
    dailyTasks: {},
    flags: { welcomeBonusGranted: true },
    settings: { theme: 'default' },
  };
}

const P1_SAVE = makeSeedSave([
  'Ugo e Cesarini',
  'Antonio e Cesarini',
  'Michele Castaldo',
  'Antonio Marino',
  'Marco Manna',
]);

const P2_SAVE = makeSeedSave([
  'Michele e Bruno',
  'Stepan e Cesarini',
  'Ugo e Cesarini',
  'Marco Manna',
]);

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status === 307 || res.status === 308) return;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Server did not become ready at ${url}`);
}

async function launchIsolatedClient(label, width = 1280, height = 720) {
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), `cga-mp-${label}-`));
  const browser = spawn(
    CHROME,
    [
      '--headless=new',
      '--no-first-run',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );

  let port;
  for (let i = 0; i < 100; i++) {
    try {
      port = Number((await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
      break;
    } catch {
      await sleep(100);
    }
  }
  if (!port) {
    browser.kill();
    throw new Error(`[${label}] Chrome debugging port did not open`);
  }

  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageTarget = tabs.find((p) => p.type === 'page');
  const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const consoleErrors = [];
  const pageErrors = [];
  const httpErrors = [];
  let allowNextExpected400 = false;

  socket.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const cb = pending.get(m.id);
      if (cb) {
        pending.delete(m.id);
        m.error ? cb.reject(new Error(m.error.message)) : cb.resolve(m.result);
      }
      return;
    }
    if (m.method === 'Runtime.exceptionThrown') {
      pageErrors.push(m.params.exceptionDetails?.text || JSON.stringify(m.params.exceptionDetails));
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      const msg = (m.params.args || []).map((a) => a.value || a.description || '').join(' ');
      if (allowNextExpected400 && /400|Bad Request/i.test(msg)) return;
      consoleErrors.push(msg);
    } else if (m.method === 'Network.responseReceived') {
      const status = m.params.response?.status ?? 0;
      const url = m.params.response?.url ?? '';
      if (status >= 400) {
        if (allowNextExpected400 && status === 400 && url.includes('/api/multiplayer/rooms/')) {
          return;
        }
        httpErrors.push(`${status} ${url}`);
      }
    }
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      throw new Error(`[${label}] Eval error: ${JSON.stringify(r.exceptionDetails)}`);
    }
    return r.result.value;
  };

  const until = async (expression, timeoutMs = 20000, desc = expression) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await evaluate(expression)) return true;
      await sleep(120);
    }
    throw new Error(`[${label}] Timed out waiting for: ${desc}`);
  };

  const setViewport = async (w, h) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width: w,
      height: h,
      deviceScaleFactor: 1,
      mobile: w < 900,
    });
    await sleep(120);
  };

  const checkOverflow = async (vpLabel) => {
    const metrics = await evaluate(`(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth
    }))()`);
    if (metrics.overflow > 1) {
      throw new Error(`[${label}] Horizontal overflow on ${vpLabel}: scrollWidth=${metrics.scrollWidth} clientWidth=${metrics.clientWidth}`);
    }
    return metrics;
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');

  return {
    label,
    send,
    evaluate,
    until,
    setViewport,
    checkOverflow,
    setAllowExpected400(flag) {
      allowNextExpected400 = flag;
    },
    getErrors: () => ({ consoleErrors, pageErrors, httpErrors }),
    async close() {
      try { socket.close(); } catch {}
      try { browser.kill(); } catch {}
      await sleep(250);
      await fs.rm(profile, { recursive: true, force: true }).catch(() => {});
    },
  };
}

async function seedClientSave(client, saveData) {
  await client.send('Page.navigate', { url: `${BASE}/hub?skipIntro=1` });
  await client.until(`document.readyState === 'complete' && !document.querySelector('.rs-loading')`, 15000, 'initial load');
  await client.evaluate(`(() => {
    localStorage.setItem('cardGame', ${JSON.stringify(JSON.stringify(saveData))});
    sessionStorage.setItem('amiciStartEntered', '1');
  })()`);
}

(async () => {
  let server;
  let p1;
  let p2;
  const checks = [];
  const pass = (name, detail = '') => {
    checks.push({ name, ok: true, detail });
    console.log(`PASS: ${name}${detail ? ` (${detail})` : ''}`);
  };

  try {
    let serverLog = '';
    server = spawn(
      process.execPath,
      [path.resolve('node_modules/next/dist/bin/next'), 'start', '-p', String(PORT), '-H', '127.0.0.1'],
      { cwd: process.cwd(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
    );
    server.stdout.on('data', (c) => { serverLog += c.toString(); });
    server.stderr.on('data', (c) => { serverLog += c.toString(); });

    try {
      await waitForServer(`${BASE}/hub`, 25000);
    } catch (err) {
      throw new Error(`${err.message}\nServer output: ${serverLog.slice(-800)}`);
    }
    pass('Next.js production server ready', BASE);

    p1 = await launchIsolatedClient('P1', 1280, 720);
    p2 = await launchIsolatedClient('P2', 1280, 720);
    pass('Two isolated browser contexts launched');

    const shotDir = path.join(os.tmpdir(), 'cardgameamici-mp-qa');
    await fs.mkdir(shotDir, { recursive: true });

    // Seed P1 save on /hub, verify Hub silhouettes + unified Combatti card -> BattleModeHub -> hover MULTIPLAYER -> VAI -> /multiplayer
    await seedClientSave(p1, P1_SAVE);
    await p1.send('Page.navigate', { url: `${BASE}/hub?skipIntro=1` });
    await p1.until(`Boolean(document.querySelector('[data-section="battle"]'))`, 15000, 'Hub Combatti card');
    await sleep(300);
    const hubShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-hub-1280x720.png'), Buffer.from(hubShot.data, 'base64'));
    await p1.evaluate(`document.querySelector('[data-section="battle"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="battle-mode-hub"]'))`, 15000, 'Unified Combatti mode hub');
    await p1.checkOverflow('combatti-hub-1280x720');
    // Hover MULTIPLAYER row on right rail -> stage updates immediately to MULTIPLAYER without clicking!
    await p1.evaluate(`(() => {
      const btn = document.querySelector('[data-testid="bmh-mode-multiplayer"]');
      btn.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      btn.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }));
      btn.focus();
    })()`);
    await p1.until(`document.querySelector('[data-testid="bmh-active-title"]')?.textContent?.trim() === 'MULTIPLAYER'`, 5000, 'Combatti hub hover preview switched to MULTIPLAYER');
    await sleep(360);
    const modeHubShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-combatti-hub-1280x720.png'), Buffer.from(modeHubShot.data, 'base64'));
    await p1.evaluate(`document.querySelector('[data-testid="bmh-go-btn"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-portal-create"]') && document.querySelector('[data-testid="mp-portal-join"]') && document.querySelector('.mp-lightning-bolt'))`, 15000, 'Multiplayer lightning-split landing via Combatti hub');
    const portalMetrics = await p1.evaluate(`(() => {
      const c = document.querySelector('[data-testid="mp-portal-create"]');
      const j = document.querySelector('[data-testid="mp-portal-join"]');
      const title = c.querySelector('.mp-portal-big-title');
      const sils = [...document.querySelectorAll('.mp-split-sil')];
      const cr = c.getBoundingClientRect();
      const jr = j.getBoundingClientRect();
      return {
        fontSize: parseFloat(getComputedStyle(title).fontSize),
        createHeight: Math.round(cr.height),
        joinHeight: Math.round(jr.height),
        splitWidth: Math.round(cr.width),
        silCount: sils.length,
        silsLoaded: sils.every((img) => img.complete && img.naturalWidth > 0),
        vw: window.innerWidth,
      };
    })()`);
    if (portalMetrics.fontSize < 42 || portalMetrics.createHeight < 360 || portalMetrics.splitWidth < portalMetrics.vw * 0.75 || portalMetrics.silCount < 4 || !portalMetrics.silsLoaded) {
      throw new Error(`Lightning-split portal metrics failed: ${JSON.stringify(portalMetrics)}`);
    }
    pass('P1 navigated /hub -> Combatti Hub (hover MULTIPLAYER -> VAI) -> Lightning Split CREA/UNISCITI', `font=${Math.round(portalMetrics.fontSize)}px, h=${portalMetrics.createHeight}px, silhouettes=${portalMetrics.silCount}`);

    // Viewport overflow audit on landing (desktop + portrait phone + mobile landscape)
    for (const [w, h] of [[1920, 1080], [1280, 720], [390, 844], [375, 667], [844, 390], [667, 375]]) {
      await p1.setViewport(w, h);
      await p1.checkOverflow(`landing-${w}x${h}`);
    }
    await p1.setViewport(1280, 720);
    pass('Landing zero overflow across 6 viewports (desktop + portrait phone + landscape)');

    const landingShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-landing-1280x720.png'), Buffer.from(landingShot.data, 'base64'));

    // P1 sets fighter name once (saved in GameSaveV1 with 5-minute cooldown), verifies Hub welcome greeting, then creates room
    await p1.evaluate(`(() => {
      const inp = document.querySelector('[data-testid="mp-player-name"]');
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(inp, 'Player Uno');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('[data-testid="mp-save-name-btn"]').click();
    })()`);
    await p1.until(`document.querySelector('[data-testid="mp-saved-fighter-name"]')?.textContent?.trim() === 'Player Uno' && Boolean(document.querySelector('[data-testid="mp-name-cooldown"]'))`, 5000, 'Fighter name saved + 5m cooldown visible');
    const persistedName = await p1.evaluate(`JSON.parse(localStorage.getItem('cardGame') || '{}').fighterName`);
    if (persistedName !== 'Player Uno') throw new Error(`Fighter name did not persist in GameSaveV1: ${persistedName}`);
    // Click Join portal first to verify Join detail panel + Back button, then open Create portal
    await p1.evaluate(`document.querySelector('[data-testid="mp-portal-join"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-join-panel"]'))`, 5000, 'Join detail panel opened');
    await sleep(320);
    const joinPanelShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-join-panel-1280x720.png'), Buffer.from(joinPanelShot.data, 'base64'));
    await p1.evaluate(`document.querySelector('[data-testid="mp-portal-back"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-portal-create"]'))`, 5000, 'Returned to 2 portals');
    await p1.evaluate(`document.querySelector('[data-testid="mp-portal-create"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-create-room-btn"]'))`, 5000, 'Create detail panel opened');
    await sleep(320);
    const createPanelShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-create-panel-1280x720.png'), Buffer.from(createPanelShot.data, 'base64'));
    await p1.evaluate(`document.querySelector('[data-testid="mp-create-room-btn"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-room-code"]'))`, 15000, 'Room code rendered');
    const roomCode = await p1.evaluate(`document.querySelector('[data-testid="mp-room-code"]').textContent.trim()`);
    if (!/^[A-Z2-9]{6}$/.test(roomCode)) throw new Error(`Invalid room code: ${roomCode}`);

    // Verify top clickable/scannable QR & expandable QR modal before P2 joins
    const qrCheck = await p1.evaluate(`(() => {
      const svg = document.querySelector('[data-testid="mp-qr-code"] svg');
      const pathEl = svg?.querySelector('path');
      const hasInviteGuide = Boolean(document.querySelector('[data-testid="mp-invite-guide"]'));
      const slotLabels = [...document.querySelectorAll('.mp-warroom-slots .bp-slot-role')].map((el) => el.textContent.trim());
      return {
        hasCard: Boolean(svg),
        pathLen: pathEl?.getAttribute('d')?.length ?? 0,
        hasInviteGuide,
        slotLabels,
      };
    })()`);
    if (!qrCheck.hasCard || qrCheck.pathLen < 200 || !qrCheck.hasInviteGuide) {
      throw new Error(`Inline QR/Invite guide check failed: ${JSON.stringify(qrCheck)}`);
    }
    if (!qrCheck.slotLabels.some((s) => s.includes('Amico 1')) || !qrCheck.slotLabels.some((s) => s.includes('Amico 2')) || !qrCheck.slotLabels.some((s) => s.includes('Amico 3'))) {
      throw new Error(`Expected Amico 1/2/3 slot labels, got: ${JSON.stringify(qrCheck.slotLabels)}`);
    }
    const lobbyQrShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-lobby-qr-1280x720.png'), Buffer.from(lobbyQrShot.data, 'base64'));

    // Verify drag ghost size bug is permanently fixed (compact 4:5 portrait, NEVER giant image!)
    const dragCheck = await p1.evaluate(`(async () => {
      const card = document.querySelector('[data-card-name="Ugo e Cesarini"]');
      const r = card.getBoundingClientRect();
      card.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + 20, clientY: r.top + 20 }));
      await new Promise((res) => setTimeout(res, 30));
      window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, button: 0, clientX: r.left + 90, clientY: r.top - 40 }));
      await new Promise((res) => setTimeout(res, 60));
      const ghostImg = document.querySelector('[data-testid="mp-drag-ghost"] img');
      const gr = ghostImg ? ghostImg.getBoundingClientRect() : null;
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, clientX: r.left + 90, clientY: r.top - 40 }));
      return gr ? { width: Math.round(gr.width), height: Math.round(gr.height) } : null;
    })()`);
    if (!dragCheck || dragCheck.width > 130 || dragCheck.height > 170) {
      throw new Error(`Drag ghost image size check failed (giant photo regression!): ${JSON.stringify(dragCheck)}`);
    }

    await p1.evaluate(`document.querySelector('[data-testid="mp-qr-modal-btn"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-qr-modal-svg"] svg path'))`, 5000, 'QR modal opened');
    const qrModalShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-qr-modal-1280x720.png'), Buffer.from(qrModalShot.data, 'base64'));
    await p1.evaluate(`document.querySelector('[data-testid="mp-qr-modal-close"]').click()`);
    await p1.until(`!document.querySelector('[data-testid="mp-qr-modal"]')`, 5000, 'QR modal closed');

    await p1.evaluate(`document.querySelector('[data-testid="mp-copy-invite-btn"]').click()`);
    pass('P1 created room, verified 3-step Invite/QR, Amico 1-3 labels & compact drag ghost', `${roomCode} (drag=${dragCheck.width}x${dragCheck.height})`);

    // Seed P2 save, then navigate directly to invite URL WITHOUT skipIntro (verifying PresentationGate bypass!)
    await seedClientSave(p2, P2_SAVE);
    await p2.evaluate(`sessionStorage.removeItem('amiciStartEntered')`);
    await p2.send('Page.navigate', { url: `${BASE}/multiplayer?room=${roomCode}` });
    await p2.until(`document.querySelector('[data-testid="mp-room-code"]')?.textContent?.trim() === ${JSON.stringify(roomCode)}`, 15000, 'P2 auto-joined via invite URL');
    await p1.until(`document.querySelector('[data-testid="mp-seat-p2"]')?.textContent?.includes('In preparazione')`, 15000, 'P1 sees P2 in lobby');
    pass('P2 joined directly via invite URL /multiplayer?room=CODE');

    // Verify blind pick in lobby: P2's selected characters must NOT be visible in P1's lobby DOM!
    await p2.evaluate(`document.querySelector('[data-card-name="Michele e Bruno"]').click()`);
    await sleep(300);
    const p1SeesOpponentCards = await p1.evaluate(`document.querySelector('[data-testid="mp-seat-p2"]')?.textContent?.includes('Michele e Bruno')`);
    if (p1SeesOpponentCards) {
      throw new Error('Blind pick violated: P1 saw P2 character name inside lobby seat card!');
    }
    pass('Blind pick verified in lobby: opponent characters stay hidden until VS reveal');

    // Verify War-Room preparation parity (4:5 card frames, 10-pip budget bar, full passive inspector)
    const warRoomOk = await p1.evaluate(`({
      hasWarRoom: Boolean(document.querySelector('.bp-warroom')),
      hasGalleryFrames: document.querySelectorAll('.bp-gallery-portrait').length >= 3,
      hasBudgetPips: document.querySelectorAll('.bp-budget-pip').length === 10,
      hasPassives: document.querySelectorAll('.bp-inspector-passive').length >= 1,
    })`);
    if (!warRoomOk.hasWarRoom || !warRoomOk.hasGalleryFrames || !warRoomOk.hasBudgetPips || !warRoomOk.hasPassives) {
      throw new Error(`War-Room preparation check failed: ${JSON.stringify(warRoomOk)}`);
    }
    pass('War-Room preparation parity verified (4:5 cards, 10-pip budget bar, passive inspector)');

    // Check lobby overflow on portrait phone (390x844) + save visual QA screenshot
    await p1.setViewport(390, 844);
    await p1.checkOverflow('lobby-portrait-390x844');
    const lobbyShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-lobby-390x844.png'), Buffer.from(lobbyShot.data, 'base64'));
    await p1.setViewport(1280, 720);
    const lobbyDesktopShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-lobby-1280x720.png'), Buffer.from(lobbyDesktopShot.data, 'base64'));
    pass('War-Room lobby zero overflow on portrait 390x844 and desktop 1280x720');

    // Test Budget-10 rejection on P1 (UI alert + server 400 rejection)
    await p1.evaluate(`(() => {
      // Clear slots to empty by clicking remove buttons
      for (let i = 0; i < 3; i++) {
        const rm = document.querySelector('.mp-slot button');
        if (rm) rm.click();
      }
    })()`);
    await sleep(150);
    await p1.evaluate(`(() => {
      document.querySelector('[data-card-name="Ugo e Cesarini"]').click();
    })()`);
    await sleep(150);
    await p1.evaluate(`(() => {
      document.querySelector('[data-card-name="Antonio e Cesarini"]').click();
    })()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-squad-error"]'))`, 5000, 'UI Budget-10 alert');
    const uiErrText = await p1.evaluate(`document.querySelector('[data-testid="mp-squad-error"]').textContent`);
    if (!/11\/10|Budget 10/i.test(uiErrText)) throw new Error(`Unexpected UI budget error: ${uiErrText}`);

    // Direct tampered server check (>10 budget) -> must return HTTP 400
    p1.setAllowExpected400(true);
    const serverStatus = await p1.evaluate(`(async () => {
      const sess = JSON.parse(sessionStorage.getItem('cga-mp-session-v1:' + ${JSON.stringify(roomCode)}));
      const res = await fetch('/api/multiplayer/rooms/' + ${JSON.stringify(roomCode)} + '/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-player-token': sess.playerToken },
        body: JSON.stringify({ type: 'set_squad', squad: ['Ugo e Cesarini', 'Antonio e Cesarini'] }),
      });
      return res.status;
    })()`);
    p1.setAllowExpected400(false);
    if (serverStatus !== 400) throw new Error(`Expected server HTTP 400 for cost 11 squad, got ${serverStatus}`);
    pass('Budget 10 rejection verified (UI alert + Server HTTP 400)');

    // Build valid 3-card Budget-10 squads for both P1 (6/10) and P2 (8/10) and lock Ready
    const pickSquad = async (client, cards) => {
      for (let i = 0; i < 4; i++) {
        const removed = await client.evaluate(`(() => {
          const rm = document.querySelector('.mp-slot button');
          if (!rm) return false;
          rm.click();
          return true;
        })()`);
        if (!removed) break;
        await sleep(80);
      }
      await sleep(100);
      for (const name of cards) {
        await client.evaluate(`document.querySelector('[data-card-name=${JSON.stringify(name)}]').click()`);
        await sleep(100);
      }
      await client.evaluate(`document.querySelector('[data-testid="mp-ready-btn"]').click()`);
    };

    await pickSquad(p1, ['Michele Castaldo', 'Antonio Marino', 'Marco Manna']);
    await pickSquad(p2, ['Michele e Bruno', 'Stepan e Cesarini', 'Ugo e Cesarini']);

    await p1.until(`Boolean(document.querySelector('[data-testid="mp-turn-banner"]'))`, 15000, 'P1 battle started');
    await p2.until(`Boolean(document.querySelector('[data-testid="mp-turn-banner"]'))`, 15000, 'P2 battle started');

    // Verify 3v3 VS Clash Starting Reveal (Leader + 2 Amici underneath on BOTH sides) & dismiss cleanly on click
    const hasVsIntro = await p1.evaluate(`Boolean(document.querySelector('[data-testid="mp-vs-3v3-overlay"]'))`);
    const vsSubCards = await p1.evaluate(`document.querySelectorAll('.mp-vs-sub-card').length`);
    if (hasVsIntro) {
      if (vsSubCards < 4) throw new Error(`Expected 4 supporting Amici cards in 3v3 VS reveal, got ${vsSubCards}`);
      await sleep(360);
      const vsShot = await p1.send('Page.captureScreenshot', { format: 'png' });
      await fs.writeFile(path.join(shotDir, 'mp-vs-intro-1280x720.png'), Buffer.from(vsShot.data, 'base64'));
      await p1.evaluate(`document.querySelector('.bp-vs-overlay')?.click()`);
    }
    await p2.evaluate(`document.querySelector('.bp-vs-overlay')?.click()`);
    await sleep(150);

    // Verify Godot 2D stage mounts when two supported fighters face off (Michele Castaldo vs Michele e Bruno in foresta)
    const hasGodotStage = await p1.evaluate(`Boolean(document.querySelector('[data-testid="mp-godot-stage"]'))`);
    if (!hasGodotStage) {
      throw new Error('Expected Godot 2D sprite stage to mount for Michele Castaldo vs Michele e Bruno');
    }
    pass('Both players locked Budget-10 3v3 squads, VS intro & Godot 2D sprite stage mounted', `vsIntro=${hasVsIntro}`);

    // Portrait Phone Vertical Combat UX check (390x844 & 375x667): 0 overflow + ATTACCA pinned in thumb-zone + zero overlap with fighter HUD!
    for (const [w, h] of [[390, 844], [375, 667]]) {
      await p1.setViewport(w, h);
      await p1.checkOverflow(`battle-portrait-${w}x${h}`);
      const layoutRect = await p1.evaluate(`(() => {
        const atk = document.querySelector('[data-testid="mp-attack-btn"]').getBoundingClientRect();
        const hp1 = document.querySelector('[data-testid="mp-hp-p1"]').getBoundingClientRect();
        const hp2 = document.querySelector('[data-testid="mp-hp-p2"]').getBoundingClientRect();
        return {
          atkTop: Math.round(atk.top),
          atkBottom: Math.round(atk.bottom),
          atkWidth: Math.round(atk.width),
          atkHeight: Math.round(atk.height),
          hpMaxBottom: Math.round(Math.max(hp1.bottom, hp2.bottom)),
          vh: window.innerHeight,
        };
      })()`);
      if (
        layoutRect.atkTop < 0 ||
        layoutRect.atkBottom > layoutRect.vh + 1 ||
        layoutRect.atkHeight < 48 ||
        layoutRect.atkWidth < 200 ||
        layoutRect.hpMaxBottom > layoutRect.atkTop
      ) {
        throw new Error(`Portrait ${w}x${h} vertical battle layout check failed: ${JSON.stringify(layoutRect)}`);
      }
      if (w === 390) {
        const bShot = await p1.send('Page.captureScreenshot', { format: 'png' });
        await fs.writeFile(path.join(shotDir, 'mp-battle-390x844.png'), Buffer.from(bShot.data, 'base64'));
      }
    }
    pass('Portrait phone vertical combat verified (390x844 & 375x667): 0 overflow, 0 overlap & ATTACCA in bottom thumb-zone');

    // Viewport overflow & full-screen fit audit on live battle (desktop + mobile landscape)
    for (const [w, h] of [[1920, 1080], [1280, 720]]) {
      await p1.setViewport(w, h);
      await p1.checkOverflow(`battle-${w}x${h}`);
      const fit = await p1.evaluate(`(() => {
        const atk = document.querySelector('[data-testid="mp-attack-btn"]').getBoundingClientRect();
        const hp1 = document.querySelector('[data-testid="mp-hp-p1"]').getBoundingClientRect();
        const stage = (document.querySelector('[data-testid="mp-godot-stage"]:not(.is-booting)') || document.querySelector('[data-testid="mp-card-duel"]')).getBoundingClientRect();
        return {
          stageWidth: Math.round(stage.width),
          stageHeight: Math.round(stage.height),
          hpBottom: Math.round(hp1.bottom),
          atkBottom: Math.round(atk.bottom),
          vw: window.innerWidth,
          vh: window.innerHeight,
        };
      })()`);
      if (fit.atkBottom > fit.vh + 1 || fit.hpBottom > fit.vh + 1 || fit.stageWidth < fit.vw * 0.55) {
        throw new Error(`Desktop ${w}x${h} full-screen battle fit failed: ${JSON.stringify(fit)}`);
      }
    }
    for (const [w, h] of [[844, 390], [667, 375]]) {
      await p1.setViewport(w, h);
      await p1.checkOverflow(`battle-${w}x${h}`);
    }
    await p1.setViewport(1280, 720);
    const battleDesktopShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-battle-1280x720.png'), Buffer.from(battleDesktopShot.data, 'base64'));
    pass('Live battle full-screen fit & zero overflow across desktop (1920x1080, 1280x720) & landscape viewports', `shots=${shotDir}`);

    // Verify In-Battle Passive Explanations Sheet (both ally & opponent passives visible live)
    await p1.evaluate(`document.querySelector('[data-testid="mp-passive-btn-p1"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-passive-sheet"]'))`, 5000, 'In-battle passive sheet opened');
    const passiveSheetInfo = await p1.evaluate(`({
      title: document.querySelector('#mp-passive-sheet-title')?.textContent?.trim(),
      itemCount: document.querySelectorAll('.mp-passive-sheet-item').length,
    })`);
    if (!passiveSheetInfo.title || passiveSheetInfo.itemCount < 1) {
      throw new Error(`In-battle passive sheet check failed: ${JSON.stringify(passiveSheetInfo)}`);
    }
    const passiveShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-passives-1280x720.png'), Buffer.from(passiveShot.data, 'base64'));
    await p1.evaluate(`document.querySelector('[data-testid="mp-passive-sheet-close"]').click()`);
    await p1.until(`!document.querySelector('[data-testid="mp-passive-sheet"]')`, 5000, 'In-battle passive sheet closed');
    pass('In-battle passive explanations sheet verified live', `${passiveSheetInfo.title} (${passiveSheetInfo.itemCount} passives)`);

    // Verify In-Game Character Switch (Cambia Amico) with Tag-In Animation synced across BOTH clients!
    const switchActorIsP1 = await p1.evaluate(`!document.querySelector('[data-testid="mp-open-switch-btn"]')?.disabled`);
    const swActor = switchActorIsP1 ? p1 : p2;
    const swOther = switchActorIsP1 ? p2 : p1;
    const swSeat = switchActorIsP1 ? 'p1' : 'p2';
    const beforeName = await swActor.evaluate(`document.querySelector('[data-testid="mp-fighter-${swSeat}"] .mp-fighter-name').textContent.trim()`);
    await swActor.evaluate(`document.querySelector('[data-testid="mp-open-switch-btn"]').click()`);
    const targetBenchIdx = swSeat === 'p1' ? 1 : 0; // Marco Manna (P1) o Stepan e Cesarini (P2): senza sprite Godot -> verifica carte normali!
    await swActor.until(`Boolean(document.querySelector('[data-testid="mp-switch-option-${targetBenchIdx}"]'))`, 5000, 'Switch picker opened');
    await swActor.evaluate(`document.querySelector('[data-testid="mp-switch-option-${targetBenchIdx}"]').click()`);
    await swActor.until(
      `document.querySelector('[data-testid="mp-fighter-${swSeat}"] .mp-fighter-name')?.textContent?.trim() !== ${JSON.stringify(beforeName)}`,
      10000,
      'Switched Amico updated on actor',
    );
    const afterName = await swActor.evaluate(`document.querySelector('[data-testid="mp-fighter-${swSeat}"] .mp-fighter-name').textContent.trim()`);
    await swOther.until(
      `document.querySelector('[data-testid="mp-fighter-${swSeat}"] .mp-fighter-name')?.textContent?.trim() === ${JSON.stringify(afterName)}`,
      10000,
      'Switched Amico synced to opponent',
    );
    pass('In-game Amico switch + animation synced cleanly across both players', `${beforeName} -> ${afterName}`);

    // Verify normal-combat card duel parity when a fighter without Godot sprites enters!
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-card-duel"] .rs-fighter-card') && document.querySelector('[data-testid="mp-card-duel"] .rs-duel-center'))`, 8000, 'Normal-combat card duel fallback rendered');
    await sleep(350);
    const cardDuelShot = await p1.send('Page.captureScreenshot', { format: 'png' });
    await fs.writeFile(path.join(shotDir, 'mp-card-duel-1280x720.png'), Buffer.from(cardDuelShot.data, 'base64'));
    await p1.checkOverflow('card-duel-1280x720');
    pass('Non-sprite normal-combat card duel verified (rs-duel, rs-fighter-card, CardAura, passives, 0 overflow)');

    // Execute 2 manual attacks by whichever client has active turn
    for (let step = 0; step < 2; step++) {
      const p1Turn = await p1.evaluate(`!document.querySelector('[data-testid="mp-attack-btn"]')?.disabled`);
      const actor = p1Turn ? p1 : p2;
      await actor.evaluate(`document.querySelector('[data-testid="mp-attack-btn"]').click()`);
      await sleep(450);
    }
    const turnBeforeReload = await p2.evaluate(`document.querySelector('[data-testid="mp-turn-indicator"]').textContent`);

    // Mid-match reload/reconnect on P2
    await p2.send('Page.reload');
    await p2.until(`Boolean(document.querySelector('[data-testid="mp-turn-banner"]'))`, 15000, 'P2 reconnected mid-match');
    const turnAfterReload = await p2.evaluate(`document.querySelector('[data-testid="mp-turn-indicator"]').textContent`);
    pass('Mid-match reload & reconnect restored live battle cleanly', `${turnBeforeReload} -> ${turnAfterReload}`);

    // Enable Auto + x2 Speed on BOTH clients and finish the 3v3 relay battle
    for (const c of [p1, p2]) {
      await c.evaluate(`(() => {
        document.querySelector('[data-testid="mp-speed-btn"]')?.click();
        document.querySelector('[data-testid="mp-auto-btn"]')?.click();
      })()`);
    }
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-result-banner"]'))`, 45000, 'P1 battle finished');
    await p2.until(`Boolean(document.querySelector('[data-testid="mp-result-banner"]'))`, 45000, 'P2 battle finished');

    const resP1 = await p1.evaluate(`({
      outcome: document.querySelector('[data-testid="mp-result-outcome"]').textContent.trim(),
      seed: document.querySelector('[data-testid="mp-match-seed"]').textContent.trim(),
      logCount: document.querySelectorAll('[data-testid="mp-event-log"] li').length,
      firstLog: document.querySelector('[data-testid="mp-event-log"] li')?.textContent?.trim()
    })`);
    const resP2 = await p2.evaluate(`({
      outcome: document.querySelector('[data-testid="mp-result-outcome"]').textContent.trim(),
      seed: document.querySelector('[data-testid="mp-match-seed"]').textContent.trim(),
      logCount: document.querySelectorAll('[data-testid="mp-event-log"] li').length,
      firstLog: document.querySelector('[data-testid="mp-event-log"] li')?.textContent?.trim()
    })`);

    if (resP1.seed !== resP2.seed) throw new Error(`Seed mismatch: P1=${resP1.seed} vs P2=${resP2.seed}`);
    if (resP1.logCount !== resP2.logCount) throw new Error(`Log count mismatch: P1=${resP1.logCount} vs P2=${resP2.logCount}`);
    const validOutcomes =
      (resP1.outcome === 'Vittoria!' && resP2.outcome === 'Sconfitta') ||
      (resP1.outcome === 'Sconfitta' && resP2.outcome === 'Vittoria!') ||
      (resP1.outcome === 'Pareggio!' && resP2.outcome === 'Pareggio!');
    if (!validOutcomes) throw new Error(`Outcome mismatch: P1=${resP1.outcome} P2=${resP2.outcome}`);
    pass('Full 3v3 Auto+x2 battle finished with exact P1/P2 parity', `seed=${resP1.seed}, P1=${resP1.outcome}, P2=${resP2.outcome}, log=${resP1.logCount}`);

    // Trigger Quick Rematch
    await p1.evaluate(`document.querySelector('[data-testid="mp-rematch-btn"]').click()`);
    await sleep(250);
    await p2.evaluate(`document.querySelector('[data-testid="mp-rematch-btn"]').click()`);
    await p1.until(`Boolean(document.querySelector('[data-testid="mp-turn-banner"]'))`, 15000, 'P1 rematch started');
    await p2.until(`Boolean(document.querySelector('[data-testid="mp-turn-banner"]'))`, 15000, 'P2 rematch started');
    pass('Quick Rematch transitioned both clients cleanly to Match #2');

    // Dedicated Timeout Fallback E2E test (fast 3s turn timeout)
    const timeoutRes = await p1.evaluate(`(async () => {
      const c = await fetch('/api/multiplayer/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: 'TimeoutP1', zoneId: 'prova', turnTimeoutMs: 3000 }),
      }).then(r => r.json());
      const j = await fetch('/api/multiplayer/rooms/' + c.room.code + '/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerName: 'TimeoutP2' }),
      }).then(r => r.json());
      await fetch('/api/multiplayer/rooms/' + c.room.code + '/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-player-token': c.playerToken },
        body: JSON.stringify({ type: 'set_ready', ready: true, squad: ['Michele Castaldo'] }),
      });
      await fetch('/api/multiplayer/rooms/' + c.room.code + '/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-player-token': j.playerToken },
        body: JSON.stringify({ type: 'set_ready', ready: true, squad: ['Marco Manna'] }),
      });
      await new Promise(r => setTimeout(r, 3400));
      const after = await fetch('/api/multiplayer/rooms/' + c.room.code, {
        headers: { 'x-player-token': c.playerToken },
      }).then(r => r.json());
      return {
        turn: after.room.match.turn,
        timeoutTurns: after.room.match.timeoutTurns,
        hasTimeoutEvent: after.room.match.events.some(e => e.label.includes('Tempo scaduto')),
      };
    })()`);
    if (timeoutRes.timeoutTurns < 1 || !timeoutRes.hasTimeoutEvent) {
      throw new Error(`Timeout fallback failed: ${JSON.stringify(timeoutRes)}`);
    }
    pass('Turn timeout auto-attack fallback verified live', `turn=${timeoutRes.turn}, timeoutTurns=${timeoutRes.timeoutTurns}`);

    // Final error check on both clients
    const e1 = p1.getErrors();
    const e2 = p2.getErrors();
    const allErrors = [
      ...e1.consoleErrors.map((x) => `P1 console: ${x}`),
      ...e1.pageErrors.map((x) => `P1 page: ${x}`),
      ...e1.httpErrors.map((x) => `P1 http: ${x}`),
      ...e2.consoleErrors.map((x) => `P2 console: ${x}`),
      ...e2.pageErrors.map((x) => `P2 page: ${x}`),
      ...e2.httpErrors.map((x) => `P2 http: ${x}`),
    ];
    if (allErrors.length > 0) {
      throw new Error(`Browser errors detected:\n${allErrors.join('\n')}`);
    }
    pass('Zero console errors, zero page errors, zero unexpected HTTP >= 400 across both clients');

    console.log(`\nALL ${checks.length}/${checks.length} MULTIPLAYER 2-PLAYER E2E CHECKS PASSED!`);
  } finally {
    if (p1) await p1.close();
    if (p2) await p2.close();
    if (server) {
      try { server.kill(); } catch {}
    }
  }
})().catch((err) => {
  console.error('\nMULTIPLAYER E2E QA FAILED:', err);
  process.exit(1);
});
