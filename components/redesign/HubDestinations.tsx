'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
  type KeyboardEvent,
  type TouchEvent,
  type WheelEvent,
} from 'react';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import { publicMediaUrl } from '@/lib/battle2d-cdn';
import { Glyph } from './RisonanzaUI';
import { CardAura } from './CardAura';
import type { Portrait, RisonanzaProps } from './Risonanza';
import './hub-destinations.css';

const LAST_SECTION_KEY = 'cga:lastHubSection';

export type HubSectionId = 'battle' | 'summon' | 'gallery' | 'collection';

export interface HubSectionMeta {
  id: HubSectionId;
  title: string;
  icon: 'sword' | 'star' | 'cards' | 'gem';
  art: string;
  hoverVideo: string;
  alt: string;
}

export const HUB_SECTIONS: readonly HubSectionMeta[] = [
  { id: 'battle', title: 'Combatti', icon: 'sword', art: '/images/hub/battle.webp', hoverVideo: '/images/hub/battle-hover.mp4', alt: '' },
  { id: 'summon', title: 'Evoca', icon: 'star', art: '/images/hub/summon.webp', hoverVideo: '/images/hub/summon-hover.mp4', alt: '' },
  { id: 'gallery', title: 'Galleria', icon: 'cards', art: '/images/hub/gallery.webp', hoverVideo: '/images/hub/gallery-hover.mp4', alt: '' },
  { id: 'collection', title: 'Collezione', icon: 'gem', art: '/images/hub/collection.webp', hoverVideo: '/images/hub/collection-hover.mp4', alt: '' },
] as const;

type Props = Pick<
  RisonanzaProps,
  'onNavigate' | 'onScreen' | 'ownedCount' | 'catalogCount' | 'playerLevel' | 'fighterName' | 'fragments' | 'resonanceDust' | 'singleCost' | 'tenCost' | 'owned'
>;

function readLastSection(): HubSectionId | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_SECTION_KEY);
    if (raw === 'battle' || raw === 'summon' || raw === 'gallery' || raw === 'collection') return raw;
  } catch {
    // sessionStorage può essere indisponibile in contesti privati
  }
  return null;
}

function writeLastSection(id: HubSectionId): void {
  try {
    window.sessionStorage.setItem(LAST_SECTION_KEY, id);
  } catch {
    // ignora errori di storage
  }
}

function relativeSlot(index: number, activeIndex: number, count: number): 'center' | 'prev' | 'next' | 'far' {
  const diff = (index - activeIndex + count) % count;
  if (diff === 0) return 'center';
  if (diff === 1) return 'next';
  if (diff === count - 1) return 'prev';
  return 'far';
}

export default function HubDestinations({
  onNavigate,
  onScreen,
  ownedCount,
  catalogCount,
  playerLevel,
  fighterName,
  fragments,
  resonanceDust,
  singleCost,
  tenCost,
  owned,
}: Props) {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [navDirection, setNavDirection] = useState<'next' | 'prev'>('next');
  const [entering, setEntering] = useState<HubSectionId | null>(null);
  const [playingVideos, setPlayingVideos] = useState<Partial<Record<HubSectionId, boolean>>>({});
  const [pending, startTransition] = useTransition();
  const deck = useRef<HTMLElement>(null);
  const timer = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const videoRefs = useRef<Partial<Record<HubSectionId, HTMLVideoElement | null>>>({});
  const rafRefs = useRef<Partial<Record<HubSectionId, number>>>({});
  const resetTimersRef = useRef<Partial<Record<HubSectionId, number>>>({});
  const playGenRef = useRef<Record<HubSectionId, number>>({
    battle: 0,
    summon: 0,
    gallery: 0,
    collection: 0,
  });

  const activeSection = HUB_SECTIONS[activeIndex] ?? HUB_SECTIONS[0];

  const stopCardVideo = useCallback((id: HubSectionId) => {
    playGenRef.current[id] += 1;
    const existingRaf = rafRefs.current[id];
    if (existingRaf !== undefined) {
      window.cancelAnimationFrame(existingRaf);
      delete rafRefs.current[id];
    }
    setPlayingVideos((cur) => {
      if (!cur[id]) return cur;
      const next = { ...cur };
      delete next[id];
      return next;
    });
    const video = videoRefs.current[id];
    if (video) {
      video.pause();
      resetTimersRef.current[id] = window.setTimeout(() => {
        delete resetTimersRef.current[id];
        if (video.readyState >= 1) {
          try {
            video.currentTime = 0;
          } catch {
            // ignora
          }
        }
        video.playbackRate = 1.0;
      }, 260);
    }
  }, []);

  const startCardVideo = useCallback((id: HubSectionId) => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pendingReset = resetTimersRef.current[id];
    if (pendingReset !== undefined) {
      window.clearTimeout(pendingReset);
      delete resetTimersRef.current[id];
    }
    const existingRaf = rafRefs.current[id];
    if (existingRaf !== undefined) {
      window.cancelAnimationFrame(existingRaf);
      delete rafRefs.current[id];
    }

    const gen = ++playGenRef.current[id];
    const video = videoRefs.current[id];
    if (!video) return;

    if (video.error) {
      video.load();
    }
    if (video.readyState >= 1) {
      try {
        video.currentTime = 0;
      } catch {
        // ignora se lo stream non è ancora seekable
      }
    }
    video.playbackRate = 1.0;

    const beginCurve = () => {
      if (playGenRef.current[id] !== gen) return;
      setPlayingVideos((cur) => (cur[id] ? cur : { ...cur, [id]: true }));
      let startedAt: number | null = null;
      const tick = (now: number) => {
        if (playGenRef.current[id] !== gen) {
          delete rafRefs.current[id];
          return;
        }
        if (startedAt === null) {
          if (video.readyState < 2 || video.paused) {
            rafRefs.current[id] = window.requestAnimationFrame(tick);
            return;
          }
          startedAt = now;
        }
        const elapsed = now - startedAt;
        if (elapsed < 1200) {
          video.playbackRate = 1.0;
        } else if (elapsed < 2600) {
          const t = (elapsed - 1200) / 1400;
          const ease = 1 - Math.pow(1 - t, 3);
          video.playbackRate = Math.max(0.25, 1.0 - 0.75 * ease);
        } else {
          video.pause();
          delete rafRefs.current[id];
          return;
        }
        if (video.ended) {
          video.pause();
          delete rafRefs.current[id];
          return;
        }
        rafRefs.current[id] = window.requestAnimationFrame(tick);
      };
      rafRefs.current[id] = window.requestAnimationFrame(tick);
    };

    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      void playPromise.then(beginCurve).catch(() => {
        if (playGenRef.current[id] !== gen) return;
        video.load();
        void video.play().then(beginCurve).catch(() => {});
      });
    } else {
      beginCurve();
    }
  }, []);

  // Ripristina l'ultima sezione visitata come card attiva
  useEffect(() => {
    const last = readLastSection();
    if (!last) return;
    const idx = HUB_SECTIONS.findIndex((s) => s.id === last);
    if (idx >= 0) setActiveIndex(idx);
    const card = deck.current?.querySelector<HTMLButtonElement>(`.hub-${last}`);
    if (!card) return;
    card.dataset.returned = 'true';
    const timeout = window.setTimeout(() => {
      delete card.dataset.returned;
    }, 850);
    return () => window.clearTimeout(timeout);
  }, []);

  // Avvia automaticamente l'animazione video della destinazione in primo piano
  useEffect(() => {
    const currentId = activeSection.id;
    for (const section of HUB_SECTIONS) {
      if (section.id !== currentId) {
        stopCardVideo(section.id);
      }
    }
    const kickoff = window.setTimeout(() => {
      startCardVideo(currentId);
    }, 110);
    return () => window.clearTimeout(kickoff);
  }, [activeSection.id, startCardVideo, stopCardVideo]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      for (const rafId of Object.values(rafRefs.current)) {
        if (rafId !== undefined) window.cancelAnimationFrame(rafId);
      }
      rafRefs.current = {};
      for (const resetId of Object.values(resetTimersRef.current)) {
        if (resetId !== undefined) window.clearTimeout(resetId);
      }
      resetTimersRef.current = {};
    },
    [],
  );

  const selectIndex = useCallback(
    (nextIndex: number, dir?: 'next' | 'prev') => {
      const count = HUB_SECTIONS.length;
      const wrapped = ((nextIndex % count) + count) % count;
      if (wrapped === activeIndex) return;
      const autoDir = dir ?? ((wrapped - activeIndex + count) % count <= count / 2 ? 'next' : 'prev');
      setNavDirection(autoDir);
      setActiveIndex(wrapped);
      sfxHover();
    },
    [activeIndex],
  );

  const stepCarousel = useCallback(
    (delta: 1 | -1) => {
      selectIndex(activeIndex + delta, delta > 0 ? 'next' : 'prev');
    },
    [activeIndex, selectIndex],
  );

  function enter(id: HubSectionId) {
    if (timer.current !== null || pending) return;
    sfxConfirm();
    writeLastSection(id);
    const navigate = () =>
      startTransition(() => {
        if (id === 'summon') onScreen('summon');
        else onNavigate(id);
        setEntering(null);
      });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate();
      return;
    }
    setEntering(id);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      navigate();
    }, 180);
  }

  const handleWheel = (e: WheelEvent<HTMLElement>) => {
    const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominant) < 16) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 260) return;
    wheelLockRef.current = now;
    stepCarousel(dominant > 0 ? 1 : -1);
  };

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      stepCarousel(dx < 0 ? 1 : -1);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepCarousel(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepCarousel(-1);
    }
  };

  const progress = catalogCount ? Math.min(100, (ownedCount / catalogCount) * 100) : 0;
  const summonBadge =
    fragments >= tenCost
      ? 'Pronto ×10'
      : fragments >= singleCost
        ? 'Pronto ×1'
        : `${new Intl.NumberFormat('it-IT').format(fragments)} FF`;

  const sectionDetails: Record<HubSectionId, { kicker: string; badge: string; detail: string; cta: string }> = {
    battle: {
      kicker: 'Singolo · Multiplayer · Modalità',
      badge: `Lv. ${playerLevel}`,
      detail: 'Avventura, Duelli 1v1 Online, Storia ed Eventi',
      cta: 'Entra in arena',
    },
    summon: {
      kicker: 'Altare della Risonanza',
      badge: summonBadge,
      detail: 'Evoca nuovi Amici · Pietà trasparente',
      cta: 'Apri Altare',
    },
    gallery: {
      kicker: 'Archivio Illustrato',
      badge: `${catalogCount} Amici`,
      detail: 'Esplora carte, passive e sinergie',
      cta: 'Esplora Galleria',
    },
    collection: {
      kicker: 'La tua Compagnia',
      badge: `${ownedCount}/${catalogCount}`,
      detail: `${ownedCount} di ${catalogCount} Amici raccolti`,
      cta: 'Apri Collezione',
    },
  };

  const miniOwned: Portrait[] = owned.slice(0, 3);

  return (
    <section
      aria-labelledby="hub-heading"
      className="hub-lobby"
      onKeyDown={handleKeyDown}
    >
      {/* Dettagli atmosferici: ombre silhouette di sprite reali sullo sfondo dell'Hub */}
      <div className="hub-bg-silhouettes" aria-hidden="true">
        <img
          src="/images/silhouettes/michele-ss3.png"
          alt=""
          className="hub-bg-silhouette is-left"
          draggable={false}
        />
        <img
          src="/images/silhouettes/ugo-stance.png"
          alt=""
          className="hub-bg-silhouette is-right-back"
          draggable={false}
        />
        <img
          src="/images/silhouettes/cesarini-stance.png"
          alt=""
          className="hub-bg-silhouette is-right"
          draggable={false}
        />
      </div>

      <div className="hub-heading">
        <div className="hub-heading-copy">
          <h1 id="hub-heading">
            {fighterName ? (
              <>
                Bentornato in arena, <span className="hub-fighter-name">{fighterName}</span>
              </>
            ) : (
              'Il rifugio degli Amici'
            )}
          </h1>
          <p className="hub-subtitle">
            Scorri o scegli una destinazione — ogni tappa si anima in primo piano.
          </p>
        </div>
        <div className="hub-status-strip" aria-label="Riepilogo salvataggio">
          <span className="hub-stat-pill">
            <Glyph name="sword" size={14} />
            <strong>Lv. {playerLevel}</strong>
          </span>
          <span className="hub-stat-pill">
            <Glyph name="cards" size={14} />
            <strong>
              {ownedCount}/{catalogCount}
            </strong>
            <span>Amici</span>
          </span>
          {typeof resonanceDust === 'number' && resonanceDust > 0 && (
            <span className="hub-stat-pill hub-stat-pill-dust">
              <Glyph name="star" size={14} />
              <strong>{resonanceDust}</strong>
              <span>Polvere</span>
            </span>
          )}
        </div>
      </div>

      {/* Animated Landscape Showcase Carousel: 1 focal stage + visible peeking neighbors */}
      <nav
        ref={deck}
        aria-label="Scegli una sezione"
        className="hub-deck hub-carousel"
        data-active-section={activeSection.id}
        data-direction={navDirection}
        data-entering={entering || undefined}
        aria-busy={!!entering || pending}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="hub-stage-viewport">
          <button
            type="button"
            className="hub-stage-nav is-prev"
            aria-label="Destinazione precedente"
            onClick={() => stepCarousel(-1)}
          >
            <span aria-hidden="true">‹</span>
          </button>

          <div className="hub-stage-track">
            {HUB_SECTIONS.map(({ id, title, icon, art, hoverVideo, alt }, index) => {
              const info = sectionDetails[id];
              const slot = relativeSlot(index, activeIndex, HUB_SECTIONS.length);
              const isActive = slot === 'center';
              return (
                <button
                  key={id}
                  type="button"
                  className={`hub-card hub-${id}`}
                  data-section={id}
                  data-slot={slot}
                  data-active={isActive ? 'true' : undefined}
                  data-selected={entering === id || undefined}
                  aria-current={isActive ? 'true' : undefined}
                  tabIndex={slot === 'far' ? -1 : 0}
                  onClick={() => {
                    if (isActive) {
                      enter(id);
                    } else {
                      selectIndex(index, slot === 'next' ? 'next' : 'prev');
                    }
                  }}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse' && isActive) {
                      startCardVideo(id);
                    }
                  }}
                >
                  <img className="hub-art" src={art} alt={alt} />
                  <video
                    ref={(el) => {
                      videoRefs.current[id] = el;
                    }}
                    className="hub-art hub-art-video"
                    data-playing={playingVideos[id] ? 'true' : undefined}
                    src={publicMediaUrl(hoverVideo)}
                    poster={art}
                    muted
                    playsInline
                    preload="auto"
                    aria-hidden="true"
                  />
                  <div className="hub-card-top">
                    <span className="hub-emblem">
                      <Glyph name={icon} size={18} />
                    </span>
                    <span className="hub-live-badge">{info.badge}</span>
                  </div>

                  <div className="hub-card-body">
                    <span className="hub-caption">
                      <em className="hub-kicker">{info.kicker}</em>
                      <strong>{title}</strong>
                      <small>{info.detail}</small>
                    </span>

                    {id === 'collection' && isActive && (
                      <div className="hub-collection-meta">
                        <div
                          className="hub-progress"
                          role="progressbar"
                          aria-label="Completamento collezione"
                          aria-valuenow={ownedCount}
                          aria-valuemin={0}
                          aria-valuemax={catalogCount}
                        >
                          <span style={{ '--progress': `${progress}%` } as CSSProperties} />
                        </div>
                        {miniOwned.length > 0 && (
                          <div className="hub-mini-portraits" aria-hidden="true">
                            {miniOwned.map((card) => (
                              <span className="hub-mini-portrait" key={card.name}>
                                <img src={card.image} srcSet={card.srcSet} sizes="26px" loading="lazy" alt="" />
                                <CardAura card={card} quiet />
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {isActive ? (
                      <span className="hub-primary-cta" aria-hidden="true">
                        <Glyph name={icon} size={16} />
                        <span>{info.cta}</span>
                        <Glyph name="arrow" size={16} />
                      </span>
                    ) : (
                      <span className="hub-peek-hint" aria-hidden="true">
                        Tocca per selezionare
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="hub-stage-nav is-next"
            aria-label="Destinazione successiva"
            onClick={() => stepCarousel(1)}
          >
            <span aria-hidden="true">›</span>
          </button>
        </div>

        {/* Always-visible Compass Dock showing every destination at a glance */}
        <div className="hub-compass-dock" role="tablist" aria-label="Tutte le destinazioni">
          {HUB_SECTIONS.map(({ id, title, icon }, index) => {
            const isActive = index === activeIndex;
            const info = sectionDetails[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`hub-dock-pill hub-dock-${id}${isActive ? ' is-active' : ''}`}
                data-dock-section={id}
                onClick={() => {
                  if (isActive) enter(id);
                  else selectIndex(index);
                }}
              >
                <span className="hub-dock-icon" aria-hidden="true">
                  <Glyph name={icon} size={15} />
                </span>
                <span className="hub-dock-copy">
                  <strong>{title}</strong>
                  <small>{info.badge}</small>
                </span>
              </button>
            );
          })}
          <span className="hub-dock-counter" aria-hidden="true">
            {activeIndex + 1} / {HUB_SECTIONS.length}
          </span>
        </div>
      </nav>
    </section>
  );
}
