'use client';

import React, { useEffect, useRef } from 'react';
import { ugoBanknotePose, ugoGlobalJackpot, ugoMoneyBudget } from '../lib/ugo-fx';
import {DUO_ART,drawDuoAtlas} from '../lib/duo-art';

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

/** Legacy export name is retained for callers; the art itself is the original duo. */
export function UgoHakariAura({ phase, over, getTime }: { phase: Phase; over: boolean; getTime: () => number }) {
  const canvas=useRef<HTMLCanvasElement>(null),live=useRef({phase,getTime});live.current={phase,getTime};
  const active=!over&&(phase==='domain'||phase==='jackpot');
  useEffect(()=>{
    if(!active||!canvas.current)return;
    const assets=new EventTarget(),images=[new Image(),new Image()];
    images.forEach((image,index)=>{image.onload=()=>assets.dispatchEvent(new Event('load'));image.src=DUO_ART.root+(index?'fx-aura-ice.png':'fx-aura-amber.png');});
    const dispose=cosmeticCanvas(canvas.current,()=>live.current.getTime(),(ctx,w,h,time)=>{
      ctx.save();ctx.globalAlpha=live.current.phase==='jackpot'?.78:.5;
      images.forEach((image,index)=>drawDuoAtlas(ctx,image,Math.floor((time%(index?3700:3200))/(index?3700:3200)*24),w*(index?.65:.35),h*.53,Math.min(w*.8,h*.95)));
      ctx.restore();
    },undefined,assets);
    return()=>{dispose();images.forEach(image=>image.onload=null);};
  },[active]);
  if(!active)return null;
  return <div className="rs-hakari-aura" data-phase={phase} aria-hidden="true"><canvas ref={canvas} className="rs-hakari-plasma" /></div>;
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
