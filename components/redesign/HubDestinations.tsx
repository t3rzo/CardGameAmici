'use client';

import { useEffect, useRef, useState, useTransition, type CSSProperties } from 'react';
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
  'onNavigate' | 'onScreen' | 'ownedCount' | 'catalogCount' | 'playerLevel' | 'fragments' | 'resonanceDust' | 'singleCost' | 'tenCost' | 'owned'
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

export default function HubDestinations({
  onNavigate,
  onScreen,
  ownedCount,
  catalogCount,
  playerLevel,
  fragments,
  resonanceDust,
  singleCost,
  tenCost,
  owned,
}: Props) {
  const [entering, setEntering] = useState<HubSectionId | null>(null);
  const [playingVideos, setPlayingVideos] = useState<Partial<Record<HubSectionId, boolean>>>({});
  const [pending, startTransition] = useTransition();
  const deck = useRef<HTMLElement>(null);
  const timer = useRef<number | null>(null);
  const videoRefs = useRef<Partial<Record<HubSectionId, HTMLVideoElement | null>>>({});
  const rafRefs = useRef<Partial<Record<HubSectionId, number>>>({});
  const resetTimersRef = useRef<Partial<Record<HubSectionId, number>>>({});

  useEffect(() => {
    const last = readLastSection();
    if (!last) return;
    const card = deck.current?.querySelector<HTMLButtonElement>(`.hub-${last}`);
    if (!card) return;
    card.dataset.returned = 'true';
    const timeout = window.setTimeout(() => {
      delete card.dataset.returned;
    }, 850);
    return () => window.clearTimeout(timeout);
  }, []);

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

  function enter(id: HubSectionId) {
    if (timer.current !== null || pending) return;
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

  const progress = catalogCount ? Math.min(100, (ownedCount / catalogCount) * 100) : 0;
  const summonBadge =
    fragments >= tenCost
      ? 'Pronto ×10'
      : fragments >= singleCost
        ? 'Pronto ×1'
        : `${new Intl.NumberFormat('it-IT').format(fragments)} FF`;

  const sectionDetails: Record<HubSectionId, { kicker: string; badge: string; detail: string; cta?: string }> = {
    battle: {
      kicker: 'Arena 2D · Turni solo passive',
      badge: `Lv. ${playerLevel}`,
      detail: 'Foresta, Città, Sfida del Giorno e Arena Fantasma',
      cta: 'Entra in arena',
    },
    summon: {
      kicker: 'Altare della Risonanza',
      badge: summonBadge,
      detail: 'Evoca nuovi Amici · Pietà trasparente',
    },
    gallery: {
      kicker: 'Archivio Illustrato',
      badge: `${catalogCount} Amici`,
      detail: 'Esplora carte, passive e sinergie',
    },
    collection: {
      kicker: 'La tua Compagnia',
      badge: `${ownedCount}/${catalogCount}`,
      detail: `${ownedCount} di ${catalogCount} Amici raccolti`,
    },
  };

  const miniOwned: Portrait[] = owned.slice(0, 3);

  function startCardVideo(id: HubSectionId) {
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

    setPlayingVideos((cur) => (cur[id] ? cur : { ...cur, [id]: true }));
    const video = videoRefs.current[id];
    if (!video) return;

    video.currentTime = 0;
    video.playbackRate = 1.0;
    void video.play().catch(() => {});

    const startedAt = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startedAt;
      if (elapsed < 1000) {
        video.playbackRate = 1.0;
      } else if (elapsed < 2150) {
        const t = (elapsed - 1000) / 1150;
        const ease = 1 - Math.pow(1 - t, 3);
        video.playbackRate = Math.max(0.15, 1.0 - 0.85 * ease);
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
  }

  function stopCardVideo(id: HubSectionId) {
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
        video.currentTime = 0;
        video.playbackRate = 1.0;
      }, 260);
    }
  }

  return (
    <section aria-labelledby="hub-heading" className="hub-lobby">
      <div className="hub-heading">
        <div className="hub-heading-copy">
          <h1 id="hub-heading">Il rifugio degli Amici</h1>
          <p className="hub-subtitle">Scegli la tua prossima mossa. Ogni Amico porta le sue passive automatiche.</p>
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

      <nav
        ref={deck}
        aria-label="Scegli una sezione"
        className="hub-deck"
        data-entering={entering || undefined}
        aria-busy={!!entering || pending}
      >
        {HUB_SECTIONS.map(({ id, title, icon, art, hoverVideo, alt }) => {
          const info = sectionDetails[id];
          return (
            <button
              key={id}
              type="button"
              className={`hub-card hub-${id}`}
              data-section={id}
              data-selected={entering === id || undefined}
              onClick={() => enter(id)}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') startCardVideo(id);
              }}
              onPointerLeave={() => stopCardVideo(id)}
              onFocus={() => startCardVideo(id)}
              onBlur={() => stopCardVideo(id)}
            >
              <img className="hub-art" src={art} alt={alt} />
              <video
                ref={(el) => {
                  videoRefs.current[id] = el;
                }}
                className="hub-art hub-art-video"
                data-playing={playingVideos[id] ? 'true' : undefined}
                src={hoverVideo}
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

                {info.cta && (
                  <span className="hub-primary-cta" aria-hidden="true">
                    <Glyph name="sword" size={16} />
                    <span>{info.cta}</span>
                    <Glyph name="arrow" size={16} />
                  </span>
                )}

                {id === 'collection' && (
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
              </div>

              <span className="hub-arrow" aria-hidden="true">
                <Glyph name="arrow" size={16} />
              </span>
            </button>
          );
        })}
      </nav>
    </section>
  );
}
