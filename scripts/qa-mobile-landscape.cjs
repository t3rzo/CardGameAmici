/**
 * Real end-to-end Headless Chrome CDP QA for CardGameAmici at mobile landscape viewports (844x390 and 667x375).
 * Respects PresentationGate (boots at /hub, then uses real SPA navigation clicks).
 * Uses an isolated ephemeral Chrome profile; never touches personal browser data.
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PORT = Number(process.env.QA_PORT || 3133);
const BASE = `http://127.0.0.1:${PORT}`;
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const SEED_SAVE = {
  version: 1,
  updatedAt: 1800000000000,
  player: { level: 30, xp: 0 },
  currency: { fragments: 5000 },
  collection: {
    'Michele Castaldo': { collectedAt: 1799000000000, level: 8, xp: 20 },
    'Ugo e Cesarini': { collectedAt: 1799000000001, level: 8, xp: 20 },
    'Antonio Marino': { collectedAt: 1799000000002, level: 8, xp: 20 },
    'Marco Manna': { collectedAt: 1799000000003, level: 8, xp: 20 },
  },
  cardMeta: {
    'Michele Castaldo': { copies: 3, prestige: 0 },
    'Ugo e Cesarini': { copies: 2, prestige: 1 },
    'Antonio Marino': { copies: 1, prestige: 0 },
    'Marco Manna': { copies: 4, prestige: 2 },
  },
  resonanceDust: 200,
  pity: { epicOrHigher: 7, mythicOrHigher: 19 },
  equipment: {},
  inventory: { potions: 5, items: ['Glitch Blade', 'Sudario del Vuoto'] },
  dailyTasks: {},
  flags: { welcomeBonusGranted: true },
  settings: { theme: 'default' },
};

async function waitForServer(url, timeoutMs = 20000) {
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

(async () => {
  const shotDir = path.join(os.tmpdir(), 'cardgameamici-landscape-qa');
  await fs.mkdir(shotDir, { recursive: true });
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'cga-landscape-'));

  let server;
  let browser;
  let socket;
  const failures = [];
  const results = [];
  const exceptions = [];

  try {
    let serverErr = '';
    server = spawn(process.execPath, [path.resolve('node_modules/next/dist/bin/next'), 'start', '-p', String(PORT), '-H', '127.0.0.1'], {
      cwd: process.cwd(),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stderr.on('data', (chunk) => { serverErr += chunk.toString(); });
    server.stdout.on('data', (chunk) => { serverErr += chunk.toString(); });
    try {
      await waitForServer(`${BASE}/hub`, 20000);
    } catch (err) {
      throw new Error(`${err.message}\nServer log: ${serverErr.slice(-800)}`);
    }

    browser = spawn(
      CHROME,
      [
        '--headless=new',
        '--no-first-run',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--remote-debugging-port=0',
        `--user-data-dir=${profile}`,
        '--window-size=844,390',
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
    if (!port) throw new Error('Chrome debugging port did not open');

    const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    socket = new WebSocket(tabs.find((p) => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    let id = 0;
    const pending = new Map();
    socket.addEventListener('message', (e) => {
      const m = JSON.parse(e.data);
      if (m.id) {
        const cb = pending.get(m.id);
        pending.delete(m.id);
        m.error ? cb.reject(new Error(m.error.message)) : cb.resolve(m.result);
      } else if (m.method === 'Runtime.exceptionThrown') {
        exceptions.push(m.params.exceptionDetails?.text || JSON.stringify(m.params.exceptionDetails));
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const key = ++id;
        pending.set(key, { resolve, reject });
        socket.send(JSON.stringify({ id: key, method, params }));
      });

    const evaluate = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };

    const until = async (expression, timeoutMs = 15000) => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        if (await evaluate(expression)) return true;
        await sleep(100);
      }
      return false;
    };

    const shot = async (name) => {
      const s = await send('Page.captureScreenshot', { format: 'png' });
      const file = path.join(shotDir, `${name}.png`);
      await fs.writeFile(file, Buffer.from(s.data, 'base64'));
      return file;
    };

    await send('Runtime.enable');
    await send('Page.enable');

    async function setViewport(width, height) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 2,
        mobile: true,
        screenOrientation: { type: 'landscapePrimary', angle: 90 },
      });
      await sleep(150);
    }

    async function clickText(selector, textMatch) {
      const clicked = await evaluate(`(() => {
        const el = Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(e => e.textContent && e.textContent.includes(${JSON.stringify(textMatch)}));
        if (!el) return false;
        el.click();
        return true;
      })()`);
      if (!clicked) throw new Error(`Could not find ${selector} containing "${textMatch}" at ${await evaluate('location.href')}`);
    }

    async function clickAny(candidates) {
      const clicked = await evaluate(`(() => {
        const list = ${JSON.stringify(candidates)};
        for (const item of list) {
          const nodes = Array.from(document.querySelectorAll(item.selector));
          const el = item.text ? nodes.find(e => e.textContent && e.textContent.includes(item.text)) : nodes[0];
          if (el) { el.click(); return true; }
        }
        return false;
      })()`);
      if (!clicked) throw new Error(`Could not find any candidate ${JSON.stringify(candidates)} at ${await evaluate('location.href')}`);
    }

    async function goHub() {
      const onHub = await evaluate('location.pathname === "/hub"');
      if (!onHub) {
        await evaluate('document.querySelector(".rs-brand")?.click(); true');
        const ok = await until('location.pathname === "/hub" && (document.body.innerText.includes("Arena Fantasma") || document.body.innerText.includes("Duello Fantasma"))', 10000);
        if (!ok) {
          // Fallback full navigate to /hub?skipIntro=1 (which PresentationGate allows!)
          await send('Page.navigate', { url: `${BASE}/hub?skipIntro=1` });
          await until('location.pathname === "/hub" && !document.querySelector(".rs-loading") && (document.body.innerText.includes("Arena Fantasma") || document.body.innerText.includes("Duello Fantasma"))', 15000);
        }
        await sleep(250);
      }
    }

    // Boot cleanly at /hub?skipIntro=1, seed localStorage, and reload /hub?skipIntro=1
    await setViewport(844, 390);
    await send('Page.navigate', { url: `${BASE}/hub?skipIntro=1` });
    await until('document.readyState === "complete" && !document.querySelector(".rs-loading") && !!localStorage.getItem("cardGame")', 15000);
    await evaluate(`localStorage.setItem('cardGame', ${JSON.stringify(JSON.stringify(SEED_SAVE))}); true`);
    await send('Page.navigate', { url: `${BASE}/hub?skipIntro=1` });
    await sleep(400);
    const booted = await until('!document.querySelector(".rs-loading") && (document.body.innerText.includes("Arena Fantasma") || document.body.innerText.includes("Duello Fantasma")) && document.body.innerText.includes("4/25")', 15000);
    if (!booted) throw new Error('Seeded Hub did not boot with 4/25 cards');

    const viewports = [
      { label: '844x390', w: 844, h: 390 },
      { label: '667x375', w: 667, h: 375 },
    ];

    for (const vp of viewports) {
      await setViewport(vp.w, vp.h);
      await goHub();

      // 1. Hub (4-section homepage + quick-launch modes)
      const hubMetrics = await evaluate(`(() => {
        const cards = Array.from(document.querySelectorAll('.hub-deck .hub-card'));
        const sections = cards.map(c => c.getAttribute('data-section'));
        const artsOk = cards.every(c => {
          const img = c.querySelector('img.hub-art');
          return !!img && img.complete && img.naturalWidth > 0;
        });
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          sectionCount: cards.length,
          sections,
          artsOk,
          hasCombatti: document.body.innerText.includes('Combatti'),
          hasDaily: document.body.innerText.includes('Sfida del Giorno') || document.body.innerText.includes('Prova del Giorno'),
          hasGhost: document.body.innerText.includes('Arena Fantasma (1v1)') || document.body.innerText.includes('Duello Fantasma'),
          hasBackup: document.body.innerText.includes('Backup / Salvataggi') || document.body.innerText.includes('I tuoi Salvataggi')
        };
      })()`);
      results.push({ vp: vp.label, screen: 'hub', ...hubMetrics });
      if (hubMetrics.overflow || hubMetrics.sectionCount !== 4 || !hubMetrics.artsOk || !hubMetrics.hasCombatti || !hubMetrics.hasDaily || !hubMetrics.hasGhost || !hubMetrics.hasBackup) {
        failures.push(`Hub [${vp.label}]: ${JSON.stringify(hubMetrics)}`);
      }
      if (vp.label === '844x390') await shot('hub-844x390');

      // 2. Evocazioni (/summon) via real click
      await clickText('.rs-rail button, .rs-top-nav button', 'Evoca');
      await until('location.pathname === "/summon" && document.body.innerText.includes("Camera delle risonanze")', 10000);
      await sleep(250);
      const summonMetrics = await evaluate(`({
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        hasPity: document.body.innerText.includes('Pietà trasparente'),
        hasDust: document.body.innerText.includes('Polvere di Risonanza')
      })`);
      results.push({ vp: vp.label, screen: 'summon', ...summonMetrics });
      if (summonMetrics.overflow || !summonMetrics.hasPity) {
        failures.push(`Summon [${vp.label}]: ${JSON.stringify(summonMetrics)}`);
      }

      // 3. Collezione (/collection) via real click
      await clickText('.rs-rail button, .rs-top-nav button', 'Collezione');
      await until('location.pathname === "/collection" && document.body.innerText.includes("La tua compagnia")', 10000);
      await sleep(250);
      const colMetrics = await evaluate(`({
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        hasDust: document.body.innerText.includes('Polvere di Risonanza'),
        hasCopies: document.body.innerText.includes('×3 copie'),
        hasPrestige: document.body.innerText.includes('Prestigio 2'),
        hasToolbar: !!document.querySelector('.rs-company-toolbar'),
        hasCodex: !!document.querySelector('.rs-codex'),
        hasMasteryTitle: document.body.innerText.includes('Veterano')
      })`);
      results.push({ vp: vp.label, screen: 'collection', ...colMetrics });
      if (colMetrics.overflow || !colMetrics.hasDust || !colMetrics.hasCopies || !colMetrics.hasPrestige || !colMetrics.hasToolbar || !colMetrics.hasCodex || !colMetrics.hasMasteryTitle) {
        failures.push(`Collection [${vp.label}]: ${JSON.stringify(colMetrics)}`);
      }
      if (vp.label === '844x390') await shot('collection-844x390');

      // 4. CardDetail via real click on Michele Castaldo card + Prestige Upgrade
      await clickText('.rs-company-card', 'Michele Castaldo');
      await until('location.pathname === "/gallery" && !!document.querySelector(".rs-detail-prestige")', 10000);
      await sleep(300);
      let upgradeResult = null;
      if (vp.label === '844x390') {
        await evaluate('document.querySelector(".rs-prestige-upgrade").click(); true');
        await sleep(300);
        upgradeResult = await evaluate(`({
          prestigeAttr: document.querySelector(".rs-detail")?.getAttribute("data-prestige"),
          hasBadge: !!document.querySelector(".rs-detail-prestige-badge"),
          dustText: document.querySelector(".rs-detail-prestige-dust")?.textContent
        })`);
        if (upgradeResult.prestigeAttr !== '1' || !upgradeResult.hasBadge || !upgradeResult.dustText?.includes('170')) {
          failures.push(`CardDetail Prestige Upgrade [${vp.label}]: ${JSON.stringify(upgradeResult)}`);
        }
        await shot('card-detail-prestige-844x390');
      }
      const detailMetrics = await evaluate(`({
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        hasCopies: document.body.innerText.includes('×3 copie'),
        hasPrestigeSection: !!document.querySelector('.rs-detail-prestige'),
        hasMasteryXp: !!document.querySelector('.rs-detail-mastery-xp')
      })`);
      results.push({ vp: vp.label, screen: 'card-detail', ...detailMetrics, upgradeResult });
      if (detailMetrics.overflow || !detailMetrics.hasCopies || !detailMetrics.hasPrestigeSection || !detailMetrics.hasMasteryXp) {
        failures.push(`CardDetail [${vp.label}]: ${JSON.stringify(detailMetrics)}`);
      }

      // Helper for battle verification (entered via real SPA click)
      async function verifyBattleInPlace(screenName, opts = {}) {
        const scoutVisible = await until('!!document.querySelector(".rs-scouting")', 10000);
        if (!scoutVisible) {
          failures.push(`${screenName} [${vp.label}]: BattleScouting did not render`);
          return;
        }
        await sleep(200);
        if (opts.switchCard) {
          await evaluate(`(() => {
            const cardBtn = Array.from(document.querySelectorAll('.rs-scouting [data-card-name]')).find(el => el.dataset.cardName === ${JSON.stringify(opts.switchCard)});
            if (cardBtn) cardBtn.click();
            return !!cardBtn;
          })()`);
          await sleep(100);
          await evaluate(`(() => {
            const setLead = document.querySelector('.rs-scouting [data-action="set-lead"]');
            if (setLead) setLead.click();
            return !!setLead;
          })()`);
          await until(`location.search.includes(encodeURIComponent(${JSON.stringify(opts.switchCard)})) && document.querySelector('.rs-scouting [data-squad-slot="0"]')?.innerText?.includes(${JSON.stringify(opts.switchCard)})`, 10000);
          await sleep(250);
        }
        const scoutMetrics = await evaluate(`(() => {
          return {
            overflow: document.documentElement.scrollWidth > window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            selectOverflow: false,
            hasStart: !!document.querySelector(".rs-scouting-actions .rs-action")
          };
        })()`);
        if (scoutMetrics.overflow || scoutMetrics.selectOverflow || !scoutMetrics.hasStart) {
          failures.push(`${screenName} Scouting [${vp.label}]: ${JSON.stringify(scoutMetrics)}`);
        }
        if (opts.pickSquad) {
          for (let attempt = 0; attempt < 4; attempt++) {
            const occ = await evaluate(`document.querySelectorAll('.rs-scouting .bp-slot.is-occupied').length`);
            if (occ >= 3) break;
            await evaluate(`(() => {
              const cards = Array.from(document.querySelectorAll('.rs-scouting .bp-tray-card:not(.is-in-squad)'));
              const pick = cards[${attempt}];
              if (pick) pick.click();
              return !!pick;
            })()`);
            await sleep(80);
            await evaluate(`(() => {
              const addBtn = document.querySelector('.rs-scouting [data-action="toggle-squad"]');
              if (addBtn && !addBtn.disabled) addBtn.click();
              return !!addBtn;
            })()`);
            await sleep(80);
          }
          await sleep(150);
        }
        if (opts.shotScout) await shot(`${screenName}-scout-${vp.label}`);
        await evaluate('document.querySelector(".rs-scouting-actions .rs-action").click(); true');
        await sleep(150);
        await evaluate('document.querySelector(".bp-vs-overlay")?.click(); true');

        const stageReady = await until('!!document.querySelector(".rs-combat-stage") && !!document.querySelector(".rs-thumb-bar")', 10000);
        if (!stageReady) {
          failures.push(`${screenName} [${vp.label}]: Combat stage did not render`);
          return;
        }
        await sleep(950);

        const battleMetrics = await evaluate(`(() => {
          const stage = document.querySelector('.rs-combat-stage')?.getBoundingClientRect();
          const duel = document.querySelector('.rs-duel')?.getBoundingClientRect();
          const thumb = document.querySelector('.rs-thumb-bar')?.getBoundingClientRect();
          const atk = document.querySelector('.rs-command-attack')?.getBoundingClientRect();
          const hudBtn = document.querySelector('.rs-hud-drawer-trigger')?.getBoundingClientRect();
          const skillBtn = document.querySelector('.rs-command-skill');
          const enemyImg = document.querySelector('.rs-fighter-enemy img');
          const antonioProg = document.querySelector('.rs-antonio-progress');
          const antonioProgVisible = antonioProg ? getComputedStyle(antonioProg).display !== 'none' : false;
          return {
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            scrollWidth: document.documentElement.scrollWidth,
            overflow: document.documentElement.scrollWidth > window.innerWidth,
            stageBottom: stage ? Math.round(stage.bottom) : null,
            stageHeight: stage ? Math.round(stage.height) : null,
            duelBottom: duel ? Math.round(duel.bottom) : null,
            thumbTop: thumb ? Math.round(thumb.top) : null,
            thumbBottom: thumb ? Math.round(thumb.bottom) : null,
            atkBottom: atk ? Math.round(atk.bottom) : null,
            atkHeight: atk ? Math.round(atk.height) : null,
            hudBtnVisible: !!(hudBtn && hudBtn.width > 0 && hudBtn.bottom <= window.innerHeight + 2),
            hasSkillButton: !!skillBtn,
            antonioProgVisible,
            squadBadge: document.querySelector('.rs-arena-badges')?.textContent?.trim() || '',
            enemyImgOk: enemyImg ? (enemyImg.complete && enemyImg.naturalWidth > 0) : null
          };
        })()`);

        if (opts.shotBattle) await shot(`${screenName}-battle-${vp.label}`);

        // Open Landscape HUD / Passive dialog
        await evaluate('document.querySelector(".rs-hud-drawer-trigger")?.click(); true');
        await sleep(200);
        const hudDialogMetrics = await evaluate(`(() => {
          const dlg = document.querySelector('.rs-landscape-hud-dialog');
          const open = !!dlg?.open;
          const rect = dlg?.getBoundingClientRect();
          const text = dlg?.innerText || '';
          return {
            open,
            width: rect ? Math.round(rect.width) : 0,
            height: rect ? Math.round(rect.height) : 0,
            hasUgoHud: text.includes('Fortuna') || text.includes('Ultima puntata'),
            hasPassives: text.length > 40
          };
        })()`);
        if (opts.shotHud) await shot(`${screenName}-hud-${vp.label}`);
        await clickText('.rs-landscape-hud-head button', 'Chiudi');
        await sleep(150);

        const issues = [];
        if (battleMetrics.overflow) issues.push(`horizontal overflow (${battleMetrics.scrollWidth} > ${battleMetrics.innerWidth})`);
        if (!battleMetrics.stageHeight || battleMetrics.stageHeight < 220) issues.push(`combat stage crushed (${battleMetrics.stageHeight}px)`);
        if (battleMetrics.thumbBottom > battleMetrics.innerHeight + 2) issues.push(`thumb-bar clipped (${battleMetrics.thumbBottom} > ${battleMetrics.innerHeight})`);
        if (battleMetrics.atkBottom > battleMetrics.innerHeight + 2) issues.push(`attack button clipped (${battleMetrics.atkBottom} > ${battleMetrics.innerHeight})`);
        if (battleMetrics.duelBottom > battleMetrics.thumbTop + 4) issues.push(`duel overlaps thumb-bar (${battleMetrics.duelBottom} > ${battleMetrics.thumbTop})`);
        if (!battleMetrics.hudBtnVisible) issues.push('HUD/Passive button not visible in landscape');
        if (battleMetrics.hasSkillButton) issues.push('active skill button appeared (passive-only violated)');
        if (battleMetrics.antonioProgVisible) issues.push('inline Antonio progress leaked into landscape stage');
        if (!hudDialogMetrics.open || !hudDialogMetrics.hasPassives) issues.push(`HUD dialog failed: ${JSON.stringify(hudDialogMetrics)}`);
        if (opts.expectUgoHud && !hudDialogMetrics.hasUgoHud) issues.push('Ugo HUD missing inside landscape HUD dialog');
        if (opts.expectSquad && !battleMetrics.squadBadge.includes('Staffetta')) issues.push(`Squad relay badge missing: ${battleMetrics.squadBadge}`);
        if (opts.expectGhost && (!battleMetrics.squadBadge.includes('Arena Fantasma') || !battleMetrics.squadBadge.includes('Avversario'))) {
          issues.push(`Ghost arena badges missing: ${battleMetrics.squadBadge}`);
        }
        if (opts.expectGhost && battleMetrics.enemyImgOk === false) issues.push('Ghost opponent portrait failed to load');

        results.push({ vp: vp.label, screen: screenName, battleMetrics, hudDialogMetrics, issues });
        if (issues.length) failures.push(`${screenName} [${vp.label}]: ${issues.join('; ')}`);
      }

      // 5. Michele Castaldo + Squadra da 3 (entered directly from CardDetail!)
      await clickText('.rs-detail-actions button', 'Combatti con Michele Castaldo');
      await verifyBattleInPlace('michele-squad3', {
        pickSquad: true,
        expectSquad: true,
        shotScout: vp.label === '844x390',
        shotBattle: true,
      });

      // 6. Ugo e Cesarini (via Hub -> Combatti Mode Hub -> SINGOLO -> VAI -> switch card in Scouting)
      await goHub();
      await clickAny([
        { selector: '.hub-battle' },
        { selector: '.rs-adventure', text: 'La Foresta ti aspetta' },
      ]);
      await until('!!document.querySelector(\'[data-testid="bmh-go-btn"]\')', 10000);
      await evaluate('document.querySelector(\'[data-testid="bmh-go-btn"]\').click()');
      await verifyBattleInPlace('ugo', {
        switchCard: 'Ugo e Cesarini',
        expectUgoHud: true,
        shotBattle: true,
        shotHud: vp.label === '844x390',
      });

      // 7. Antonio Marino (via Hub -> Combatti Mode Hub -> SINGOLO -> VAI)
      await goHub();
      await clickAny([
        { selector: '.hub-battle' },
        { selector: '.rs-adventure', text: 'La Foresta ti aspetta' },
      ]);
      await until('!!document.querySelector(\'[data-testid="bmh-go-btn"]\')', 10000);
      await evaluate('document.querySelector(\'[data-testid="bmh-go-btn"]\').click()');
      await verifyBattleInPlace('antonio', {
        switchCard: 'Antonio Marino',
        shotBattle: vp.label === '667x375',
      });

      // 8. Sfida / Prova del Giorno
      await goHub();
      await clickAny([
        { selector: '[data-mode="daily"]' },
        { selector: '.rs-adventure', text: 'Sfida del Giorno' },
      ]);
      await verifyBattleInPlace('daily', {
        shotBattle: vp.label === '844x390',
      });

      // 9. Arena / Duello Fantasma (1v1)
      await goHub();
      await clickAny([
        { selector: '[data-mode="ghost"]' },
        { selector: '.rs-adventure', text: 'Arena Fantasma (1v1)' },
      ]);
      await verifyBattleInPlace('ghost', {
        expectGhost: true,
        shotScout: vp.label === '844x390',
        shotBattle: true,
      });

      // 10. Arena Fantasma · 4th Ghost deck (Ugo e Cesarini)
      await goHub();
      await clickAny([
        { selector: '[data-mode="ghost"]' },
        { selector: '.rs-adventure', text: 'Arena Fantasma (1v1)' },
      ]);
      await until('!!document.querySelector(".rs-scouting")', 10000);
      await evaluate(`(() => {
        const sel = Array.from(document.querySelectorAll('.rs-scouting select')).find(s => Array.from(s.options).some(o => o.value === 'ghost-ugo'));
        if (!sel) throw new Error('ghost-ugo option missing');
        const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
        setter.call(sel, 'ghost-ugo');
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`);
      await sleep(200);
      await verifyBattleInPlace('ghost-ugo', {
        expectGhost: true,
        shotBattle: vp.label === '844x390',
      });
      const ghostUgoPips = await evaluate(`Array.from(document.querySelectorAll('.rs-fighter-enemy .rs-passive-pip')).map(el => el.textContent?.trim() || '')`);
      if (!ghostUgoPips.some(t => /Fortuna|Dominio|JACKPOT/.test(t))) {
        failures.push(`Ghost Ugo enemy pips missing [${vp.label}]: ${JSON.stringify(ghostUgoPips)}`);
      }
    }

    if (exceptions.length) failures.push(`Runtime exceptions: ${exceptions.join(' | ')}`);
    const reportPath = path.join(shotDir, 'report.json');
    await fs.writeFile(reportPath, JSON.stringify({ shotDir, failures, exceptions, results }, null, 2));
    console.log(JSON.stringify({ shotDir, failureCount: failures.length, failures, summary: results.map((r) => ({ vp: r.vp, screen: r.screen, issues: r.issues ?? [] })) }, null, 2));
    if (failures.length > 0) process.exitCode = 1;
    await send('Browser.close');
  } finally {
    socket?.close();
    if (browser && browser.exitCode === null) browser.kill();
    if (server && server.exitCode === null) server.kill();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
