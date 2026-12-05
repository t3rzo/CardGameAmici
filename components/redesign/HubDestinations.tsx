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
  alt: string;
}

export const HUB_SECTIONS: readonly HubSectionMeta[] = [
  { id: 'battle', title: 'Combatti', icon: 'sword', art: '/images/hub/battle.webp', alt: '' },
  { id: 'summon', title: 'Evoca', icon: 'star', art: '/images/hub/summon.webp', alt: '' },
  { id: 'gallery', title: 'Galleria', icon: 'cards', art: '/images/hub/gallery.webp', alt: '' },
  { id: 'collection', title: 'Collezione', icon: 'gem', art: '/images/hub/collection.webp', alt: '' },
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
  const [pending, startTransition] = useTransition();
  const deck = useRef<HTMLElement>(null);
  const timer = useRef<number | null>(null);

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

  function handleCardMove(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== 'mouse') return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    el.style.setProperty('--px', nx.toFixed(3));
    el.style.setProperty('--py', ny.toFixed(3));
  }

  function handleCardLeave(event: PointerEvent<HTMLButtonElement>) {
    const el = event.currentTarget;
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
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
        {HUB_SECTIONS.map(({ id, title, icon, art, alt }) => {
          const info = sectionDetails[id];
          return (
            <button
              key={id}
              type="button"
              className={`hub-card hub-${id}`}
              data-section={id}
              data-selected={entering === id || undefined}
              onClick={() => enter(id)}
              onPointerMove={handleCardMove}
              onPointerLeave={handleCardLeave}
            >
              <img className="hub-art" src={art} alt={alt} />
              <span className={`hub-fx hub-fx-${id}`} aria-hidden="true" />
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
