'use client';

import { useEffect, useRef } from 'react';

/** Ki procedurale: nessun asset remoto e nessun consumo del RNG del combattimento. */
function paintKi(ctx: CanvasRenderingContext2D, width: number, height: number, time: number) {
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2, cy = height * .51;
  const rx = width * .36, ry = height * .36;
  ctx.globalCompositeOperation = 'lighter';
  for (let layer = 0; layer < 3; layer++) {
    const scale = 1 + layer * .055;
    const points = Array.from({ length: 96 }, (_, i) => {
      const angle = i * Math.PI / 48;
      const up = Math.max(0, -Math.sin(angle));
      const tongue = Math.pow((Math.sin(angle * 11 - time * 3 + layer) + 1) / 2, 5);
      const flame = 3 * Math.sin(angle * 7 + time * 2) + tongue * (4 + up * 32);
      return [cx + Math.cos(angle) * (rx * scale + flame), cy + Math.sin(angle) * (ry * scale + flame * 1.4)];
    });
    const glow = ctx.createRadialGradient(cx, cy, rx * .3, cx, cy, height * .56);
    glow.addColorStop(0, '#fff9bf44'); glow.addColorStop(.55, '#ffda4d38');
    glow.addColorStop(.8, '#ff950024'); glow.addColorStop(1, '#ff6a0000');
    ctx.fillStyle = glow;
    ctx.strokeStyle = layer === 0 ? '#fff4a5dc' : '#ffd34c75';
    ctx.lineWidth = layer === 0 ? 2 : 1;
    ctx.shadowColor = '#ffbf32'; ctx.shadowBlur = layer === 0 ? 12 : 0;
    ctx.beginPath();
    const last = points[points.length - 1];
    ctx.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
    points.forEach(([x, y], i) => {
      const next = points[(i + 1) % points.length];
      ctx.quadraticCurveTo(x, y, (x + next[0]) / 2, (y + next[1]) / 2);
    });
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = cx + side * (rx - 8 + i * 5);
    const sway = Math.sin(time * 2.5 + i * 1.4) * 9;
    const bottom = height * (.85 - i * .04), top = height * (.07 + i * .045);
    const plume = ctx.createLinearGradient(x, bottom, x, top);
    plume.addColorStop(0, '#ff870000'); plume.addColorStop(.4, '#ffc52c60'); plume.addColorStop(1, '#fff4adcc');
    ctx.fillStyle = plume; ctx.beginPath(); ctx.moveTo(x, bottom);
    ctx.bezierCurveTo(x + side * 35, bottom - height * .25, x + side * 23 + sway, top + height * .18, x + side * 9 + sway, top);
    ctx.bezierCurveTo(x + sway, top + height * .25, x + side * 10, bottom - height * .2, x, bottom);
    ctx.fill();
  }
  for (let i = 0; i < 20; i++) {
    const rise = (time * .24 + i * .618) % 1;
    const side = i % 2 ? 1 : -1;
    const x = cx + side * (rx + 10 + Math.sin(time + i) * 15);
    const y = height * (1 - rise);
    ctx.strokeStyle = `rgba(255,236,142,${Math.sin(rise * Math.PI) * .75})`;
    ctx.lineWidth = i % 3 ? 1 : 2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + side * 2, y - 5 - i % 7); ctx.stroke();
  }
  // Scariche morbide e distanziate; niente strobo o lampi a tutto schermo.
  for (let side = -1; side <= 1; side += 2) {
    const intensity = .2 + .6 * Math.pow((Math.sin(time * 1.8 + side) + 1) / 2, 3);
    const edge = cx + side * (rx + 10);
    ctx.beginPath(); ctx.moveTo(edge, height * .18);
    for (let n = 1; n <= 10; n++) {
      const x = edge + side * Math.sin(n * 2.3 + Math.floor(time * 4)) * (n % 2 ? 19 : 7);
      ctx.lineTo(x, height * (.18 + n * .058));
    }
    ctx.shadowColor = '#83dfff'; ctx.shadowBlur = 8;
    ctx.strokeStyle = `rgba(109,210,255,${intensity})`; ctx.lineWidth = 3; ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = `rgba(239,252,255,${intensity})`; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
}

export default function MicheleKiAura() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, visible = true, disposed = false, lastFrame = 0;
    let width = 0, height = 0;
    const draw = (time: number) => paintKi(ctx, width, height, time / 1000);
    const tick = (time: number) => {
      if (disposed || !visible || document.hidden || media.matches) return;
      if (time - lastFrame >= 1000 / 30) { draw(time); lastFrame = time; }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      if (disposed) return;
      const active = visible && !document.hidden;
      canvas.dataset.motion = !active ? 'paused' : media.matches ? 'still' : 'running';
      if (!active) return;
      draw(media.matches ? 0 : performance.now());
      if (!media.matches) frame = requestAnimationFrame(tick);
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width; height = rect.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); sync();
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(canvas); size?.observe(canvas);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', sync);
    media.addEventListener('change', sync);
    resize();
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer?.disconnect(); size?.disconnect();
      window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', sync); media.removeEventListener('change', sync);
    };
  }, []);
  return <canvas ref={ref} className="rs-ssj3-ki" aria-hidden="true" />;
}
