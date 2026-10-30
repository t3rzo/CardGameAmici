'use client';

import React, { useEffect, useRef } from 'react';
import { ugoBanknotePose, ugoGlobalJackpot, ugoMoneyBudget } from '../lib/ugo-fx';

type Phase = 'normal' | 'domain' | 'jackpot' | 'rest';
const TAU = Math.PI * 2;

/** Both effects use the encounter clock, pause when hidden and stop completely when static. */
function cosmeticCanvas(canvas: HTMLCanvasElement, getTime: () => number, paint: (ctx: CanvasRenderingContext2D, w: number, h: number, time: number, reduced: boolean) => void, onRunning?: (running: boolean) => void, asset?: EventTarget) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return () => undefined;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, last = -Infinity, visible = true, disposed = false, width = 1, height = 1;
  function stop() { cancelAnimationFrame(frame); frame = 0; }
  function draw() {
    ctx!.clearRect(0, 0, width, height);
    paint(ctx!, width, height, media.matches ? 0 : getTime(), media.matches);
  }
  function tick(now: number) {
    frame = 0;
    if (disposed || document.hidden || !visible || media.matches) return;
    if (now - last >= 1000 / 30) { draw(); last = now; }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    stop();
    const running = visible && !document.hidden && !media.matches;
    canvas.dataset.motion = document.hidden || !visible ? 'paused' : media.matches ? 'reduced' : 'running';
    onRunning?.(running);
    if (visible && !document.hidden) draw();
    if (running) frame = requestAnimationFrame(tick);
  }
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.25);
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0); sync();
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas);
  const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }); io.observe(canvas);
  document.addEventListener('visibilitychange', sync); media.addEventListener('change', sync); asset?.addEventListener('load', sync);
  resize();
  return () => { disposed = true; stop(); onRunning?.(false); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', sync); media.removeEventListener('change', sync); asset?.removeEventListener('load', sync); };
}

function drawAura(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, jackpot: boolean) {
  const t = time / 1000, cx = w * .5, cy = h * .55, rx = w * .34, ry = h * .37;
  const glow = ctx.createRadialGradient(cx, cy, rx * .3, cx, cy, h * .55);
  glow.addColorStop(0, jackpot ? '#bdff8b66' : '#62ff9d45'); glow.addColorStop(.45, '#12e87538'); glow.addColorStop(1, '#02ae5500');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  // Rising plasma ribbons: broad emerald body, thin hot cores and independently curling tips.
  for (const side of [-1, 1]) for (let n = 0; n < 13; n++) {
    const drift = Math.sin(t * 1.4 + n * 2.7), bend = Math.sin(t * 2.3 + n * 1.8);
    const x = cx + side * rx * (.7 + n % 5 * .085), bottom = cy + ry * (.82 - n % 3 * .09);
    const tip = cy - ry * (.65 + (Math.sin(t * .8 + n * 3.1) + 1) * .26);
    const flare = side * (18 + n % 4 * 9 + drift * 12);
    const energy = ctx.createLinearGradient(0, bottom, 0, tip);
    energy.addColorStop(0, '#08a64c00'); energy.addColorStop(.3, '#11d97645'); energy.addColorStop(.68, n % 3 ? '#5effa36e' : '#c0ff9eaa'); energy.addColorStop(1, '#b7ffa600');
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath(); ctx.moveTo(x, bottom);
      ctx.bezierCurveTo(x + flare * .4, bottom - ry * .35, x - flare * .55, cy + bend * 14, x + flare, cy - ry * .22);
      ctx.bezierCurveTo(x + flare * 1.35, cy - ry * .6, x + flare * .35 + bend * 12, tip + 23, x + flare * .7, tip);
      ctx.strokeStyle = layer === 2 ? '#caffc03b' : energy;
      ctx.lineWidth = layer === 0 ? 13 + n % 4 * 2 : layer === 1 ? 4 : .8;
      ctx.stroke();
    }
  }
  for (let n = 0; n < 32; n++) {
    const p = (n / 32 + t * (.11 + n % 3 * .018)) % 1;
    const x = cx + Math.sin(n * 17.13 + p * 2) * rx * (1.04 + n % 3 * .1);
    const y = cy + ry - p * ry * 2.4;
    ctx.globalAlpha = Math.sin(p * Math.PI) * .8;
    ctx.strokeStyle = n % 4 === 0 ? '#e4ffb5' : '#51ff95'; ctx.lineWidth = n % 4 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 9, y - 12, x + 12, y - 22, x + Math.sin(t + n) * 8, y - 40); ctx.stroke();
    ctx.fillStyle = '#d4ffbd'; ctx.fillRect(x - 1, y - 4, 2, n % 3 + 2);
  }
  ctx.restore();
}

export function UgoHakariAura({ phase, over, getTime }: { phase: Phase; over: boolean; getTime: () => number }) {
  const canvas = useRef<HTMLCanvasElement>(null), video = useRef<HTMLVideoElement>(null);
  const live = useRef({ phase, getTime }); live.current = { phase, getTime };
  const active = !over && (phase === 'domain' || phase === 'jackpot');
  useEffect(() => {
    if (!active || !canvas.current) return;
    const clip = video.current;
    let disposed = false;
    const dispose = cosmeticCanvas(canvas.current, () => live.current.getTime(), (ctx, w, h, time) => drawAura(ctx, w, h, time, live.current.phase === 'jackpot'), moving => {
      if (!clip) return;
      if (moving) void clip.play().then(() => { if (disposed || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) clip.pause(); }).catch(() => undefined); else clip.pause();
    });
    return () => { disposed = true; dispose(); clip?.pause(); };
  }, [active]);
  if (!active) return null;
  return <div className="rs-hakari-aura" data-phase={phase} aria-hidden="true">
    <div className="rs-hakari-reference"><video ref={video} muted playsInline loop preload="auto" poster="/images/ugo-hakari-reference.png" src="/video/ugo-hakari-reference.mp4" /></div>
    <canvas ref={canvas} className="rs-hakari-plasma" />
  </div>;
}

export function UgoJackpotAtmosphere({ phase, over, getTime }: { phase: Phase; over: boolean; getTime: () => number }) {
  const live = useRef(getTime); live.current = getTime;
  const active = ugoGlobalJackpot(phase, over);
  useEffect(() => {
    if (!active) return;
    const root = document.documentElement, previous = root.getAttribute('data-ugo-jackpot');
    root.setAttribute('data-ugo-jackpot', 'active');
    const canvas = document.createElement('canvas'); canvas.className = 'rs-ugo-money-canvas'; canvas.setAttribute('aria-hidden', 'true'); document.body.appendChild(canvas);
    const bill = new Image(); bill.src = '/images/ugo-jackpot-banknote.svg';
    let safe: DOMRect[] = [];
    const measure = () => { safe = Array.from(document.querySelectorAll('.rs-fighter-card,.rs-command-deck,.rs-ugo-hud,.rs-ugo-jackpot-banner,.rs-combat-intro>div,.rs-encounter-guide,.rs-top-nav,.rs-wallet')).map(el => el.getBoundingClientRect()); };
    measure(); window.addEventListener('scroll', measure, { passive: true }); window.addEventListener('resize', measure);
    const dispose = cosmeticCanvas(canvas, () => live.current(), (ctx, w, h, time, reduced) => {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h);
      for (const r of safe) ctx.rect(r.left - 4, r.top - 4, r.width + 8, r.height + 8);
      ctx.clip('evenodd');
      const count = reduced ? 16 : ugoMoneyBudget(w, false);
      for (let n = 0; n < count; n++) {
        const p = ugoBanknotePose(n, time, w, h);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation); ctx.scale(1, reduced ? 1 : p.squash); ctx.globalAlpha = p.opacity;
        if (bill.complete && bill.naturalWidth) ctx.drawImage(bill, -p.width / 2, -p.width * .227, p.width, p.width * .455);
        ctx.restore();
      }
      // Occasional bright coins give the rain a different scale and fall rate.
      for (let n = 0; n < (reduced ? 8 : 26); n++) {
        const p = ugoBanknotePose(n + 130, time * 1.3, w, h);
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(p.squash, 1); ctx.globalAlpha = .62;
        ctx.fillStyle = '#dcff91'; ctx.strokeStyle = '#34bb62'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 4 + n % 4, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.restore();
    }, undefined, bill);
    return () => {
      dispose(); canvas.remove(); window.removeEventListener('scroll', measure); window.removeEventListener('resize', measure);
      if (previous === null) root.removeAttribute('data-ugo-jackpot'); else root.setAttribute('data-ugo-jackpot', previous);
    };
  }, [active]);
  return null;
}

export function UgoJackpotBanner({ turns }: { turns: number }) {
  return <div className="rs-ugo-jackpot-banner" role="status"><strong>JACKPOT!</strong><span>FEBBRE VINCENTE<small>{turns} {turns === 1 ? 'turno' : 'turni'} · REGEN ATTIVA</small></span><span className="rs-ugo-jackpot-seal" aria-hidden="true">$</span></div>;
}
