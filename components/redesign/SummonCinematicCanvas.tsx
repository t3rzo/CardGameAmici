'use client';

import { useEffect, useRef } from 'react';
import type { SummonRarityTier } from '@/lib/audio/summon-sfx';

export interface SummonCinematicCanvasProps {
  tier: SummonRarityTier;
  mode: 'ritual' | 'reveal';
  count?: 1 | 10;
  durationMs?: number;
  active: boolean;
  className?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  hue: string;
  alpha: number;
  rot: number;
  vrot: number;
  shape: 'dot' | 'spark' | 'shard' | 'petal';
}

interface Meteor {
  angle: number;
  dist: number;
  speed: number;
  length: number;
  color: string;
  delay: number;
}

interface Shard {
  angle: number;
  radius: number;
  size: number;
  rot: number;
  vrot: number;
  pts: Array<{ x: number; y: number }>;
  color: string;
  orbitSpeed: number;
}

interface CrackLine {
  pts: Array<{ x: number; y: number }>;
  color: string;
}

const TIER_PALETTES: Record<SummonRarityTier, { c1: string; c2: string; c3: string; bg1: string; bg2: string }> = {
  standard: { c1: '#f3c15b', c2: '#d99843', c3: '#fff3cf', bg1: '#2d1f12', bg2: '#0c0805' },
  rare: { c1: '#4ade80', c2: '#34d399', c3: '#ecfdf5', bg1: '#152e20', bg2: '#090e0b' },
  epic: { c1: '#f59e0b', c2: '#c084fc', c3: '#fef3c7', bg1: '#2f1a24', bg2: '#0b080d' },
  legendary: { c1: '#ffd966', c2: '#ff8c24', c3: '#fffbeb', bg1: '#4a2b0c', bg2: '#0b0704' },
  exotic: { c1: '#ff512f', c2: '#f43f5e', c3: '#38bdf8', bg1: '#3a1426', bg2: '#0b070c' },
  mythic: { c1: '#ff3b30', c2: '#ffb84d', c3: '#fff5d6', bg1: '#4a120c', bg2: '#090404' },
  secret: { c1: '#00f2ff', c2: '#f3c15b', c3: '#ffffff', bg1: '#0a252d', bg2: '#060a0e' },
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * 60fps HTML5 Canvas 2D multi-act cinematic renderer for Summon Rituals & Card Reveals.
 * Runs entirely outside React render loop (zero setState per frame, DPR capped <= 2).
 */
export default function SummonCinematicCanvas({
  tier,
  mode,
  count = 1,
  durationMs = 2800,
  active,
  className,
}: SummonCinematicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pal = TIER_PALETTES[tier];
    const rand = seededRand(tier.length * 997 + count * 131 + (mode === 'ritual' ? 7 : 41));

    let width = 1;
    let height = 1;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    };
    resize();
    window.addEventListener('resize', resize);
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    // Pre-generate deterministic visual actors
    const meteorTotal = mode === 'ritual' ? (count === 10 ? 18 : 7) : 0;
    const meteors: Meteor[] = Array.from({ length: meteorTotal }, (_, i) => ({
      angle: (i / Math.max(1, meteorTotal)) * Math.PI * 2 + (rand() - 0.5) * 0.3,
      dist: 0.55 + rand() * 0.55,
      speed: 0.75 + rand() * 0.55,
      length: 90 + rand() * 110,
      color: i % 3 === 0 ? pal.c3 : i % 2 === 0 ? pal.c1 : pal.c2,
      delay: (i / Math.max(1, meteorTotal)) * 0.22,
    }));

    // Exotic floating crystal shards + glass fracture network
    const shards: Shard[] = Array.from({ length: tier === 'exotic' ? 28 : 12 }, (_, i) => {
      const sides = 3 + Math.floor(rand() * 3);
      const pts = Array.from({ length: sides }, (__, k) => {
        const a = (k / sides) * Math.PI * 2 + rand() * 0.4;
        const r = 0.55 + rand() * 0.55;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      });
      const palette = ['#ff512f', '#ff9966', '#f43f5e', '#38bdf8', '#fde047', '#f0abfc'];
      return {
        angle: (i / 28) * Math.PI * 2 + rand() * 0.4,
        radius: 0.14 + rand() * 0.34,
        size: 10 + rand() * 24,
        rot: rand() * Math.PI * 2,
        vrot: (rand() - 0.5) * 3.4,
        pts,
        color: palette[i % palette.length],
        orbitSpeed: (0.45 + rand() * 0.9) * (i % 2 === 0 ? 1 : -1),
      };
    });

    const cracks: CrackLine[] = Array.from({ length: 10 }, (_, i) => {
      const baseAngle = (i / 10) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const pts: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
      let dist = 0;
      let a = baseAngle;
      for (let s = 0; s < 6; s++) {
        dist += 0.09 + rand() * 0.08;
        a += (rand() - 0.5) * 0.34;
        pts.push({ x: Math.cos(a) * dist, y: Math.sin(a) * dist });
      }
      const colors = ['#fff5d6', '#ff512f', '#38bdf8', '#f43f5e'];
      return { pts, color: colors[i % colors.length] };
    });

    // Secret constellation nodes
    const constellation = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const ring = i % 2 === 0 ? 0.22 : 0.34;
      return {
        nx: Math.cos(a) * ring + (rand() - 0.5) * 0.05,
        ny: Math.sin(a) * ring * 0.72 + (rand() - 0.5) * 0.04,
      };
    });

    // Ambient / burst particles
    const particles: Particle[] = [];
    const maxParticles = mode === 'ritual' ? (tier === 'mythic' || tier === 'exotic' || tier === 'legendary' || tier === 'secret' ? 110 : 65) : 55;

    const spawnParticle = (burst = false) => {
      if (particles.length >= maxParticles) return;
      const cx = width * 0.5;
      const cy = height * (mode === 'ritual' ? 0.45 : 0.5);
      const colors = [pal.c1, pal.c2, pal.c3];
      const hue = colors[Math.floor(Math.random() * colors.length)];

      if (burst) {
        const a = Math.random() * Math.PI * 2;
        const sp = 180 + Math.random() * 440;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          size: 2.5 + Math.random() * 5,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.5,
          hue,
          alpha: 1,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          shape: tier === 'exotic' ? 'shard' : 'spark',
        });
        return;
      }

      const upward = tier === 'mythic' || tier === 'legendary' || mode === 'reveal';
      particles.push({
        x: Math.random() * width,
        y: upward ? height + 10 : Math.random() * height,
        vx: (Math.random() - 0.5) * (tier === 'mythic' ? 56 : 26),
        vy: upward ? -(50 + Math.random() * (tier === 'mythic' ? 190 : 85)) : (Math.random() - 0.5) * 35,
        size: 1.6 + Math.random() * 3.8,
        life: 0,
        maxLife: 1.6 + Math.random() * 2.2,
        hue,
        alpha: 0.55 + Math.random() * 0.45,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3,
        shape: tier === 'exotic' ? 'shard' : tier === 'legendary' ? 'petal' : 'dot',
      });
    };

    // Seed initial particles
    for (let i = 0; i < 28; i++) {
      spawnParticle(false);
    }

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;
    let burstFired = false;

    const drawAstrolabe = (cx: number, cy: number, r: number, tSec: number, color: string, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;

      // Outer ring with ticks
      ctx.save();
      ctx.rotate(tSec * 0.55);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const inner = i % 3 === 0 ? r * 0.88 : r * 0.94;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.restore();

      // Inner counter-rotating hexagram
      ctx.save();
      ctx.rotate(-tSec * 0.9);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * r * 0.72;
        const py = Math.sin(a) * r * 0.72;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    };

    const drawGodRays = (cx: number, cy: number, maxR: number, rayCount: number, rot: number, color: string, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2;
        const spread = (Math.PI / rayCount) * 0.42;
        const grad = ctx.createRadialGradient(0, 0, maxR * 0.04, 0, 0, maxR);
        grad.addColorStop(0, color);
        grad.addColorStop(0.55, `${color}55`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha * (0.6 + 0.4 * Math.sin(i * 2.1 + rot * 2));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, maxR, a - spread, a + spread);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    };

    const drawLightningBolt = (x1: number, y1: number, x2: number, y2: number, color: string, widthPx: number, jitter: number) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      const segs = 7;
      for (let s = 1; s < segs; s++) {
        const f = s / segs;
        const mx = x1 + (x2 - x1) * f + (Math.random() - 0.5) * jitter;
        const my = y1 + (y2 - y1) * f + (Math.random() - 0.5) * jitter;
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - prevTs) / 1000);
      prevTs = now;
      const elapsedMs = now - startTs;
      const tSec = elapsedMs / 1000;
      const p = mode === 'ritual' ? clamp01(elapsedMs / Math.max(800, durationMs)) : 0.5;
      const minDim = Math.min(width, height);
      const maxDim = Math.max(width, height);
      const cx = width * 0.5;
      const cy = height * (mode === 'ritual' ? 0.45 : 0.5);

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Trauma-based camera shake during climax of top tiers (summed sines, smooth decay)
      let trauma = 0;
      if (mode === 'ritual' && !reducedMotion) {
        if (tier === 'mythic') {
          if (p > 0.28 && p < 0.72) trauma = 0.28 + (p - 0.28) * 0.9;
          else if (p >= 0.78 && p < 0.96) trauma = (1 - (p - 0.78) / 0.18) * 0.95;
        } else if (tier === 'exotic') {
          if (p > 0.3 && p < 0.74) trauma = 0.22 + (p - 0.3) * 0.65;
          else if (p >= 0.78 && p < 0.96) trauma = (1 - (p - 0.78) / 0.18) * 0.85;
        } else if (tier === 'legendary' || tier === 'secret') {
          if (p > 0.34 && p < 0.74) trauma = 0.18 + (p - 0.34) * 0.55;
          else if (p >= 0.78 && p < 0.96) trauma = (1 - (p - 0.78) / 0.18) * 0.78;
        } else if (tier === 'epic' && p > 0.74) {
          trauma = (1 - (p - 0.74) / 0.26) * 0.45;
        }
      }
      if (trauma > 0.01) {
        const shake = trauma * trauma * 14;
        ctx.translate(Math.sin(tSec * 47) * shake, Math.cos(tSec * 59) * shake * 0.72);
      }

      // Base atmospheric horizon wash (deeper velvet contrast in reveal mode so rays & card pop)
      const bgGrad = ctx.createRadialGradient(cx, cy, minDim * 0.04, cx, cy, maxDim * 0.78);
      if (mode === 'reveal') {
        bgGrad.addColorStop(0, `${pal.bg1}cc`);
        bgGrad.addColorStop(0.45, '#120b07');
        bgGrad.addColorStop(1, '#070403');
      } else {
        bgGrad.addColorStop(0, pal.bg1);
        bgGrad.addColorStop(0.58, '#140d08');
        bgGrad.addColorStop(1, pal.bg2);
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-30, -30, width + 60, height + 60);

      if (mode === 'reveal') {
        // ============================================================
        // SCENIC CARD REVEAL LIVE BACKDROP (per rarity tier)
        // ============================================================
        if (tier === 'legendary') {
          drawGodRays(cx, cy, maxDim * 0.68, 12, tSec * 0.16, '#ffd966', 0.11);
          drawAstrolabe(cx, cy, minDim * 0.42, tSec * 0.35, 'rgba(255,217,102,0.28)', 0.85);
        } else if (tier === 'exotic') {
          drawGodRays(cx, cy, maxDim * 0.62, 10, -tSec * 0.2, '#ff512f', 0.1);
          drawGodRays(cx, cy, maxDim * 0.54, 8, tSec * 0.26, '#38bdf8', 0.08);
          ctx.save();
          ctx.translate(cx, cy);
          for (const sh of shards.slice(0, 14)) {
            const ang = sh.angle + tSec * sh.orbitSpeed * 0.35;
            const r = sh.radius * maxDim * 0.85;
            const sx = Math.cos(ang) * r;
            const sy = Math.sin(ang) * r * 0.65;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(sh.rot + tSec * sh.vrot * 0.35);
            ctx.fillStyle = `${sh.color}44`;
            ctx.strokeStyle = `${sh.color}cc`;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            sh.pts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x * sh.size, pt.y * sh.size);
              else ctx.lineTo(pt.x * sh.size, pt.y * sh.size);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        } else if (tier === 'mythic') {
          // Towering fiery pillar glow + dark obsidian contrast
          const pillarGrad = ctx.createLinearGradient(cx - minDim * 0.26, 0, cx + minDim * 0.26, 0);
          pillarGrad.addColorStop(0, 'rgba(255,59,48,0)');
          pillarGrad.addColorStop(0.5, 'rgba(255,82,51,0.22)');
          pillarGrad.addColorStop(1, 'rgba(255,59,48,0)');
          ctx.fillStyle = pillarGrad;
          ctx.fillRect(cx - minDim * 0.28, 0, minDim * 0.56, height);
          drawGodRays(cx, cy, maxDim * 0.72, 14, tSec * 0.24, '#ff5233', 0.11);
          drawAstrolabe(cx, cy, minDim * 0.44, tSec * 0.45, 'rgba(255,214,120,0.32)', 0.85);
        } else if (tier === 'secret') {
          drawGodRays(cx, cy, maxDim * 0.65, 10, tSec * 0.18, '#00f2ff', 0.09);
          ctx.save();
          ctx.translate(cx, cy);
          ctx.strokeStyle = 'rgba(0,242,255,0.28)';
          ctx.lineWidth = 1.2;
          for (let i = 0; i < constellation.length; i++) {
            const a = constellation[i];
            const b = constellation[(i + 1) % constellation.length];
            const c = constellation[(i + 3) % constellation.length];
            ctx.beginPath();
            ctx.moveTo(a.nx * width, a.ny * height);
            ctx.lineTo(b.nx * width, b.ny * height);
            ctx.moveTo(a.nx * width, a.ny * height);
            ctx.lineTo(c.nx * width, c.ny * height);
            ctx.stroke();
            ctx.fillStyle = i % 2 === 0 ? '#00f2ff' : '#f3c15b';
            ctx.beginPath();
            ctx.arc(a.nx * width, a.ny * height, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else {
          drawGodRays(cx, cy, maxDim * 0.58, 10, tSec * 0.14, pal.c1, 0.08);
        }
      } else {
        // ============================================================
        // MULTI-ACT RITUAL CINEMATICS (7 DISTINCT RARITY EVENTS)
        // ============================================================
        if (p > 0.78 && !burstFired && !reducedMotion) {
          burstFired = true;
          const burstCount = tier === 'mythic' || tier === 'secret' ? 42 : tier === 'exotic' || tier === 'legendary' ? 32 : 16;
          for (let i = 0; i < burstCount; i++) spawnParticle(true);
        }

        // Act 1 Meteors converging (shared opening momentum, tailored speed/color)
        const meteorEnd = tier === 'standard' ? 0.72 : 0.46;
        if (p < meteorEnd + 0.12) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const m of meteors) {
            const mp = clamp01((p - m.delay) / Math.max(0.18, meteorEnd - m.delay));
            if (mp <= 0 || mp >= 1) continue;
            const eased = easeInOutQuad(mp);
            const curDist = (1 - eased) * m.dist * maxDim * 0.72 + minDim * 0.04;
            const spinAngle = m.angle + eased * 1.15;
            const headX = cx + Math.cos(spinAngle) * curDist;
            const headY = cy + Math.sin(spinAngle) * curDist * 0.78;
            const tailDist = curDist + m.length * (0.45 + eased * 0.7);
            const tailAngle = spinAngle - 0.14;
            const tailX = cx + Math.cos(tailAngle) * tailDist;
            const tailY = cy + Math.sin(tailAngle) * tailDist * 0.78;

            const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
            grad.addColorStop(0, 'rgba(255,255,255,0)');
            grad.addColorStop(0.65, m.color);
            grad.addColorStop(1, '#ffffff');
            ctx.strokeStyle = grad;
            ctx.lineWidth = 2.6 + eased * 2.4;
            ctx.globalAlpha = Math.sin(mp * Math.PI);
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(headX, headY);
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(headX, headY, 3.2 + eased * 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // --- TIER 1: STANDARD (Sigillo d'Ottone) ---
        if (tier === 'standard') {
          drawGodRays(cx, cy, maxDim * 0.55, 10, tSec * 0.35, pal.c1, 0.18 + p * 0.25);
          drawAstrolabe(cx, cy, minDim * (0.24 + p * 0.06), tSec * 0.9, 'rgba(243,193,91,0.52)', 0.9);
        }

        // --- TIER 2: RARE (Pioggia Smeraldo) ---
        if (tier === 'rare') {
          drawGodRays(cx, cy, maxDim * 0.62, 12, tSec * 0.42, '#4ade80', 0.2 + p * 0.32);
          drawAstrolabe(cx, cy, minDim * (0.25 + p * 0.08), tSec * 1.15, 'rgba(74,222,128,0.62)', 0.95);
          // Twin jade orbiting crescents
          ctx.save();
          ctx.translate(cx, cy);
          ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 2; k++) {
            ctx.save();
            ctx.rotate(tSec * (k === 0 ? 1.8 : -1.5) + k * Math.PI);
            ctx.strokeStyle = k === 0 ? '#6ee7b7' : '#f3c15b';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, minDim * (0.22 + k * 0.05), 0, Math.PI * 0.62);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }

        // --- TIER 3: EPIC (Tempesta d'Ambra & Ametista) ---
        if (tier === 'epic') {
          drawGodRays(cx, cy, maxDim * 0.68, 14, -tSec * 0.55, '#f59e0b', 0.24 + p * 0.35);
          drawGodRays(cx, cy, maxDim * 0.56, 8, tSec * 0.72, '#c084fc', 0.2 + p * 0.28);
          drawAstrolabe(cx, cy, minDim * (0.26 + p * 0.09), tSec * 1.45, 'rgba(245,158,11,0.72)', 1);
          if (p > 0.32 && !reducedMotion && Math.random() < 0.42) {
            const a = Math.random() * Math.PI * 2;
            const r = minDim * 0.44;
            drawLightningBolt(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx, cy, '#e9d5ff', 2.4, 28);
          }
        }

        // --- TIER 4: LEGENDARY (SOLAR ECLIPSE & HEAVENLY GOLDEN DESCENT) ---
        if (tier === 'legendary') {
          const act2 = clamp01((p - 0.28) / 0.46);
          const act3 = clamp01((p - 0.76) / 0.24);
          // Rotating golden cathedral god-rays
          drawGodRays(cx, cy, maxDim * 0.85, 18, tSec * 0.38, '#ffd966', 0.16 + act2 * 0.48);
          drawGodRays(cx, cy, maxDim * 0.68, 10, -tSec * 0.26, '#ff8c24', 0.12 + act2 * 0.34);

          // Diagonal Heavenly Solar Spears raining down during Act 2
          if (act2 > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 8; i++) {
              const sp = ((tSec * 1.45 + i * 0.23) % 1);
              const sx = width * (0.1 + i * 0.12) - sp * width * 0.28;
              const sy = -80 + sp * (height + 160);
              const grad = ctx.createLinearGradient(sx + 90, sy - 140, sx, sy);
              grad.addColorStop(0, 'rgba(255,217,102,0)');
              grad.addColorStop(0.7, 'rgba(255,196,61,0.85)');
              grad.addColorStop(1, '#fffef5');
              ctx.strokeStyle = grad;
              ctx.lineWidth = 3.2;
              ctx.globalAlpha = act2 * (1 - act3 * 0.4) * 0.88;
              ctx.beginPath();
              ctx.moveTo(sx + 90, sy - 140);
              ctx.lineTo(sx, sy);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Blazing Solar Eclipse Corona + Obsidian Moon Disc
          const eclipseR = minDim * (0.16 + easeOutCubic(act2) * 0.08 - (p > 0.71 && p < 0.77 ? 0.04 : 0));
          ctx.save();
          ctx.translate(cx, cy);
          const corona = ctx.createRadialGradient(0, 0, eclipseR * 0.82, 0, 0, eclipseR * 2.4);
          corona.addColorStop(0, '#fffbeb');
          corona.addColorStop(0.24, '#ffd966');
          corona.addColorStop(0.54, 'rgba(255,140,36,0.52)');
          corona.addColorStop(1, 'rgba(255,140,36,0)');
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = corona;
          ctx.beginPath();
          ctx.arc(0, 0, eclipseR * 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Dark obsidian solar eclipse disc sliding into total alignment
          if (act2 > 0.05 && act3 < 0.55) {
            const moonShift = (1 - easeOutCubic(Math.min(1, act2 * 1.6))) * eclipseR * 1.4;
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx + moonShift, cy - moonShift * 0.25, eclipseR * 0.86, 0, Math.PI * 2);
            ctx.fillStyle = '#0c0805';
            ctx.fill();
            ctx.strokeStyle = '#fff5cc';
            ctx.lineWidth = 3.5;
            ctx.shadowColor = '#ffd966';
            ctx.shadowBlur = 24;
            ctx.stroke();
            ctx.restore();
          }

          drawAstrolabe(cx, cy, eclipseR * 1.72, tSec * 1.6, 'rgba(255,224,130,0.75)', 0.9);
        }

        // --- TIER 5: EXOTIC (PRISMATIC REALITY SHATTER & NEBULA RIFT) ---
        if (tier === 'exotic') {
          const act2 = clamp01((p - 0.26) / 0.48);
          const act3 = clamp01((p - 0.76) / 0.24);

          // Swirling prismatic nebula ribbons
          drawGodRays(cx, cy, maxDim * 0.8, 12, tSec * 0.52, '#ff512f', 0.2 + act2 * 0.35);
          drawGodRays(cx, cy, maxDim * 0.72, 10, -tSec * 0.68, '#38bdf8', 0.16 + act2 * 0.32);
          drawGodRays(cx, cy, maxDim * 0.6, 8, tSec * 0.9, '#f43f5e', 0.14 + act2 * 0.28);

          // Real-time jagged stained-glass fracture network cracking across screen
          if (act2 > 0.06) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.globalCompositeOperation = 'lighter';
            const reach = easeOutCubic(Math.min(1, act2 * 1.35));
            for (const crack of cracks) {
              ctx.strokeStyle = crack.color;
              ctx.lineWidth = 2.4 + act2 * 1.8;
              ctx.shadowColor = crack.color;
              ctx.shadowBlur = 14;
              ctx.globalAlpha = (1 - act3 * 0.5) * 0.92;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              const segCount = Math.max(1, Math.floor(crack.pts.length * reach));
              for (let k = 1; k < segCount; k++) {
                ctx.lineTo(crack.pts[k].x * maxDim * 0.95, crack.pts[k].y * maxDim * 0.95);
              }
              ctx.stroke();
            }
            ctx.restore();
          }

          // 28 Orbiting & Exploding 3D Prismatic Shards
          ctx.save();
          ctx.translate(cx, cy);
          for (const sh of shards) {
            const ang = sh.angle + tSec * sh.orbitSpeed * (1 + act2 * 1.5);
            const explodePush = easeOutCubic(act3) * maxDim * 0.62;
            const r = sh.radius * minDim * (1.25 - act2 * 0.22) + explodePush;
            const sx = Math.cos(ang) * r;
            const sy = Math.sin(ang) * r * 0.76;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(sh.rot + tSec * sh.vrot);
            ctx.scale(1 + act3 * 0.5, 1 + act3 * 0.5);
            ctx.fillStyle = `${sh.color}78`;
            ctx.strokeStyle = '#fff9eb';
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = clamp01(0.25 + act2 * 0.75) * (1 - act3 * 0.35);
            ctx.beginPath();
            sh.pts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x * sh.size, pt.y * sh.size);
              else ctx.lineTo(pt.x * sh.size, pt.y * sh.size);
            });
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();

          // Central Prism Diamond Core
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tSec * 1.3);
          const pr = minDim * (0.11 + act2 * 0.05);
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#fff7e6';
          ctx.lineWidth = 3;
          ctx.shadowColor = '#ff512f';
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.moveTo(0, -pr * 1.4);
          ctx.lineTo(pr, 0);
          ctx.lineTo(0, pr * 1.4);
          ctx.lineTo(-pr, 0);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }

        // --- TIER 6: MYTHIC (CRIMSON ASTRAL CATACLYSM — FIRE FORCE IGNITION) ---
        if (tier === 'mythic') {
          const act2 = clamp01((p - 0.26) / 0.44);
          const vacuum = p >= 0.71 && p <= 0.77; // Dramatic 140ms Fire Force blackout hush!
          const act3 = clamp01((p - 0.77) / 0.23);

          if (vacuum) {
            // Pitch dark obsidian vacuum with a single compressed blinding pinpoint
            ctx.fillStyle = 'rgba(6,3,3,0.88)';
            ctx.fillRect(-30, -30, width + 60, height + 60);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const pin = ctx.createRadialGradient(cx, cy, 2, cx, cy, minDim * 0.14);
            pin.addColorStop(0, '#ffffff');
            pin.addColorStop(0.35, '#ffb84d');
            pin.addColorStop(1, 'rgba(255,59,48,0)');
            ctx.fillStyle = pin;
            ctx.beginPath();
            ctx.arc(cx, cy, minDim * 0.14, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else {
            // Colossal Vertical Pillar of Incandescent Crimson-Gold Flame
            if (act2 > 0) {
              const pillarW = minDim * (0.14 + easeOutCubic(act2) * 0.34 + act3 * 0.45);
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const pGrad = ctx.createLinearGradient(cx - pillarW, 0, cx + pillarW, 0);
              pGrad.addColorStop(0, 'rgba(255,59,48,0)');
              pGrad.addColorStop(0.25, 'rgba(255,59,48,0.65)');
              pGrad.addColorStop(0.5, 'rgba(255,224,130,0.92)');
              pGrad.addColorStop(0.75, 'rgba(255,59,48,0.65)');
              pGrad.addColorStop(1, 'rgba(255,59,48,0)');
              ctx.fillStyle = pGrad;
              ctx.globalAlpha = clamp01(act2 * 1.4);
              ctx.fillRect(cx - pillarW, 0, pillarW * 2, height);

              // Twin Spiraling Dragon Flame Helixes climbing the pillar
              for (let strand = 0; strand < 2; strand++) {
                ctx.beginPath();
                const phase = strand * Math.PI + tSec * 7.5;
                for (let y = height; y >= 0; y -= 14) {
                  const normY = y / height;
                  const sway = Math.sin(normY * 9 - phase) * pillarW * 0.62;
                  const px = cx + sway;
                  if (y === height) ctx.moveTo(px, y);
                  else ctx.lineTo(px, y);
                }
                ctx.strokeStyle = strand === 0 ? '#ffe082' : '#ff5233';
                ctx.lineWidth = 4.5 + act2 * 3;
                ctx.shadowColor = '#ff3b30';
                ctx.shadowBlur = 22;
                ctx.stroke();
              }
              ctx.restore();
            }

            drawGodRays(cx, cy, maxDim * 0.88, 20, tSec * 0.7, '#ff5233', 0.2 + act2 * 0.44);
            drawAstrolabe(cx, cy, minDim * (0.28 + act2 * 0.1), tSec * 2.2, 'rgba(255,214,120,0.85)', 0.95);

            // Jagged Red-Gold Lightning Arcs striking the altar
            if (act2 > 0.15 && !reducedMotion && Math.random() < 0.6) {
              const side = Math.random() < 0.5 ? -1 : 1;
              drawLightningBolt(
                cx + side * width * (0.18 + Math.random() * 0.25),
                0,
                cx + (Math.random() - 0.5) * 90,
                cy,
                Math.random() < 0.5 ? '#ffe082' : '#ff5233',
                3,
                36,
              );
            }
          }
        }

        // --- TIER 7: SECRET (DIMENSIONAL TEAR & CELESTIAL SINGULARITY) ---
        if (tier === 'secret') {
          const act2 = clamp01((p - 0.26) / 0.48);
          const act3 = clamp01((p - 0.76) / 0.24);

          drawGodRays(cx, cy, maxDim * 0.85, 16, tSec * 0.32, '#00f2ff', 0.18 + act2 * 0.4);
          drawGodRays(cx, cy, maxDim * 0.72, 12, -tSec * 0.44, '#f3c15b', 0.14 + act2 * 0.3);

          // Horizontal Dimensional Rift tearing open across screen
          const riftW = width * easeOutCubic(Math.min(1, act2 * 1.4));
          const riftH = minDim * (0.015 + act2 * 0.055 + easeOutCubic(act3) * 0.65);
          if (act2 > 0.04) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const rGrad = ctx.createLinearGradient(0, cy - riftH, 0, cy + riftH);
            rGrad.addColorStop(0, 'rgba(0,242,255,0)');
            rGrad.addColorStop(0.35, 'rgba(0,242,255,0.75)');
            rGrad.addColorStop(0.5, '#ffffff');
            rGrad.addColorStop(0.65, 'rgba(243,193,91,0.75)');
            rGrad.addColorStop(1, 'rgba(0,242,255,0)');
            ctx.fillStyle = rGrad;
            ctx.beginPath();
            ctx.ellipse(cx, cy, Math.max(8, riftW * 0.55), Math.max(3, riftH), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          // Celestial Constellation locking nodes + laser beams
          if (act2 > 0.12) {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.globalCompositeOperation = 'lighter';
            const unlocked = Math.ceil(constellation.length * clamp01((act2 - 0.1) / 0.75));
            for (let i = 0; i < unlocked; i++) {
              const a = constellation[i];
              const ax = a.nx * width;
              const ay = a.ny * height;
              const next = constellation[(i + 1) % constellation.length];
              if (i < unlocked - 1) {
                ctx.strokeStyle = i % 2 === 0 ? 'rgba(0,242,255,0.8)' : 'rgba(243,193,91,0.8)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(ax, ay);
                ctx.lineTo(next.nx * width, next.ny * height);
                ctx.stroke();
              }
              // Beam to singularity center
              ctx.strokeStyle = 'rgba(0,242,255,0.36)';
              ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(ax, ay);
              ctx.lineTo(0, 0);
              ctx.stroke();

              ctx.fillStyle = '#ffffff';
              ctx.shadowColor = '#00f2ff';
              ctx.shadowBlur = 14;
              ctx.beginPath();
              ctx.arc(ax, ay, 4.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          drawAstrolabe(cx, cy, minDim * (0.24 + act2 * 0.09), -tSec * 1.9, 'rgba(0,242,255,0.78)', 0.95);
        }

        // Act 3 Universal Shockwave Rings & Climax Bloom (scaled by rarity!)
        const climaxStart = tier === 'standard' || tier === 'rare' ? 0.74 : 0.77;
        if (p > climaxStart) {
          const cp = clamp01((p - climaxStart) / (1 - climaxStart));
          const ringCount = tier === 'mythic' || tier === 'secret' ? 3 : tier === 'exotic' || tier === 'legendary' ? 2 : 1;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let rIdx = 0; rIdx < ringCount; rIdx++) {
            const rp = clamp01(cp * 1.25 - rIdx * 0.16);
            if (rp <= 0) continue;
            const radius = easeOutCubic(rp) * maxDim * 0.78;
            ctx.strokeStyle = rIdx === 0 ? '#ffffff' : rIdx === 1 ? pal.c1 : pal.c2;
            ctx.lineWidth = (1 - rp) * (tier === 'mythic' ? 14 : 9) + 1.5;
            ctx.globalAlpha = (1 - rp) * 0.92;
            ctx.beginPath();
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            ctx.stroke();
          }

          // Final luminous horizon wash leading smoothly into card reveal
          const flashAlpha = Math.sin(cp * Math.PI) * (tier === 'mythic' || tier === 'secret' ? 0.62 : 0.44);
          const fGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxDim * 0.78);
          fGrad.addColorStop(0, `rgba(255,250,235,${flashAlpha})`);
          fGrad.addColorStop(0.42, `${pal.c1}${Math.round(flashAlpha * 160).toString(16).padStart(2, '0')}`);
          fGrad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = 1;
          ctx.fillStyle = fGrad;
          ctx.fillRect(-30, -30, width + 60, height + 60);
          ctx.restore();
        }
      }

      // Update & draw live particles
      if (!reducedMotion) {
        if (Math.random() < (mode === 'ritual' ? 0.65 : 0.35)) {
          spawnParticle(false);
        }
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        const lifeRatio = pt.life / pt.maxLife;
        const fade = Math.sin(lifeRatio * Math.PI) * pt.alpha;
        ctx.globalAlpha = clamp01(fade);
        ctx.fillStyle = pt.hue;

        if (pt.shape === 'spark') {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(Math.atan2(pt.vy, pt.vx));
          ctx.fillRect(-pt.size * 2.4, -pt.size * 0.45, pt.size * 4.8, pt.size * 0.9);
          ctx.restore();
        } else if (pt.shape === 'shard') {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.beginPath();
          ctx.moveTo(0, -pt.size * 1.5);
          ctx.lineTo(pt.size * 0.9, 0);
          ctx.lineTo(0, pt.size * 1.5);
          ctx.lineTo(-pt.size * 0.9, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (pt.shape === 'petal') {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.restore();

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ro?.disconnect();
    };
  }, [tier, mode, count, durationMs, active]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
