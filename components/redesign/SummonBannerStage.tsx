'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type TouchEvent,
} from 'react';
import type { Portrait } from './Risonanza';
import { Glyph } from './RisonanzaUI';
import { CardAura } from './CardAura';
import SafeImg, { applyImageFallback } from '../SafeImg';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { characterSkillKit, type CharacterActiveMove, type SkillVfxKind } from '@/lib/data/character-skills';
import { cardByName } from '@/lib/data/cards';
import { getGlobalSummonSfx } from '@/lib/audio/summon-sfx';
import { sfxHover } from '@/lib/audio/global-sfx';
import './summon-banner.css';

interface MapBackdropMeta {
  mapImage: string;
  realm: string;
  subtitle: string;
  accent: string;
}

const HERO_MAP_BACKDROPS: Readonly<Record<string, MapBackdropMeta>> = {
  'Michele e Stepan': {
    mapImage: '/images/battle-maps/torre-boss.png',
    realm: 'Torre del Cazzeggio',
    subtitle: 'Dimora 11m55 · Portale Mitico',
    accent: '#f5b841',
  },
  'Ugo e Cesarini': {
    mapImage: '/images/battle-maps/lungomare-boss.png',
    realm: 'Lungomare del Parthenopeo',
    subtitle: 'Dominio Jackpot · Alta Tensione',
    accent: '#34d399',
  },
  'Umberto Cesarini': {
    mapImage: '/images/battle-maps/trono-boss.png',
    realm: 'Trono dell’Ammiraglio',
    subtitle: 'Altare Celeste · Tekken God',
    accent: '#f59e0b',
  },
  'Antonio e Stepan': {
    mapImage: '/images/battle-maps/citta-boss.png',
    realm: 'Città di Napoli',
    subtitle: 'Crocevia dell’Alleanza · Mitico',
    accent: '#ef4444',
  },
  'Bruno Silvati': {
    mapImage: '/images/battle-maps/foresta-boss.png',
    realm: 'Foresta di Marzabot',
    subtitle: 'Santuario Immobile · Custode',
    accent: '#60a5fa',
  },
  'Il Trio Tarallo': {
    mapImage: '/images/battle-maps/trono-normal.png',
    realm: 'Allineamento Astrale',
    subtitle: 'Tre Colonne · Segreto',
    accent: '#fbbf24',
  },
  'Michele e Cesarini': {
    mapImage: '/images/battle-maps/citta-normal.png',
    realm: 'Rete Neurale · Night City',
    subtitle: 'System Override · Segreto',
    accent: '#22d3ee',
  },
  'Bruno e Stepan': {
    mapImage: '/images/battle-maps/foresta-normal.png',
    realm: 'Sentiero del Ferro',
    subtitle: 'Ghiaccio e Sudore · Esotico',
    accent: '#f472b6',
  },
};

const DEFAULT_MAP_BACKDROP: MapBackdropMeta = {
  mapImage: '/images/battle-maps/torre-normal.png',
  realm: 'Altare della Risonanza',
  subtitle: 'Catalogo Permanente',
  accent: '#f3c15b',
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

export interface SummonBannerStageProps {
  featured: Portrait[];
  busy: boolean;
}

export default function SummonBannerStage({ featured, busy }: SummonBannerStageProps) {
  const [selected, setSelected] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const [rotationPaused, setRotationPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [stageVisible, setStageVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [showClip, setShowClip] = useState(false);
  const [activeMove, setActiveMove] = useState<ActiveShowcaseMove | null>(null);

  const stageRef = useRef<HTMLElement>(null);
  const moveSeqRef = useRef(0);
  const moveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoBeatRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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
    if (!kit || reducedMotion || rotationPaused || !stageVisible || !pageVisible || busy || showClip) return;
    autoBeatRef.current = setTimeout(() => {
      triggerMoveShowcase('signature', { silent: true, pauseRotation: false });
    }, 2400);
    return () => {
      if (autoBeatRef.current) {
        clearTimeout(autoBeatRef.current);
        autoBeatRef.current = null;
      }
    };
  }, [safeIndex, kit, reducedMotion, rotationPaused, stageVisible, pageVisible, busy, showClip, triggerMoveShowcase]);

  // Auto-advance banner tour every 7.4s when unpaused
  useEffect(() => {
    if (featured.length < 2 || rotationPaused || reducedMotion || !stageVisible || !pageVisible || busy || showClip) return;
    const id = window.setTimeout(() => {
      selectHero(safeIndex + 1, 'next', false);
    }, 7400);
    return () => window.clearTimeout(id);
  }, [safeIndex, featured.length, rotationPaused, reducedMotion, stageVisible, pageVisible, busy, showClip, selectHero]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (busy) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectHero(safeIndex + 1, 'next', true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectHero(safeIndex - 1, 'prev', true);
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || busy) return;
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

  return (
    <section
      ref={stageRef}
      className={`sb-stage${activeMove ? ' is-showcasing' : ''}${activeMove?.tier === 'ultimate' ? ' is-ultimate' : ''}`}
      data-testid="summon-banner-stage"
      data-dir={direction}
      data-vfx={activeMove?.move.vfx ?? 'idle'}
      data-rarity={portrait.rarity}
      style={{
        '--sb-accent': accentColor,
        '--sb-rarity': presentation.color,
      } as CSSProperties}
      aria-roledescription="carosello banner"
      aria-label="Banner evocazioni animato con mappa e anteprima mosse"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* 1. Living RPG World Map Backdrop */}
      <div className="sb-map-backdrop" aria-hidden="true">
        <img
          key={backdrop.mapImage}
          src={backdrop.mapImage}
          alt=""
          className="sb-map-img"
        />
        <div className="sb-map-vignette" />
        <div className="sb-map-sunshafts" />
        <div className="sb-map-embers">
          <i /><i /><i /><i /><i /><i /><i /><i />
        </div>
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

      {/* 3. Top Header Bar inside Banner: World Map Stamp + Rarity Crest */}
      <div className="sb-top-row">
        <div className="sb-map-stamp" data-testid="summon-map-stamp">
          <span className="sb-compass-dot" aria-hidden="true">✦</span>
          <div>
            <strong>{backdrop.realm}</strong>
            <small>{backdrop.subtitle}</small>
          </div>
        </div>
        <div className="sb-rarity-crest">
          <Glyph name="star" size={14} />
          <span>{presentation.label}</span>
          <em>Vetrina Banner</em>
        </div>
      </div>

      {/* 4. Main Split Arena: Left Hero Info & Move Showcase · Right Living Character Stage */}
      <div className="sb-arena-grid">
        <div key={portrait.name} className="sb-hero-panel">
          <span className="sb-kicker">
            <i aria-hidden="true" />
            Catalogo permanente · Probabilità invariate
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

          {/* Interactive Move Showcase Controls */}
          {kit && (
            <div className="sb-move-showcase" data-testid="summon-move-showcase">
              <div className="sb-move-showcase-head">
                <span>Anteprima mosse sul banner</span>
                <small>Tocca una mossa per vederla animata</small>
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

        {/* Right: Animated Character on the Map Pedestal */}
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
                  sizes="(max-width: 800px) 44vw, 320px"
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

          {/* Live Move Callout Ribbon */}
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

      {/* 5. Bottom Animated Hero Dock */}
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
                      sizes="44px"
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
          {featured.length > 1 && !reducedMotion && (
            <button
              type="button"
              className="sb-tour-btn"
              aria-pressed={rotationPaused}
              onClick={() => setRotationPaused((p) => !p)}
            >
              {rotationPaused ? '▶ Riprendi' : '❚❚ Pausa'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
