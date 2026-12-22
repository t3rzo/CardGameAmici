'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import type { Portrait } from './Risonanza';
import { Glyph } from './RisonanzaUI';
import { CardAura } from './CardAura';
import BannerCharacters from './BannerCharacters';
import SafeImg, { applyImageFallback } from '../SafeImg';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { characterSkillKit, type CharacterActiveMove, type SkillVfxKind } from '@/lib/data/character-skills';
import { cardByName } from '@/lib/data/cards';
import { EPIC_PITY_THRESHOLD, MYTHIC_PITY_THRESHOLD } from '@/lib/game/pity-and-duplicates';
import type { PityCountersV1 } from '@/lib/save';
import { getGlobalSummonSfx } from '@/lib/audio/summon-sfx';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import './summon-banner.css';

interface MapBackdropMeta {
  mapImage: string;
  realm: string;
  subtitle: string;
  accent: string;
  ambientMode: 'embers' | 'fireflies' | 'crown' | 'sparks' | 'spores' | 'stars' | 'cyber';
}

const HERO_MAP_BACKDROPS: Readonly<Record<string, MapBackdropMeta>> = {
  'Michele e Stepan': {
    mapImage: '/images/battle-maps/torre-boss.png',
    realm: 'Torre del Cazzeggio',
    subtitle: 'Dimora 11m55 · Portale Mitico',
    accent: '#f5b841',
    ambientMode: 'embers',
  },
  'Ugo e Cesarini': {
    mapImage: '/images/battle-maps/lungomare-boss.png',
    realm: 'Lungomare del Parthenopeo',
    subtitle: 'Dominio Jackpot · Alta Tensione',
    accent: '#34d399',
    ambientMode: 'fireflies',
  },
  'Umberto Cesarini': {
    mapImage: '/images/battle-maps/trono-boss.png',
    realm: 'Trono dell’Ammiraglio',
    subtitle: 'Altare Celeste · Tekken God',
    accent: '#f59e0b',
    ambientMode: 'crown',
  },
  'Antonio e Stepan': {
    mapImage: '/images/battle-maps/citta-boss.png',
    realm: 'Città di Napoli',
    subtitle: 'Crocevia dell’Alleanza · Mitico',
    accent: '#ff5233',
    ambientMode: 'sparks',
  },
  'Bruno Silvati': {
    mapImage: '/images/battle-maps/foresta-boss.png',
    realm: 'Foresta di Marzabot',
    subtitle: 'Santuario Immobile · Custode',
    accent: '#60a5fa',
    ambientMode: 'spores',
  },
  'Il Trio Tarallo': {
    mapImage: '/images/battle-maps/trono-normal.png',
    realm: 'Allineamento Astrale',
    subtitle: 'Tre Colonne · Segreto',
    accent: '#fbbf24',
    ambientMode: 'stars',
  },
  'Michele e Cesarini': {
    mapImage: '/images/battle-maps/citta-normal.png',
    realm: 'Rete Neurale · Night City',
    subtitle: 'System Override · Segreto',
    accent: '#00f2ff',
    ambientMode: 'cyber',
  },
  'Bruno e Stepan': {
    mapImage: '/images/battle-maps/foresta-normal.png',
    realm: 'Sentiero del Ferro',
    subtitle: 'Ghiaccio e Sudore · Esotico',
    accent: '#ff512f',
    ambientMode: 'spores',
  },
};

const DEFAULT_MAP_BACKDROP: MapBackdropMeta = {
  mapImage: '/images/battle-maps/torre-normal.png',
  realm: 'Altare della Risonanza',
  subtitle: 'Catalogo Permanente',
  accent: '#f3c15b',
  ambientMode: 'embers',
};

function summarizeMoveTags(move: CharacterActiveMove): string {
  const parts: string[] = [];
  if (move.damageMultiplier > 0) {
    parts.push(`×${move.damageMultiplier.toFixed(2).replace(/\.?0+$/, '')}`);
  }
  if (move.hits && move.hits > 1) {
    parts.push(`${move.hits} colpi`);
  }
  if (move.guaranteedCrit) parts.push('Critico');
  if (move.stun) parts.push('Stordisce');
  if (move.armorBreak) parts.push('Spezza DIF');
  if (move.shieldPctMaxHp) parts.push('Scudo');
  if (move.healPctMaxHp || move.lifestealPct) parts.push('Cura');
  if (move.dot) parts.push(move.dot.kind === 'burn' ? 'Ustione' : 'Sanguinamento');
  return parts.slice(0, 3).join(' · ') || 'Tecnica speciale';
}

interface ActiveShowcaseMove {
  id: number;
  tier: 'signature' | 'ultimate';
  move: CharacterActiveMove;
  silent?: boolean;
}

interface BannerParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  kind: 'ambient' | 'burst' | 'slash';
  angle: number;
}

function PullActionButton({
  children,
  onClick,
  disabled,
  secondary,
  label,
}: {
  children: ReactNode;
  onClick: (button: HTMLButtonElement) => void;
  disabled?: boolean;
  secondary?: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const reset = () => {
    ref.current?.style.setProperty('--mx', '0px');
    ref.current?.style.setProperty('--my', '0px');
  };
  function move(event: PointerEvent<HTMLButtonElement>) {
    if (disabled || event.pointerType !== 'mouse' || !window.matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    ref.current?.style.setProperty('--mx', `${Math.max(-4, Math.min(4, (event.clientX - rect.left - rect.width / 2) * 0.035))}px`);
    ref.current?.style.setProperty('--my', `${Math.max(-3, Math.min(3, (event.clientY - rect.top - rect.height / 2) * 0.055))}px`);
  }
  return (
    <button
      ref={ref}
      type="button"
      className={`rs-action sb-pull-btn ${secondary ? 'rs-action-secondary' : ''}`}
      onClick={(event) => onClick(event.currentTarget)}
      disabled={disabled}
      onPointerMove={move}
      onPointerLeave={reset}
      onBlur={reset}
      aria-label={label}
    >
      <span>{children}</span>
    </button>
  );
}

export interface SummonBannerStageProps {
  featured: Portrait[];
  busy: boolean;
  fragments: number;
  resonanceDust?: number;
  pity?: PityCountersV1;
  rates: Array<{ name: string; percentage: number; tenPullPercentage?: number }>;
  singleCost: number;
  tenCost: number;
  canSummon: boolean;
  message?: string;
  onSummon: (count: 1 | 10, trigger: HTMLButtonElement) => void;
  onOpenBackup?: () => void;
}

export default function SummonBannerStage({
  featured,
  busy,
  fragments,
  resonanceDust = 0,
  pity,
  rates,
  singleCost,
  tenCost,
  canSummon,
  message,
  onSummon,
  onOpenBackup,
}: SummonBannerStageProps) {
  const [selected, setSelected] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [rotationPaused, setRotationPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [stageVisible, setStageVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [showClip, setShowClip] = useState(false);
  const [activeMove, setActiveMove] = useState<ActiveShowcaseMove | null>(null);
  const [openDrawer, setOpenDrawer] = useState<null | 'rates' | 'roster'>(null);

  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const moveSeqRef = useRef(0);
  const moveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoBeatRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const burstTriggerRef = useRef<((vfx: SkillVfxKind, color: string, isUlt: boolean) => void) | null>(null);

  const safeIndex = featured.length > 0 ? selected % featured.length : 0;
  const portrait = featured[safeIndex] ?? featured[0];

  const backdrop = useMemo(
    () => (portrait ? HERO_MAP_BACKDROPS[portrait.name] ?? DEFAULT_MAP_BACKDROP : DEFAULT_MAP_BACKDROP),
    [portrait],
  );
  const kit = useMemo(
    () => (portrait ? characterSkillKit(portrait.name) : null),
    [portrait],
  );
  const cardData = useMemo(
    () => (portrait ? cardByName(portrait.name) : undefined),
    [portrait],
  );
  const presentation = useMemo(
    () => (portrait ? rarityPresentation(portrait) : null),
    [portrait],
  );

  const clearMoveTimers = useCallback(() => {
    if (moveTimerRef.current) {
      clearTimeout(moveTimerRef.current);
      moveTimerRef.current = null;
    }
    if (autoBeatRef.current) {
      clearTimeout(autoBeatRef.current);
      autoBeatRef.current = null;
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(mq.matches);
    const syncVis = () => setPageVisible(!document.hidden);
    syncMotion();
    syncVis();
    mq.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVis);
    const obs = new IntersectionObserver(([entry]) => setStageVisible(entry.isIntersecting));
    if (stageRef.current) obs.observe(stageRef.current);
    return () => {
      mq.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVis);
      obs.disconnect();
      clearMoveTimers();
    };
  }, [clearMoveTimers]);

  // 60fps Live Scenic Atmosphere & Move Showcase Canvas (zero React re-renders!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion || !stageVisible || !pageVisible) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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

    const particles: BannerParticle[] = [];
    const accent = backdrop.accent;
    const mode = backdrop.ambientMode;

    const spawnAmbient = () => {
      if (particles.length > 70) return;
      const fromBottom = mode === 'embers' || mode === 'sparks' || mode === 'crown';
      particles.push({
        x: Math.random() * width,
        y: fromBottom ? height + 8 : Math.random() * height,
        vx: (Math.random() - 0.5) * (mode === 'sparks' ? 42 : 18) + (mode === 'fireflies' ? 14 : 0),
        vy: fromBottom ? -(22 + Math.random() * 58) : -(6 + Math.random() * 20),
        size: mode === 'stars' ? 1.5 + Math.random() * 2.4 : 2 + Math.random() * 3.4,
        life: 0,
        maxLife: 2.8 + Math.random() * 3.2,
        color: Math.random() < 0.35 ? '#fff3cc' : accent,
        alpha: 0.42 + Math.random() * 0.45,
        kind: 'ambient',
        angle: Math.random() * Math.PI * 2,
      });
    };

    for (let i = 0; i < 34; i++) {
      spawnAmbient();
    }

    burstTriggerRef.current = (vfx: SkillVfxKind, color: string, isUlt: boolean) => {
      const cx = width * 0.72;
      const cy = height * 0.48;
      const count = isUlt ? 46 : 26;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (isUlt ? 240 : 150) + Math.random() * (isUlt ? 420 : 240);
        particles.push({
          x: cx + (Math.random() - 0.5) * 40,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          size: (isUlt ? 3 : 2.2) + Math.random() * 4.2,
          life: 0,
          maxLife: 0.52 + Math.random() * 0.46,
          color: i % 3 === 0 ? '#fff9e6' : color,
          alpha: 0.96,
          kind: vfx === 'slash' || vfx === 'lightning' || vfx === 'flurry' ? 'slash' : 'burst',
          angle: a,
        });
      }
    };

    let rafId = 0;
    let prev = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      if (Math.random() < 0.28) spawnAmbient();

      ctx.globalCompositeOperation = 'lighter';
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind !== 'ambient') {
          p.vx *= 0.96;
          p.vy *= 0.96;
        }
        const ratio = p.life / p.maxLife;
        const fade = Math.sin(ratio * Math.PI) * p.alpha;
        ctx.globalAlpha = Math.max(0, Math.min(1, fade));
        ctx.fillStyle = p.color;

        if (p.kind === 'slash') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.fillRect(-p.size * 3.5, -p.size * 0.38, p.size * 7, p.size * 0.76);
          ctx.restore();
        } else if (mode === 'cyber' && p.kind === 'ambient') {
          ctx.fillRect(p.x, p.y, p.size * 1.4, p.size * 1.4);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      burstTriggerRef.current = null;
    };
  }, [backdrop.accent, backdrop.ambientMode, reducedMotion, stageVisible, pageVisible]);

  const triggerMoveShowcase = useCallback(
    (tier: 'signature' | 'ultimate', opts?: { silent?: boolean; pauseRotation?: boolean }) => {
      if (!kit) return;
      const move = tier === 'ultimate' ? kit.ultimate : kit.signature;
      if (opts?.pauseRotation) {
        setRotationPaused(true);
      }
      setShowClip(false);
      if (moveTimerRef.current) {
        clearTimeout(moveTimerRef.current);
        moveTimerRef.current = null;
      }
      const nextId = ++moveSeqRef.current;
      setActiveMove({ id: nextId, tier, move, silent: opts?.silent });
      burstTriggerRef.current?.(move.vfx as SkillVfxKind, move.accentColor, tier === 'ultimate');

      if (!opts?.silent) {
        const sfx = getGlobalSummonSfx();
        sfx?.unlock();
        sfx?.playShowcaseMove(move.vfx as SkillVfxKind, tier === 'ultimate');
      }

      const durationMs = tier === 'ultimate' ? 1650 : 1250;
      moveTimerRef.current = setTimeout(() => {
        setActiveMove((cur) => (cur?.id === nextId ? null : cur));
        moveTimerRef.current = null;
      }, durationMs);
    },
    [kit],
  );

  const selectHero = useCallback(
    (nextIndex: number, dir: 'next' | 'prev', fromUser = true) => {
      if (featured.length === 0) return;
      const wrapped = ((nextIndex % featured.length) + featured.length) % featured.length;
      if (wrapped === safeIndex && fromUser) return;
      clearMoveTimers();
      setActiveMove(null);
      setShowClip(false);
      setDirection(dir);
      setSelected(wrapped);
      if (fromUser) {
        setRotationPaused(true);
        getGlobalSummonSfx()?.playBannerSwitch();
      }
    },
    [featured.length, safeIndex, clearMoveTimers],
  );

  // Subtle silent visual move beat during auto-tour so the banner feels alive
  useEffect(() => {
    if (!kit || reducedMotion || rotationPaused || !stageVisible || !pageVisible || busy || showClip || openDrawer) return;
    autoBeatRef.current = setTimeout(() => {
      triggerMoveShowcase('signature', { silent: true, pauseRotation: false });
    }, 2400);
    return () => {
      if (autoBeatRef.current) {
        clearTimeout(autoBeatRef.current);
        autoBeatRef.current = null;
      }
    };
  }, [safeIndex, kit, reducedMotion, rotationPaused, stageVisible, pageVisible, busy, showClip, openDrawer, triggerMoveShowcase]);

  // Auto-advance banner tour every 7.6s when unpaused
  useEffect(() => {
    if (featured.length < 2 || rotationPaused || reducedMotion || !stageVisible || !pageVisible || busy || showClip || openDrawer) return;
    const id = window.setTimeout(() => {
      selectHero(safeIndex + 1, 'next', false);
    }, 7600);
    return () => window.clearTimeout(id);
  }, [safeIndex, featured.length, rotationPaused, reducedMotion, stageVisible, pageVisible, busy, showClip, openDrawer, selectHero]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (busy) return;
    if (event.key === 'Escape' && openDrawer) {
      setOpenDrawer(null);
      return;
    }
    if (openDrawer) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectHero(safeIndex + 1, 'next', true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectHero(safeIndex - 1, 'prev', true);
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    if (openDrawer) return;
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || busy || openDrawer) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      selectHero(safeIndex + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev', true);
    }
  };

  if (!portrait || !presentation) return null;

  const accentColor = activeMove?.move.accentColor ?? backdrop.accent ?? presentation.color;
  const epicPct = pity ? Math.min(100, Math.round((pity.epicOrHigher / EPIC_PITY_THRESHOLD) * 100)) : 0;
  const mythicPct = pity ? Math.min(100, Math.round((pity.mythicOrHigher / MYTHIC_PITY_THRESHOLD) * 100)) : 0;

  return (
    <section
      ref={stageRef}
      className={`sb-stage sb-fullscreen${activeMove ? ' is-showcasing' : ''}${activeMove?.tier === 'ultimate' ? ' is-ultimate' : ''}`}
      data-testid="summon-banner-stage"
      data-dir={direction}
      data-vfx={activeMove?.move.vfx ?? 'idle'}
      data-rarity={portrait.rarity}
      style={{
        '--sb-accent': accentColor,
        '--sb-rarity': presentation.color,
      } as CSSProperties}
      aria-roledescription="carosello banner"
      aria-label="Banner evocazioni a schermo intero con mappa animata e anteprima mosse"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 1. Full-Viewport Living RPG World Map Backdrop */}
      <div className="sb-map-backdrop" aria-hidden="true">
        <img
          key={backdrop.mapImage}
          src={backdrop.mapImage}
          alt=""
          className="sb-map-img"
        />
        <div className="sb-map-vignette" />
        <div className="sb-map-sunshafts" />
        <div className="sb-map-horizon-mist" />
        <canvas ref={canvasRef} className="sb-ambient-canvas" />
      </div>

      {/* 2. Move Showcase Full-Stage VFX Overlay */}
      {activeMove && (
        <div
          key={activeMove.id}
          className={`sb-vfx-layer is-vfx-${activeMove.move.vfx}${activeMove.tier === 'ultimate' ? ' is-ult' : ''}`}
          data-testid="summon-vfx-layer"
          aria-hidden="true"
        >
          <div className="sb-vfx-flash" />
          <div className="sb-vfx-rings">
            <span /><span /><span />
          </div>
          <div className="sb-vfx-slashes">
            <i /><i /><i />
          </div>
          <div className="sb-vfx-rays" />
          {activeMove.tier === 'ultimate' && (
            <div className="sb-vfx-starburst">
              <span>ULTIMA!</span>
            </div>
          )}
        </div>
      )}

      {/* 3. Top Floating HUD Strip: World Map Realm + Rarity Crest + Quick Drawers */}
      <div className="sb-top-row">
        <div className="sb-map-stamp" data-testid="summon-map-stamp">
          <span className="sb-compass-dot" aria-hidden="true">✦</span>
          <div>
            <strong>{backdrop.realm}</strong>
            <small>{backdrop.subtitle}</small>
          </div>
        </div>

        <div className="sb-top-actions">
          <div className="sb-rarity-crest">
            <Glyph name="star" size={13} />
            <span>{presentation.label}</span>
          </div>

          <button
            type="button"
            className={`sb-drawer-pill${openDrawer === 'rates' ? ' is-active' : ''}`}
            data-testid="summon-open-rates"
            onMouseEnter={() => sfxHover()}
            onClick={() => {
              sfxConfirm();
              setOpenDrawer((cur) => (cur === 'rates' ? null : 'rates'));
            }}
          >
            <Glyph name="cards" size={14} />
            <span>Probabilità</span>
          </button>

          <button
            type="button"
            className={`sb-drawer-pill${openDrawer === 'roster' ? ' is-active' : ''}`}
            data-testid="summon-open-roster"
            onMouseEnter={() => sfxHover()}
            onClick={() => {
              sfxConfirm();
              setOpenDrawer((cur) => (cur === 'roster' ? null : 'roster'));
            }}
          >
            <Glyph name="star" size={14} />
            <span>Personaggi</span>
          </button>
        </div>
      </div>

      {/* 4. Center Panoramic Arena: Left Hero Lore & Move Showcase · Right Towering Animated Hero */}
      <div className="sb-arena-grid">
        <div key={portrait.name} className="sb-hero-panel">
          <span className="sb-kicker">
            <i aria-hidden="true" />
            Catalogo permanente · Evocazioni sceniche per rarità
          </span>
          <h1 className="sb-hero-name">{portrait.name}</h1>
          <p className="sb-hero-desc">{portrait.description}</p>

          {cardData && (
            <div className="sb-stats-strip" aria-label="Statistiche base del personaggio">
              <span><small>VIT</small><strong>{cardData.stats.health}</strong></span>
              <span><small>ATT</small><strong>{cardData.stats.attack}</strong></span>
              <span><small>DIF</small><strong>{cardData.stats.defense}</strong></span>
              <span><small>VEL</small><strong>{cardData.stats.speed}</strong></span>
            </div>
          )}

          {kit && (
            <div className="sb-move-showcase" data-testid="summon-move-showcase">
              <div className="sb-move-showcase-head">
                <span>Anteprima mosse sul banner</span>
                <small>Tocca per attivare animazione & SFX</small>
              </div>
              <div className="sb-move-buttons">
                <button
                  type="button"
                  className={`sb-move-btn${activeMove?.tier === 'signature' ? ' is-playing' : ''}`}
                  style={{ '--move-accent': kit.signature.accentColor } as CSSProperties}
                  data-testid="summon-preview-signature"
                  disabled={busy}
                  onMouseEnter={() => sfxHover()}
                  onClick={() => triggerMoveShowcase('signature', { silent: false, pauseRotation: true })}
                >
                  <span className="sb-move-ico" aria-hidden="true">{kit.signature.icon}</span>
                  <span className="sb-move-text">
                    <small>Speciale · Firma</small>
                    <strong>{kit.signature.name}</strong>
                    <em>{summarizeMoveTags(kit.signature)}</em>
                  </span>
                  <span className="sb-move-play" aria-hidden="true">▶</span>
                </button>

                <button
                  type="button"
                  className={`sb-move-btn is-ult-btn${activeMove?.tier === 'ultimate' ? ' is-playing' : ''}`}
                  style={{ '--move-accent': kit.ultimate.accentColor } as CSSProperties}
                  data-testid="summon-preview-ultimate"
                  disabled={busy}
                  onMouseEnter={() => sfxHover()}
                  onClick={() => triggerMoveShowcase('ultimate', { silent: false, pauseRotation: true })}
                >
                  <span className="sb-move-ico" aria-hidden="true">{kit.ultimate.icon}</span>
                  <span className="sb-move-text">
                    <small>Finale · 100 Energia</small>
                    <strong>{kit.ultimate.name}</strong>
                    <em>{summarizeMoveTags(kit.ultimate)}</em>
                  </span>
                  <span className="sb-move-play" aria-hidden="true">▶</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Towering Living Character on the Illuminated Map Altar */}
        <div className="sb-character-stage">
          <div className="sb-pedestal-circle" aria-hidden="true">
            <span className="sb-rune-ring is-outer" />
            <span className="sb-rune-ring is-inner" />
            <span className="sb-pedestal-glow" />
          </div>

          <button
            key={`${portrait.name}-${activeMove?.id ?? 0}`}
            type="button"
            className={`sb-hero-actor${activeMove ? ` is-act-${activeMove.move.vfx}` : ''}${activeMove?.tier === 'ultimate' ? ' is-act-ult' : ''}`}
            data-testid="summon-hero-actor"
            aria-label={`Anima la mossa di ${portrait.name}`}
            disabled={busy}
            onClick={() => triggerMoveShowcase(activeMove?.tier === 'signature' ? 'ultimate' : 'signature', { silent: false, pauseRotation: true })}
          >
            <div className="sb-hero-card-frame">
              {showClip && cardData?.extraGif ? (
                <video
                  className="sb-hero-clip"
                  src={cardData.extraGif}
                  autoPlay
                  loop
                  muted
                  playsInline
                />
              ) : (
                <SafeImg
                  src={portrait.image}
                  srcSet={portrait.srcSet}
                  sizes="(max-width: 800px) 44vw, 360px"
                  alt={portrait.name}
                  className="sb-hero-img"
                  onError={(e) => applyImageFallback(e.currentTarget)}
                />
              )}
              <CardAura card={portrait} />
              <span className="sb-hero-frame-sheen" aria-hidden="true" />
              <span className="sb-hero-corner is-tl" aria-hidden="true" />
              <span className="sb-hero-corner is-tr" aria-hidden="true" />
              <span className="sb-hero-corner is-bl" aria-hidden="true" />
              <span className="sb-hero-corner is-br" aria-hidden="true" />
            </div>
          </button>

          {cardData?.extraGif && (
            <button
              type="button"
              className={`sb-clip-toggle${showClip ? ' is-active' : ''}`}
              onClick={() => {
                setRotationPaused(true);
                setShowClip((prev) => !prev);
              }}
            >
              {showClip ? 'Mostra ritratto' : 'Guarda scena animata'}
            </button>
          )}

          {activeMove && (
            <div
              key={`callout-${activeMove.id}`}
              className={`sb-move-callout${activeMove.tier === 'ultimate' ? ' is-ult' : ''}`}
              data-testid="summon-move-callout"
              role="status"
            >
              <span className="sb-callout-icon" aria-hidden="true">{activeMove.move.icon}</span>
              <div>
                <small>{activeMove.tier === 'ultimate' ? 'MOSSA FINALE' : 'MOSSA SPECIALE'}</small>
                <strong>{activeMove.move.name}</strong>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. Unified Full-Screen Bottom Scenic Command Bar: Roster Strip + Gilded Summon Console */}
      <div className="sb-bottom-command" data-testid="summon-console" aria-busy={busy}>
        {/* Top Row of Command Bar: Animated Hero Selector Strip */}
        <div className="sb-dock">
          <div className="sb-dock-nav">
            <button
              type="button"
              className="sb-arrow-btn"
              aria-label="Personaggio precedente nel banner"
              disabled={busy || featured.length < 2}
              onMouseEnter={() => sfxHover()}
              onClick={() => selectHero(safeIndex - 1, 'prev', true)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            <div className="sb-roster-strip" role="tablist" aria-label="Personaggi in vetrina nel banner">
              {featured.map((card, i) => {
                const itemPres = rarityPresentation(card);
                const isCurrent = i === safeIndex;
                return (
                  <button
                    key={card.name}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Mostra ${card.name} (${itemPres.label})`}
                    className={`sb-roster-chip${isCurrent ? ' is-active' : ''}`}
                    style={{ '--chip-rarity': itemPres.color } as CSSProperties}
                    disabled={busy}
                    onMouseEnter={() => sfxHover()}
                    onClick={() => selectHero(i, i >= safeIndex ? 'next' : 'prev', true)}
                  >
                    <span className="sb-chip-avatar">
                      <img
                        src={card.image}
                        srcSet={card.srcSet}
                        sizes="40px"
                        loading="lazy"
                        alt=""
                        onError={(e) => applyImageFallback(e.currentTarget)}
                      />
                    </span>
                    <span className="sb-chip-name">{card.name}</span>
                    <i className="sb-chip-dot" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="sb-arrow-btn"
              aria-label="Prossimo personaggio nel banner"
              disabled={busy || featured.length < 2}
              onMouseEnter={() => sfxHover()}
              onClick={() => selectHero(safeIndex + 1, 'next', true)}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
          </div>

          <div className="sb-dock-meta">
            <span className="sb-dock-counter" aria-live="polite">
              {safeIndex + 1} / {featured.length}
            </span>
            {featured.length > 1 && (
              <button
                type="button"
                className="sb-tour-btn"
                aria-pressed={rotationPaused}
                onClick={() => setRotationPaused((p) => !p)}
              >
                {rotationPaused ? 'Riprendi' : 'Pausa'}
              </button>
            )}
          </div>
        </div>

        {/* Bottom Row of Command Bar: Pity Progress + Pull Buttons */}
        <div className="sb-console-bar">
          <div className="sb-console-info">
            <div className="sb-console-title-row">
              <strong>Dieci incontri. Una certezza.</strong>
              <span className="sb-console-balance">
                {!canSummon
                  ? 'Salvataggio non disponibile'
                  : fragments < singleCost
                    ? 'Fragment insufficienti'
                    : `${new Intl.NumberFormat('it-IT').format(fragments)} Fragment`}
                {resonanceDust > 0 ? ` · ${resonanceDust} Polvere` : ''}
              </span>
            </div>

            {pity && (
              <div className="sb-pity-bars" aria-label="Avanzamento garanzie evocazione">
                <div className="sb-pity-meter">
                  <div className="sb-pity-meter-top">
                    <span>Garanzia Epico+</span>
                    <strong>{pity.epicOrHigher}/{EPIC_PITY_THRESHOLD}</strong>
                  </div>
                  <div className="sb-pity-track">
                    <span className="sb-pity-fill" style={{ '--pity-pct': `${epicPct}%` } as CSSProperties} />
                  </div>
                </div>
                <div className="sb-pity-meter">
                  <div className="sb-pity-meter-top">
                    <span>Garanzia Mitico+</span>
                    <strong>{pity.mythicOrHigher}/{MYTHIC_PITY_THRESHOLD}</strong>
                  </div>
                  <div className="sb-pity-track">
                    <span className="sb-pity-fill is-mythic" style={{ '--pity-pct': `${mythicPct}%` } as CSSProperties} />
                  </div>
                </div>
              </div>
            )}
            {message && <p className="sb-console-error" role="alert">{message}</p>}
          </div>

          <div className="rs-pull-buttons sb-pull-group">
            <PullActionButton
              secondary
              disabled={busy || !canSummon || fragments < singleCost}
              onClick={(button) => onSummon(1, button)}
            >
              <span>
                Evoca ×1
                <small><Glyph name="gem" size={13} /> {singleCost} Fragment</small>
              </span>
            </PullActionButton>
            <PullActionButton
              disabled={busy || !canSummon || fragments < tenCost}
              onClick={(button) => onSummon(10, button)}
            >
              <Glyph name="star" size={22} />
              <span>
                Evoca ×10
                <small><Glyph name="gem" size={13} /> {tenCost} Fragment</small>
              </span>
            </PullActionButton>
          </div>
        </div>
      </div>

      {/* 6. Floating Scenic Drawer Modal for Rates or Full Banner Roster */}
      {openDrawer && (
        <div
          className="sb-overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={openDrawer === 'rates' ? 'Probabilità e garanzie evocazione' : 'Catalogo personaggi del banner'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenDrawer(null);
          }}
        >
          <div className="sb-overlay-sheet">
            <header className="sb-overlay-head">
              <div>
                <span>{openDrawer === 'rates' ? 'Trasparenza Banner' : 'Catalogo Evocazione'}</span>
                <h2>{openDrawer === 'rates' ? 'Probabilità e garanzie' : 'Tutti i personaggi evocabili'}</h2>
              </div>
              <button
                type="button"
                className="sb-overlay-close"
                aria-label="Chiudi pannello"
                onClick={() => setOpenDrawer(null)}
              >
                <Glyph name="close" size={18} />
              </button>
            </header>

            <div className="sb-overlay-content">
              {openDrawer === 'rates' ? (
                <div className="sb-rates-sheet">
                  <div className="sb-rates-grid">
                    {rates.map((rate) => (
                      <div key={rate.name} className="sb-rate-row">
                        <span>{rate.name.replace('-', ' ')}</span>
                        <strong>
                          {rate.percentage.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%
                          {typeof rate.tenPullPercentage === 'number'
                            ? ` · 10ª: ${rate.tenPullPercentage.toLocaleString('it-IT', { maximumFractionDigits: 2 })}%`
                            : ''}
                        </strong>
                      </div>
                    ))}
                  </div>
                  <p className="sb-rates-note">
                    Pesi normalizzati per le singole evocazioni e le prime nove di ×10. La 10ª carta di ×10 è garantita Rara o superiore con i pesi canonici. Garanzia trasparente: Epico+ ogni {EPIC_PITY_THRESHOLD} evocazioni e Mitico+ ogni {MYTHIC_PITY_THRESHOLD} evocazioni. Ogni rarità alta attiva un evento scenico dedicato: Eclissi Solare (Leggendario), Frattura Esotica (Esotico), Cataclisma Mitico (Mitico) e Anomalia Celeste (Segreto).
                  </p>
                  {onOpenBackup && (
                    <button type="button" className="rs-footer-link" onClick={onOpenBackup}>
                      Gestisci il salvataggio
                    </button>
                  )}
                </div>
              ) : (
                <BannerCharacters defaultOpen />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
