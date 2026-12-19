#!/usr/bin/env python3
"""Reusable interactive Sprite QA & Live Sequence Preview builder for CardGameAmici.

Reads versions.json + qa-report.json inside --qa-dir and writes a self-contained
pure-CSS background-position HTML dashboard (zero canvas CORS reads).

Usage:
  python tools/build_qa_dashboard.py --qa-dir "C:\\Users\\Admin\\Desktop\\sprite-pipeline\\_qa\\dummy"
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

HTML_TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>__TITLE__</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23171b23'/%3E%3Ccircle cx='16' cy='16' r='10' fill='none' stroke='%23f5b942' stroke-width='3'/%3E%3Ccircle cx='16' cy='16' r='4' fill='%23ef4444'/%3E%3C/svg%3E" />
  <style>
    :root {
      --bg: #0f1116;
      --panel: #171b23;
      --panel-2: #1f2430;
      --border: #2c3342;
      --text: #eef1f6;
      --muted: #98a2b3;
      --accent: #f5b942;
      --pass: #22c55e;
      --warn: #f59e0b;
      --fail: #ef4444;
      --info: #38bdf8;
      --checker-a: #222630;
      --checker-b: #2d3340;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      line-height: 1.45;
      padding: 20px;
    }
    .container { max-width: 1440px; margin: 0 auto; }
    header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 20px;
    }
    h1 { margin: 0; font-size: 1.48rem; letter-spacing: -0.02em; }
    .subtitle { color: var(--muted); font-size: 0.88rem; margin-top: 4px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 9px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .badge-PASS { background: rgba(34,197,94,.16); color: #4ade80; border: 1px solid rgba(34,197,94,.4); }
    .badge-WARN { background: rgba(245,158,11,.16); color: #fbbf24; border: 1px solid rgba(245,158,11,.4); }
    .badge-FAIL { background: rgba(239,68,68,.16); color: #f87171; border: 1px solid rgba(239,68,68,.4); }
    .badge-INFO { background: rgba(56,189,248,.14); color: #7dd3fc; border: 1px solid rgba(56,189,248,.35); }

    .surface-checker {
      background-image:
        linear-gradient(45deg, var(--checker-a) 25%, transparent 25%),
        linear-gradient(-45deg, var(--checker-a) 25%, transparent 25%),
        linear-gradient(45deg, transparent 75%, var(--checker-a) 75%),
        linear-gradient(-45deg, transparent 75%, var(--checker-a) 75%);
      background-size: 20px 20px;
      background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
      background-color: var(--checker-b);
    }
    .surface-dark {
      background: radial-gradient(ellipse at 50% 85%, #2b3142 0%, #141821 70%, #0d1017 100%);
    }
    .surface-green { background: #00ff00; }

    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 18px;
    }
    .bar-group { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .bar-label { font-size: 0.74rem; color: var(--muted); font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
    button, select {
      background: var(--panel-2);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 5px 10px;
      font-size: 0.81rem;
      cursor: pointer;
    }
    button:hover, select:hover { border-color: #556178; }
    button.active { background: var(--accent); color: #111; border-color: var(--accent); font-weight: 700; }
    button.green-btn.active { background: #00ff00; color: #052e16; border-color: #00ff00; }
    button.demo-btn { background: #2563eb; border-color: #3b82f6; color: #fff; font-weight: 700; }
    button.demo-btn.active { background: #1d4ed8; border-color: #93c5fd; color: #fff; }
    button.danger-btn { background: rgba(239,68,68,.16); border-color: rgba(239,68,68,.45); color: #fca5a5; }
    button.sleep-btn.active { background: #6366f1; border-color: #a5b4fc; color: #fff; }
    .spacer { flex: 1; }

    /* Hero Simulator */
    .hero-panel {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 20px;
    }
    .hero {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 20px;
      align-items: center;
    }
    @media (max-width: 880px) {
      .hero { grid-template-columns: 1fr; justify-items: center; }
    }
    .stage-wrap {
      position: relative;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--border);
    }
    .sprite-box {
      width: 320px;
      height: 320px;
      background-repeat: no-repeat;
      background-size: 600% 400%;
      image-rendering: auto;
      position: relative;
      transform-origin: 50% 90%;
    }
    body.scale-game .sprite-box { width: 192px; height: 192px; }
    .ground-shadow {
      position: absolute;
      left: 50%;
      bottom: 14px;
      width: 44%;
      height: 14px;
      transform: translateX(-50%);
      border-radius: 50%;
      background: rgba(5, 6, 8, 0.38);
      pointer-events: none;
    }
    /* Simulated procedural Godot FX */
    .fx-muzzle {
      position: absolute;
      left: 19%;
      top: 21%;
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: radial-gradient(circle, #fff 0%, #fde047 38%, rgba(249,115,22,0) 72%);
      opacity: 0;
      pointer-events: none;
      transform: scale(0.4);
      transition: opacity 0.05s;
    }
    .fx-muzzle.show { opacity: 1; transform: scale(1.25); }
    .fx-glint {
      position: absolute;
      left: 44%;
      top: 52%;
      font-size: 26px;
      color: #fff;
      text-shadow: 0 0 8px #fde047, 0 0 2px #000;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.05s;
    }
    .fx-glint.show { opacity: 1; }
    .fx-zzz {
      position: absolute;
      right: 26%;
      top: 10%;
      pointer-events: none;
      display: none;
      font-weight: 900;
      color: #f8fafc;
      -webkit-text-stroke: 2px #0f172a;
      paint-order: stroke fill;
    }
    .fx-zzz.show { display: block; }
    .fx-zzz span {
      position: absolute;
      animation: zzzFloat 2.1s infinite ease-in-out;
      font-size: 22px;
    }
    .fx-zzz span:nth-child(2) { left: 16px; top: -14px; font-size: 18px; animation-delay: 0.7s; }
    .fx-zzz span:nth-child(3) { left: 28px; top: -26px; font-size: 14px; animation-delay: 1.4s; }
    @keyframes zzzFloat {
      0% { opacity: 0; transform: translate(0, 12px) scale(0.8); }
      30% { opacity: 1; }
      100% { opacity: 0; transform: translate(12px, -24px) scale(1.1); }
    }

    .hero-info h2 { margin: 0 0 6px; font-size: 1.15rem; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .hero-info p { margin: 0 0 10px; color: var(--muted); font-size: 0.85rem; }
    .state-pill {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 6px;
      font-weight: 700;
      font-size: 0.76rem;
      background: rgba(245,185,66,.16);
      color: var(--accent);
      border: 1px solid rgba(245,185,66,.4);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .state-pill.is-fidget { background: rgba(56,189,248,.2); color: #7dd3fc; border-color: rgba(56,189,248,.5); }
    .state-pill.is-combat { background: rgba(239,68,68,.2); color: #fca5a5; border-color: rgba(239,68,68,.5); }
    .state-pill.is-sleep { background: rgba(99,102,241,.22); color: #c7d2fe; border-color: rgba(99,102,241,.5); }
    .ctrl-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 0.8rem; margin-bottom: 8px; }
    .ctrl-row input[type="range"] { flex: 1; min-width: 90px; accent-color: var(--accent); }

    /* Transition Matrix */
    .matrix-wrap {
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--border);
      overflow-x: auto;
    }
    .matrix-wrap h3 { margin: 0 0 8px; font-size: 0.92rem; letter-spacing: 0.01em; color: var(--text); }
    table.matrix {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.79rem;
    }
    table.matrix th, table.matrix td {
      padding: 6px 8px;
      border-bottom: 1px solid var(--border);
      text-align: left;
      vertical-align: middle;
    }
    table.matrix th {
      color: var(--muted);
      font-size: 0.71rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    /* Animation Cards */
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(390px, 1fr));
      gap: 16px;
    }
    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .card-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .card-title { font-size: 1.02rem; font-weight: 700; margin: 0; }
    .card-note { color: var(--muted); font-size: 0.79rem; margin: 0; }
    .preview-row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
    .preview-slot { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .slot-label { font-size: 0.7rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
    .metrics {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
      background: var(--panel-2);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px;
      font-size: 0.74rem;
    }
    .metric-k { color: var(--muted); display: block; font-size: 0.66rem; text-transform: uppercase; }
    .metric-v { font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .issues {
      font-size: 0.74rem;
      color: #fde68a;
      background: rgba(245,158,11,.08);
      border: 1px solid rgba(245,158,11,.25);
      border-radius: 8px;
      padding: 7px 10px;
      margin: 0;
      list-style: none;
    }
    .issues.has-fail { color: #fca5a5; background: rgba(239,68,68,.08); border-color: rgba(239,68,68,.25); }
    .issues li + li { margin-top: 3px; }
    details summary {
      cursor: pointer;
      font-size: 0.8rem;
      color: var(--accent);
      font-weight: 600;
      user-select: none;
    }
    .contact-sheet {
      margin-top: 8px;
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 2px;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid var(--border);
      padding: 2px;
    }
    .cell-thumb {
      aspect-ratio: 1 / 1;
      width: 100%;
      background-repeat: no-repeat;
      background-size: 600% 400%;
      position: relative;
      cursor: pointer;
      border: 1px solid rgba(255,255,255,.08);
    }
    .cell-thumb.is-current { outline: 2px solid var(--accent); outline-offset: -2px; z-index: 2; }
    .cell-thumb.is-clip { outline: 2px solid #ef4444; outline-offset: -2px; }
    .cell-num {
      position: absolute; top: 2px; left: 2px;
      background: rgba(0,0,0,.72); color: #fff;
      font-size: 0.62rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      padding: 0 3px; border-radius: 3px;
    }
    .cell-flag {
      position: absolute; bottom: 2px; right: 2px;
      background: rgba(239,68,68,.85); color: #fff;
      font-size: 0.56rem; padding: 0 3px; border-radius: 3px; font-weight: 700;
    }
    .cell-beat {
      position: absolute; bottom: 2px; left: 2px;
      background: rgba(245,185,66,.92); color: #111;
      font-size: 0.55rem; padding: 0 3px; border-radius: 3px; font-weight: 800;
    }
  </style>
</head>
<body>
<div class="container">
  <header>
    <div>
      <h1>__TITLE__</h1>
      <div class="subtitle">
        Pure CSS <span class="mono">background-position</span> stepping (no canvas CORS reads) · 6×4 (<span class="mono">1920×1280</span>) · Style ref: <span class="mono">mario-idle.png</span>
      </div>
    </div>
    <div class="bar-group" id="headerBadges"></div>
  </header>

  <div class="bar">
    <span class="bar-label">Background</span>
    <div class="bar-group" id="bgButtons">
      <button type="button" data-bg="surface-checker" class="active">Checkerboard</button>
      <button type="button" data-bg="surface-dark">Dark Arena</button>
      <button type="button" data-bg="surface-green" class="green-btn">Bright Green #00FF00</button>
    </div>
    <span class="bar-label" style="margin-left:10px;">Scale</span>
    <div class="bar-group">
      <button type="button" id="scale1x" class="active">1× (320px)</button>
      <button type="button" id="scaleGame">0.6× (~192px game)</button>
    </div>
    <span class="spacer"></span>
    <button type="button" id="playAllBtn">Play All</button>
    <button type="button" id="pauseAllBtn">Pause All</button>
  </div>

  <!-- Hero Full In-Game Sequence & Transition Simulator -->
  <section class="hero-panel">
    <div class="hero">
      <div class="stage-wrap surface-checker" data-surface>
        <div class="sprite-box" id="seqSprite">
          <div class="ground-shadow"></div>
          <div class="fx-muzzle" id="fxMuzzle"></div>
          <div class="fx-glint" id="fxGlint">✦</div>
          <div class="fx-zzz" id="fxZzz"><span>Z</span><span>z</span><span>z</span></div>
        </div>
      </div>
      <div class="hero-info">
        <h2>
          Full In-Game Sequence Simulator
          <span class="state-pill" id="seqState">IDLE · Cycle 1/2</span>
        </h2>
        <p>
          Simulates Godot's exact <span class="mono">fighter.gd</span> + <span class="mono">main.gd</span> rules: loops <span class="mono">idle</span>, triggers <span class="mono">idle-alt</span> strictly on Frame 0 wrap, lets combat/sleep/KO interrupt instantly, returns to <span class="mono">_rest_action</span> (<span class="mono">idle</span> or <span class="mono">sleep</span>) after <span class="mono">hit</span>, applies <span class="mono">crop_meta</span> alignment on <span class="mono">defeat</span>, and freezes permanently on <span class="mono">f23</span>.
        </p>
        <div class="ctrl-row" id="seqActionBtns">
          <button type="button" id="seqPlayBtn" class="active">Pause</button>
          <button type="button" id="seqTriggerBtn">Queue Fidget @ f0</button>
          <button type="button" id="seqAttackBtn">Attack (⚡ f9)</button>
          <button type="button" id="seqHitBtn">Take Hit</button>
          <button type="button" id="seqSleepBtn" class="sleep-btn">Dormant Sleep (Zzz)</button>
          <button type="button" id="seqDefeatBtn" class="danger-btn">KO Defeat (Freeze f23)</button>
          <button type="button" id="seqReviveBtn" style="display:none;">Revive → Idle</button>
          <button type="button" id="seqDemoBtn" class="demo-btn">Run Full Battle Demo</button>
        </div>
        <div class="ctrl-row">
          <span class="mono" id="seqFrameLabel">Frame 0 / 23</span>
          <span class="spacer"></span>
          <span class="mono" style="color:var(--muted);" id="seqRestLabel">rest: idle</span>
        </div>
        <div class="ctrl-row" id="seqIdleVerRow">
          <span class="bar-label">Idle Version</span>
          <select id="seqIdleVersion"></select>
          <span class="bar-label" style="margin-left:8px;">Idle FPS</span>
          <div class="bar-group" id="seqIdleFpsBtns"></div>
        </div>
        <div class="ctrl-row" id="seqAltVerRow">
          <span class="bar-label">Fidget Version</span>
          <select id="seqAltVersion"></select>
          <span class="bar-label" style="margin-left:8px;">Fidget FPS</span>
          <div class="bar-group" id="seqAltFpsBtns"></div>
        </div>
      </div>
    </div>

    <div class="matrix-wrap" id="transitionMatrixWrap">
      <h3>Automated Game-Sequence Transition Matrix (<span class="mono">sprite_qa.py</span>)</h3>
      <table class="matrix">
        <thead>
          <tr>
            <th>Transition</th>
            <th>Label</th>
            <th>Status</th>
            <th>Raw Δ</th>
            <th>Aligned Δ</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody id="transitionMatrixBody"></tbody>
      </table>
    </div>
  </section>

  <!-- Animation Cards -->
  <main class="cards" id="cardsGrid"></main>
</div>

<script>
const QA_DATA = __QA_DATA_JSON__;
const VERSIONS = QA_DATA.versions.animations;
const CELLS = QA_DATA.cells;
const TRANSITIONS = QA_DATA.transitions || [];
const SPECIAL_BEATS = QA_DATA.versions.special_beats || {};

const PREFERRED_ORDER = ["idle", "idle-alt", "sleep", "advance", "attack", "hit", "defeat"];
const ANIM_ORDER = [
  ...PREFERRED_ORDER.filter(a => a in VERSIONS),
  ...Object.keys(VERSIONS).filter(a => !PREFERRED_ORDER.includes(a)),
];

function frameBgPos(idx) {
  const col = idx % 6;
  const row = Math.floor(idx / 6);
  return `${col * 20}% ${row * (100 / 3)}%`;
}

function getActiveVer(anim) {
  const cfg = VERSIONS[anim];
  if (!cfg) return null;
  if (cfg.active_version && cfg.versions[cfg.active_version]) return cfg.active_version;
  return Object.keys(cfg.versions)[0];
}

// Background & scale
document.querySelectorAll("#bgButtons button").forEach(b => {
  b.addEventListener("click", () => {
    const cls = b.dataset.bg;
    document.querySelectorAll("[data-surface]").forEach(el => {
      el.classList.remove("surface-checker", "surface-dark", "surface-green");
      el.classList.add(cls);
    });
    document.querySelectorAll("#bgButtons button").forEach(x => x.classList.toggle("active", x === b));
  });
});
document.getElementById("scale1x").addEventListener("click", () => {
  document.body.classList.remove("scale-game");
  document.getElementById("scale1x").classList.add("active");
  document.getElementById("scaleGame").classList.remove("active");
});
document.getElementById("scaleGame").addEventListener("click", () => {
  document.body.classList.add("scale-game");
  document.getElementById("scaleGame").classList.add("active");
  document.getElementById("scale1x").classList.remove("active");
});

// Header summary badges
(function renderHeaderSummary() {
  let pass = 0, warn = 0, fail = 0;
  ANIM_ORDER.forEach(a => {
    const av = getActiveVer(a);
    const qa = VERSIONS[a].versions[av]?.qa;
    if (!qa) return;
    if (qa.status === "PASS") pass++;
    else if (qa.status === "WARN") warn++;
    else fail++;
  });
  let tWarn = 0, tFail = 0;
  TRANSITIONS.forEach(t => { if (t.status === "WARN") tWarn++; if (t.status === "FAIL") tFail++; });
  const badges = [
    `<span class="badge badge-INFO">${ANIM_ORDER.length} Sheets</span>`,
    `<span class="badge badge-PASS">${pass} PASS</span>`,
    `<span class="badge badge-WARN">${warn} WARN</span>`,
    `<span class="badge badge-FAIL">${fail} FAIL</span>`,
  ];
  if (TRANSITIONS.length) {
    badges.push(`<span class="badge ${tFail ? 'badge-FAIL' : (tWarn ? 'badge-WARN' : 'badge-PASS')}">Transitions: ${tFail}F/${tWarn}W</span>`);
  }
  document.getElementById("headerBadges").innerHTML = badges.join("");
})();

// Render Transition Matrix
(function renderMatrix() {
  const wrap = document.getElementById("transitionMatrixWrap");
  const body = document.getElementById("transitionMatrixBody");
  if (!TRANSITIONS.length) { wrap.style.display = "none"; return; }
  body.innerHTML = TRANSITIONS.map(t => {
    const aln = t.aligned_delta !== undefined ? `${t.aligned_delta.toFixed(2)} (${t.scale_ratio}×)` : "—";
    return `<tr>
      <td class="mono">${t.transition}</td>
      <td>${t.label}</td>
      <td><span class="badge badge-${t.status}">${t.status}</span></td>
      <td class="mono">${Number(t.delta).toFixed(2)}</td>
      <td class="mono">${aln}</td>
      <td style="color:var(--muted);">${t.note || ""}</td>
    </tr>`;
  }).join("");
})();

// Hero Sequence Simulator
const seqSprite = document.getElementById("seqSprite");
const seqPill = document.getElementById("seqState");
const seqFrameLabel = document.getElementById("seqFrameLabel");
const seqRestLabel = document.getElementById("seqRestLabel");
const seqPlayBtn = document.getElementById("seqPlayBtn");
const fxMuzzle = document.getElementById("fxMuzzle");
const fxGlint = document.getElementById("fxGlint");
const fxZzz = document.getElementById("fxZzz");
const seqDefeatBtn = document.getElementById("seqDefeatBtn");
const seqReviveBtn = document.getElementById("seqReviveBtn");
const seqSleepBtn = document.getElementById("seqSleepBtn");
const seqDemoBtn = document.getElementById("seqDemoBtn");

const seqState = {
  playing: true,
  mode: "idle",
  restAction: "idle",
  frozen: false,
  cycle: 1,
  targetCycles: 2,
  queuedFidget: false,
  frame: 0,
  idleVer: getActiveVer("idle"),
  idleFps: VERSIONS["idle"] ? (VERSIONS["idle"].versions[getActiveVer("idle")].target_fps || VERSIONS["idle"].default_fps) : 12,
  altVer: getActiveVer("idle-alt"),
  altFps: VERSIONS["idle-alt"] ? (VERSIONS["idle-alt"].versions[getActiveVer("idle-alt")].target_fps || VERSIONS["idle-alt"].default_fps) : 16,
  acc: 0,
  demoQueue: null, // array of { action, loops? }
};

function currentAnimFps(anim) {
  if (anim === "idle") return seqState.idleFps;
  if (anim === "idle-alt") return seqState.altFps;
  const cfg = VERSIONS[anim];
  if (!cfg) return 12;
  const av = getActiveVer(anim);
  return cfg.versions[av]?.target_fps || cfg.default_fps || 12;
}

function currentAnimVer(anim) {
  if (anim === "idle") return seqState.idleVer;
  if (anim === "idle-alt") return seqState.altVer;
  return getActiveVer(anim);
}

function populateFpsButtons(containerId, presets, activeVal, onSelect) {
  const el = document.getElementById(containerId);
  el.innerHTML = "";
  (presets || [10, 12, 16]).forEach(fps => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `${fps} FPS`;
    b.classList.toggle("active", Number(fps) === Number(activeVal));
    b.addEventListener("click", () => {
      el.querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
      onSelect(Number(fps));
    });
    el.appendChild(b);
  });
}

function setupSeqSelectors() {
  const idleSel = document.getElementById("seqIdleVersion");
  if (!VERSIONS["idle"]) {
    document.getElementById("seqIdleVerRow").style.display = "none";
  } else {
    Object.entries(VERSIONS["idle"].versions).forEach(([k, v]) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = `${k} — ${v.label}`;
      opt.selected = k === seqState.idleVer;
      idleSel.appendChild(opt);
    });
    const refreshIdleFps = () => {
      const vObj = VERSIONS["idle"].versions[seqState.idleVer];
      const presets = vObj.fps_presets || VERSIONS["idle"].fps_presets || [8, 10, 12, 16];
      seqState.idleFps = vObj.target_fps || VERSIONS["idle"].default_fps || 12;
      populateFpsButtons("seqIdleFpsBtns", presets, seqState.idleFps, fps => { seqState.idleFps = fps; renderSeq(); });
    };
    refreshIdleFps();
    idleSel.addEventListener("change", () => { seqState.idleVer = idleSel.value; refreshIdleFps(); renderSeq(); });
  }

  const altSel = document.getElementById("seqAltVersion");
  if (!VERSIONS["idle-alt"]) {
    document.getElementById("seqAltVerRow").style.display = "none";
    document.getElementById("seqTriggerBtn").style.display = "none";
  } else {
    Object.entries(VERSIONS["idle-alt"].versions).forEach(([k, v]) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = `${k} — ${v.label}`;
      opt.selected = k === seqState.altVer;
      altSel.appendChild(opt);
    });
    const refreshAltFps = () => {
      const vObj = VERSIONS["idle-alt"].versions[seqState.altVer];
      const presets = vObj.fps_presets || VERSIONS["idle-alt"].fps_presets || [12, 16, 20, 24];
      seqState.altFps = vObj.target_fps || VERSIONS["idle-alt"].default_fps || 16;
      populateFpsButtons("seqAltFpsBtns", presets, seqState.altFps, fps => { seqState.altFps = fps; renderSeq(); });
    };
    refreshAltFps();
    altSel.addEventListener("change", () => { seqState.altVer = altSel.value; refreshAltFps(); renderSeq(); });
  }

  if (!VERSIONS["attack"]) document.getElementById("seqAttackBtn").style.display = "none";
  if (!VERSIONS["hit"]) document.getElementById("seqHitBtn").style.display = "none";
  if (!VERSIONS["sleep"]) document.getElementById("seqSleepBtn").style.display = "none";
  if (!VERSIONS["defeat"]) document.getElementById("seqDefeatBtn").style.display = "none";
}

function enterSeqMode(action, opts = {}) {
  if (!VERSIONS[action]) return;
  seqState.mode = action;
  seqState.frame = 0;
  seqState.acc = 0;
  seqState.frozen = false;
  if (opts.clearDemo) { seqState.demoQueue = null; seqDemoBtn.classList.remove("active"); seqDemoBtn.textContent = "Run Full Battle Demo"; }
  if (action === "idle") {
    seqState.cycle = 1;
    seqState.queuedFidget = false;
  }
  seqReviveBtn.style.display = action === "defeat" ? "" : "none";
  seqDefeatBtn.style.display = action === "defeat" ? "none" : (VERSIONS["defeat"] ? "" : "none");
  seqSleepBtn.classList.toggle("active", seqState.restAction === "sleep" && action !== "defeat");
  renderSeq();
}

function renderSeq() {
  const anim = seqState.mode;
  const ver = currentAnimVer(anim);
  const vObj = VERSIONS[anim].versions[ver];
  seqSprite.style.backgroundImage = `url("${vObj.rel_path}")`;
  seqSprite.style.backgroundPosition = frameBgPos(seqState.frame);

  // Align defeat wide crop automatically using crop_meta
  if (anim === "defeat" && vObj.crop_meta) {
    const s = vObj.crop_meta.recommended_scale_multiplier || 1;
    const dx = vObj.crop_meta.recommended_offset_x_delta || 0;
    const scaleFactor = document.body.classList.contains("scale-game") ? 0.6 : 1;
    seqSprite.style.transform = `translateX(${dx * scaleFactor}px) scale(${s})`;
  } else {
    seqSprite.style.transform = "";
  }

  // Procedural FX simulation
  const isMuzzle = anim === "attack" && seqState.frame === 9;
  fxMuzzle.classList.toggle("show", isMuzzle);
  const catchFrame = vObj.catch_frame !== undefined ? vObj.catch_frame : 12;
  const isGlint = anim === "idle-alt" && (seqState.frame === catchFrame || seqState.frame === catchFrame + 1);
  fxGlint.classList.toggle("show", isGlint);
  fxZzz.classList.toggle("show", anim === "sleep");

  const fps = currentAnimFps(anim);
  seqFrameLabel.textContent = `Frame ${seqState.frame} / 23 (${fps} FPS)${seqState.frozen ? " · FROZEN" : ""}`;
  seqRestLabel.textContent = `rest: ${seqState.restAction}${seqState.demoQueue ? " · DEMO ACTIVE" : ""}`;

  seqPill.classList.remove("is-fidget", "is-combat", "is-sleep");
  if (anim === "idle") {
    seqPill.textContent = seqState.queuedFidget
      ? `IDLE (${ver}) · Fidget Queued @ f0`
      : `IDLE (${ver}) · Cycle ${seqState.cycle}/${seqState.targetCycles}`;
  } else if (anim === "idle-alt") {
    seqPill.classList.add("is-fidget");
    seqPill.textContent = `FIDGET · ${ver} (${fps} FPS)`;
  } else if (anim === "sleep") {
    seqPill.classList.add("is-sleep");
    seqPill.textContent = `SLEEP (Zzz loop)`;
  } else if (anim === "defeat") {
    seqPill.classList.add("is-combat");
    seqPill.textContent = seqState.frozen ? `KO DEFEAT · Frozen f23` : `KO DEFEAT (${ver})`;
  } else {
    seqPill.classList.add("is-combat");
    seqPill.textContent = `${anim.toUpperCase()} (${ver})`;
  }
}

seqPlayBtn.addEventListener("click", () => {
  seqState.playing = !seqState.playing;
  seqPlayBtn.textContent = seqState.playing ? "Pause" : "Play";
  seqPlayBtn.classList.toggle("active", seqState.playing);
});
document.getElementById("seqTriggerBtn").addEventListener("click", () => {
  if (seqState.mode === "idle") { seqState.queuedFidget = true; renderSeq(); }
  else { seqState.restAction = "idle"; enterSeqMode("idle-alt", { clearDemo: true }); }
});
document.getElementById("seqAttackBtn").addEventListener("click", () => {
  seqState.playing = true; seqPlayBtn.textContent = "Pause"; seqPlayBtn.classList.add("active");
  enterSeqMode("attack", { clearDemo: true });
});
document.getElementById("seqHitBtn").addEventListener("click", () => {
  seqState.playing = true; seqPlayBtn.textContent = "Pause"; seqPlayBtn.classList.add("active");
  enterSeqMode("hit", { clearDemo: true });
});
seqSleepBtn.addEventListener("click", () => {
  seqState.playing = true; seqPlayBtn.textContent = "Pause"; seqPlayBtn.classList.add("active");
  if (seqState.restAction === "sleep" && seqState.mode === "sleep") {
    seqState.restAction = "idle";
    enterSeqMode("idle", { clearDemo: true });
  } else {
    seqState.restAction = "sleep";
    enterSeqMode("sleep", { clearDemo: true });
  }
});
seqDefeatBtn.addEventListener("click", () => {
  seqState.playing = true; seqPlayBtn.textContent = "Pause"; seqPlayBtn.classList.add("active");
  enterSeqMode("defeat", { clearDemo: true });
});
seqReviveBtn.addEventListener("click", () => {
  seqState.restAction = "idle";
  enterSeqMode("idle", { clearDemo: true });
});
seqDemoBtn.addEventListener("click", () => {
  if (seqState.demoQueue) {
    seqState.demoQueue = null;
    seqDemoBtn.classList.remove("active");
    seqDemoBtn.textContent = "Run Full Battle Demo";
    renderSeq();
    return;
  }
  seqState.playing = true; seqPlayBtn.textContent = "Pause"; seqPlayBtn.classList.add("active");
  const steps = [];
  if (VERSIONS["idle"]) steps.push({ action: "idle", rest: "idle" });
  if (VERSIONS["idle-alt"]) steps.push({ action: "idle-alt", rest: "idle" });
  if (VERSIONS["idle"]) steps.push({ action: "idle", rest: "idle" });
  if (VERSIONS["attack"]) steps.push({ action: "attack", rest: "idle" });
  if (VERSIONS["hit"]) steps.push({ action: "hit", rest: "idle" });
  if (VERSIONS["sleep"]) {
    steps.push({ action: "sleep", rest: "sleep" });
    if (VERSIONS["hit"]) steps.push({ action: "hit", rest: "sleep" });
    steps.push({ action: "sleep", rest: "sleep" });
  }
  if (VERSIONS["defeat"]) steps.push({ action: "defeat", rest: "idle" });
  if (!steps.length) return;
  const first = steps.shift();
  seqState.demoQueue = steps;
  seqState.restAction = first.rest;
  seqDemoBtn.classList.add("active");
  seqDemoBtn.textContent = "Stop Battle Demo";
  enterSeqMode(first.action);
});

setupSeqSelectors();
renderSeq();

// Animation Cards
const cardControllers = [];
const grid = document.getElementById("cardsGrid");

function fmtMetricsHtml(qa) {
  if (!qa) return `<div class="metrics"><div style="grid-column:1/-1;color:var(--muted);">Legacy procedural PNG (no QA run).</div></div>`;
  const seam = qa.loop_audit
    ? `${qa.loop_audit.delta_23_to_0.toFixed(2)}/${qa.loop_audit.delta_0_to_1.toFixed(2)} (${qa.loop_audit.seam_ratio_vs_0_1.toFixed(2)}×)`
    : "one-shot";
  const cad = qa.cadence ? `${qa.cadence.mean_step.toFixed(2)} / max ${qa.cadence.max_step.toFixed(2)}` : "—";
  const f0d = qa.continuity && qa.continuity.f0_vs_base_f0_diff !== undefined ? qa.continuity.f0_vs_base_f0_diff.toFixed(2) : "—";
  const f23d = qa.continuity && qa.continuity.f23_vs_base_f0_diff !== undefined ? qa.continuity.f23_vs_base_f0_diff.toFixed(2) : "—";
  const red = qa.red_check ? `${qa.red_check.solid} ok / ${qa.red_check.holes} hole` : "—";
  const extra = qa.extra_component_frames ? `${qa.extra_component_frames.length}f` : "0f";
  return `<div class="metrics">
    <div><span class="metric-k">Size</span><span class="metric-v">${Math.round(qa.file_bytes / 1024)} KB</span></div>
    <div><span class="metric-k">Halo (H/S)</span><span class="metric-v">${qa.halo_total} (${qa.halo_hard}/${qa.halo_soft})</span></div>
    <div><span class="metric-k">Clips / Drift</span><span class="metric-v">${qa.clipped_frames.length} / ${qa.baseline_drift_px}px</span></div>
    <div><span class="metric-k">Loop Seam</span><span class="metric-v">${seam}</span></div>
    <div><span class="metric-k">Cadence</span><span class="metric-v">${cad}</span></div>
    <div><span class="metric-k">Extra Islands</span><span class="metric-v">${extra}</span></div>
    <div><span class="metric-k">f0 vs Base</span><span class="metric-v">${f0d}</span></div>
    <div><span class="metric-k">f23 vs Base</span><span class="metric-v">${f23d}</span></div>
    <div><span class="metric-k">Crimson f0</span><span class="metric-v">${red}</span></div>
  </div>`;
}

function createCard(anim) {
  const cfg = VERSIONS[anim];
  const verKeys = Object.keys(cfg.versions);
  const activeVer = getActiveVer(anim);
  const state = {
    anim,
    playing: true,
    frame: 0,
    fps: cfg.versions[activeVer].target_fps || cfg.default_fps || 12,
    ver: activeVer,
    cmpVer: "",
    acc: 0,
  };

  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <div class="card-head">
      <h3 class="card-title mono">${anim}</h3>
      <div class="bar-group">
        <span class="badge badge-INFO">${cfg.loop ? "LOOP" : "ONE-SHOT"}</span>
        <span class="badge" data-status-badge></span>
      </div>
    </div>
    <p class="card-note">${cfg.note || ""}</p>
    <div class="preview-row">
      <div class="preview-slot">
        <div class="stage-wrap surface-checker" data-surface>
          <div class="sprite-box" data-main-sprite><div class="ground-shadow"></div></div>
        </div>
        <span class="slot-label" data-main-label></span>
      </div>
      <div class="preview-slot" data-cmp-slot style="display:none;">
        <div class="stage-wrap surface-checker" data-surface>
          <div class="sprite-box" data-cmp-sprite><div class="ground-shadow"></div></div>
        </div>
        <span class="slot-label" data-cmp-label></span>
      </div>
    </div>
    <div class="ctrl-row">
      <button type="button" data-play class="active">Pause</button>
      <button type="button" data-prev>&lt;</button>
      <span class="mono" data-frame-label style="min-width:60px;text-align:center;">f0 / 23</span>
      <button type="button" data-next>&gt;</button>
      <input type="range" min="4" max="60" value="${state.fps}" data-fps-slider />
      <span class="mono" data-fps-label style="min-width:48px;">${state.fps} FPS</span>
    </div>
    <div class="ctrl-row" data-presets></div>
    <div class="ctrl-row">
      <span class="bar-label">Version</span>
      <select data-ver-sel></select>
      <span class="bar-label" style="margin-left:6px;">Compare</span>
      <select data-cmp-sel><option value="">Off</option></select>
    </div>
    <div data-metrics></div>
    <ul class="issues" data-issues style="display:none;"></ul>
    <details>
      <summary>6×4 Contact Sheet (Frames 0–23)</summary>
      <div class="contact-sheet surface-checker" data-surface data-contact></div>
    </details>
  `;

  const mainSprite = card.querySelector("[data-main-sprite]");
  const mainLabel = card.querySelector("[data-main-label]");
  const cmpSlot = card.querySelector("[data-cmp-slot]");
  const cmpSprite = card.querySelector("[data-cmp-sprite]");
  const cmpLabel = card.querySelector("[data-cmp-label]");
  const statusBadge = card.querySelector("[data-status-badge]");
  const playBtn = card.querySelector("[data-play]");
  const frameLabel = card.querySelector("[data-frame-label]");
  const fpsSlider = card.querySelector("[data-fps-slider]");
  const fpsLabel = card.querySelector("[data-fps-label]");
  const presetsWrap = card.querySelector("[data-presets]");
  const verSel = card.querySelector("[data-ver-sel]");
  const cmpSel = card.querySelector("[data-cmp-sel]");
  const metricsWrap = card.querySelector("[data-metrics]");
  const issuesWrap = card.querySelector("[data-issues]");
  const contactWrap = card.querySelector("[data-contact]");

  verKeys.forEach(vk => {
    const o1 = document.createElement("option");
    o1.value = vk;
    o1.textContent = `${vk} — ${cfg.versions[vk].label}`;
    o1.selected = vk === state.ver;
    verSel.appendChild(o1);

    const o2 = document.createElement("option");
    o2.value = vk;
    o2.textContent = vk;
    cmpSel.appendChild(o2);
  });

  function renderPresets() {
    presetsWrap.innerHTML = "";
    const presets = cfg.versions[state.ver].fps_presets || cfg.fps_presets || [10, 12, 16];
    presets.forEach(p => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = `${p} FPS`;
      b.classList.toggle("active", Number(p) === Number(state.fps));
      b.addEventListener("click", () => {
        state.fps = Number(p);
        fpsSlider.value = String(p);
        fpsLabel.textContent = `${p} FPS`;
        renderPresets();
      });
      presetsWrap.appendChild(b);
    });
  }

  function renderContactSheet() {
    const vObj = cfg.versions[state.ver];
    const qaKey = state.ver === activeVer ? `${anim}::active` : `${anim}::${state.ver}`;
    const cellInfo = CELLS[qaKey] || CELLS[`${anim}::${state.ver}`] || [];
    const beats = SPECIAL_BEATS[anim] || {};
    contactWrap.innerHTML = "";
    for (let i = 0; i < 24; i++) {
      const info = cellInfo[i];
      const div = document.createElement("div");
      div.className = "cell-thumb";
      div.style.backgroundImage = `url("${vObj.rel_path}")`;
      div.style.backgroundPosition = frameBgPos(i);
      if (i === state.frame) div.classList.add("is-current");
      if (info && info.clips && info.clips.length) div.classList.add("is-clip");
      div.innerHTML = `<span class="cell-num">${i}</span>` +
        (beats[String(i)] ? `<span class="cell-beat">${beats[String(i)]}</span>` : "") +
        (info && info.h >= 20 ? `<span class="cell-flag">H:${info.h}</span>` : "");
      div.addEventListener("click", () => {
        state.playing = false;
        playBtn.textContent = "Play";
        playBtn.classList.remove("active");
        state.frame = i;
        renderFrame();
      });
      contactWrap.appendChild(div);
    }
  }

  function renderMeta() {
    const vObj = cfg.versions[state.ver];
    const qa = vObj.qa;
    statusBadge.className = `badge badge-${qa ? qa.status : "INFO"}`;
    statusBadge.textContent = qa ? qa.status : "LEGACY";
    mainLabel.textContent = state.ver;
    mainSprite.style.backgroundImage = `url("${vObj.rel_path}")`;
    if (state.cmpVer && cfg.versions[state.cmpVer]) {
      cmpSlot.style.display = "";
      cmpLabel.textContent = state.cmpVer;
      cmpSprite.style.backgroundImage = `url("${cfg.versions[state.cmpVer].rel_path}")`;
    } else {
      cmpSlot.style.display = "none";
    }
    metricsWrap.innerHTML = fmtMetricsHtml(qa);
    if (qa && qa.issues && qa.issues.length) {
      issuesWrap.style.display = "";
      issuesWrap.classList.toggle("has-fail", qa.status === "FAIL");
      issuesWrap.innerHTML = qa.issues.map(it => `<li>${it}</li>`).join("");
    } else {
      issuesWrap.style.display = "none";
    }
    renderPresets();
    renderContactSheet();
    renderFrame();
  }

  function renderFrame() {
    const pos = frameBgPos(state.frame);
    mainSprite.style.backgroundPosition = pos;
    if (state.cmpVer) cmpSprite.style.backgroundPosition = pos;
    frameLabel.textContent = `f${state.frame} / 23`;
    const thumbs = contactWrap.querySelectorAll(".cell-thumb");
    thumbs.forEach((t, i) => t.classList.toggle("is-current", i === state.frame));
  }

  playBtn.addEventListener("click", () => {
    state.playing = !state.playing;
    playBtn.textContent = state.playing ? "Pause" : "Play";
    playBtn.classList.toggle("active", state.playing);
  });
  card.querySelector("[data-prev]").addEventListener("click", () => {
    state.playing = false; playBtn.textContent = "Play"; playBtn.classList.remove("active");
    state.frame = (state.frame + 23) % 24; renderFrame();
  });
  card.querySelector("[data-next]").addEventListener("click", () => {
    state.playing = false; playBtn.textContent = "Play"; playBtn.classList.remove("active");
    state.frame = (state.frame + 1) % 24; renderFrame();
  });
  fpsSlider.addEventListener("input", () => {
    state.fps = Number(fpsSlider.value);
    fpsLabel.textContent = `${state.fps} FPS`;
    renderPresets();
  });
  verSel.addEventListener("change", () => {
    state.ver = verSel.value;
    const def = cfg.versions[state.ver].target_fps || cfg.default_fps || 12;
    state.fps = def;
    fpsSlider.value = String(def);
    fpsLabel.textContent = `${def} FPS`;
    renderMeta();
  });
  cmpSel.addEventListener("change", () => {
    state.cmpVer = cmpSel.value;
    renderMeta();
  });

  renderMeta();
  grid.appendChild(card);

  return {
    tick(dt) {
      if (!state.playing) return;
      const step = 1 / Math.max(1, state.fps);
      state.acc += dt;
      if (state.acc >= step) {
        const adv = Math.floor(state.acc / step);
        state.acc -= adv * step;
        state.frame = (state.frame + adv) % 24;
        renderFrame();
      }
    },
    setPlaying(p) {
      state.playing = p;
      playBtn.textContent = p ? "Pause" : "Play";
      playBtn.classList.toggle("active", p);
    },
  };
}

ANIM_ORDER.forEach(a => cardControllers.push(createCard(a)));

document.getElementById("playAllBtn").addEventListener("click", () => cardControllers.forEach(c => c.setPlaying(true)));
document.getElementById("pauseAllBtn").addEventListener("click", () => cardControllers.forEach(c => c.setPlaying(false)));

// Main animation loop
let lastTs = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastTs) / 1000);
  lastTs = now;

  // Hero simulator tick
  if (seqState.playing && !seqState.frozen) {
    const fps = currentAnimFps(seqState.mode);
    const step = 1 / Math.max(1, fps);
    seqState.acc += dt;
    while (seqState.acc >= step) {
      seqState.acc -= step;
      if (seqState.frame < 23) {
        seqState.frame += 1;
      } else {
        // End of 24-frame sheet (Frame 23 -> wrap)
        if (seqState.demoQueue && seqState.demoQueue.length) {
          const next = seqState.demoQueue.shift();
          seqState.restAction = next.rest;
          enterSeqMode(next.action);
          break;
        } else if (seqState.demoQueue && seqState.demoQueue.length === 0) {
          seqState.demoQueue = null;
          seqDemoBtn.classList.remove("active");
          seqDemoBtn.textContent = "Run Full Battle Demo";
        }
        if (seqState.mode === "defeat") {
          seqState.frame = 23;
          seqState.frozen = true;
          break;
        } else if (seqState.mode === "idle") {
          if (VERSIONS["idle-alt"] && (seqState.queuedFidget || seqState.cycle >= seqState.targetCycles)) {
            seqState.queuedFidget = false;
            seqState.cycle = 1;
            enterSeqMode("idle-alt");
            break;
          } else {
            seqState.cycle += 1;
            seqState.frame = 0;
          }
        } else if (seqState.mode === "sleep") {
          seqState.frame = 0;
        } else {
          // One-shot finished -> return to _rest_action
          enterSeqMode(seqState.restAction);
          break;
        }
      }
      renderSeq();
    }
    renderSeq();
  }

  // Cards tick
  cardControllers.forEach(c => c.tick(dt));
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Build pure-CSS interactive Sprite QA dashboard.")
    parser.add_argument("--qa-dir", required=True, help="External _qa/<character>/ directory containing versions.json & qa-report.json")
    parser.add_argument("--title", default="", help="Optional HTML title")
    args = parser.parse_args()

    qa_dir = Path(args.qa_dir)
    versions = json.loads((qa_dir / "versions.json").read_text(encoding="utf-8"))
    report = json.loads((qa_dir / "qa-report.json").read_text(encoding="utf-8"))
    title = args.title or f"{versions.get('character', 'Character').title()} — GATE 1 Sprite QA & Live Preview"

    cell_map = {}
    for s in report.get("sheets", []):
        if not s.get("cells"):
            continue
        key = f"{s['anim']}::{s['variant']}"
        cell_map[key] = [
            {
                "f": c["frame"],
                "h": c["halo_total"],
                "clips": c["clips"],
                "blank": c["blank"],
                "comp": c.get("components", 1),
            }
            for c in s["cells"]
        ]

    payload = json.dumps(
        {
            "versions": versions,
            "cells": cell_map,
            "transitions": report.get("transitions", []),
        },
        separators=(",", ":"),
    )
    html = HTML_TEMPLATE.replace("__TITLE__", title).replace("__QA_DATA_JSON__", payload)
    out_path = qa_dir / "index.html"
    out_path.write_text(html, encoding="utf-8")
    print(f"WROTE {out_path} ({out_path.stat().st_size:,} bytes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
