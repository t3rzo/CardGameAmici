'use client';

import { useEffect, useRef, useState, useTransition, type CSSProperties, type PointerEvent } from 'react';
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
  hoverArt: string;
  alt: string;
}

export const HUB_SECTIONS: readonly HubSectionMeta[] = [
  { id: 'battle', title: 'Combatti', icon: 'sword', art: '/images/hub/battle.webp', hoverArt: '/images/hub/battle-hover.webp', alt: '' },
  { id: 'summon', title: 'Evoca', icon: 'star', art: '/images/hub/summon.webp', hoverArt: '/images/hub/summon-hover.webp', alt: '' },
  { id: 'gallery', title: 'Galleria', icon: 'cards', art: '/images/hub/gallery.webp', hoverArt: '/images/hub/gallery-hover.webp', alt: '' },
  { id: 'collection', title: 'Collezione', icon: 'gem', art: '/images/hub/collection.webp', hoverArt: '/images/hub/collection-hover.webp', alt: '' },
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
  const [activeAnim, setActiveAnim] = useState<Partial<Record<HubSectionId, string>>>({});
  const [pending, startTransition] = useTransition();
  const deck = useRef<HTMLElement>(null);
  const timer = useRef<number | null>(null);
  const hoverBlobsRef = useRef<Partial<Record<HubSectionId, Blob>>>({});
  const objectUrlsRef = useRef<Partial<Record<HubSectionId, string>>>({});
  const hoverSeqRef = useRef(0);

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

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    for (const { id, hoverArt } of HUB_SECTIONS) {
      fetch(hoverArt)
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (!cancelled && blob) hoverBlobsRef.current[id] = blob;
        })
        .catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      for (const url of Object.values(objectUrlsRef.current)) {
        if (url) URL.revokeObjectURL(url);
      }
      objectUrlsRef.current = {};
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

  function startCardAnim(id: HubSectionId, hoverArt: string) {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const prevUrl = objectUrlsRef.current[id];
    if (prevUrl) {
      URL.revokeObjectURL(prevUrl);
      delete objectUrlsRef.current[id];
    }
    const blob = hoverBlobsRef.current[id];
    if (blob) {
      const nextUrl = URL.createObjectURL(blob);
      objectUrlsRef.current[id] = nextUrl;
      setActiveAnim((cur) => ({ ...cur, [id]: nextUrl }));
    } else {
      hoverSeqRef.current += 1;
      setActiveAnim((cur) => ({ ...cur, [id]: `${hoverArt}?r=${hoverSeqRef.current}` }));
    }
  }

  function stopCardAnim(id: HubSectionId) {
    const prevUrl = objectUrlsRef.current[id];
    setActiveAnim((cur) => {
      if (!cur[id]) return cur;
      const next = { ...cur };
      delete next[id];
      return next;
    });
    if (prevUrl) {
      window.setTimeout(() => {
        URL.revokeObjectURL(prevUrl);
        if (objectUrlsRef.current[id] === prevUrl) delete objectUrlsRef.current[id];
      }, 150);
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
        {HUB_SECTIONS.map(({ id, title, icon, art, hoverArt, alt }) => {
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
                if (e.pointerType === 'mouse') startCardAnim(id, hoverArt);
              }}
              onPointerLeave={() => stopCardAnim(id)}
              onFocus={() => startCardAnim(id, hoverArt)}
              onBlur={() => stopCardAnim(id)}
            >
              <img className="hub-art" src={art} alt={alt} />
              {activeAnim[id] && (
                <img className="hub-art hub-art-anim" src={activeAnim[id]} alt="" aria-hidden="true" />
              )}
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
