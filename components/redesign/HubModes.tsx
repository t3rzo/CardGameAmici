'use client';

import type { CSSProperties } from 'react';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import { Glyph } from './RisonanzaUI';

export type HubModeDestination = 'daily' | 'ghost' | 'backup';

export interface HubModeItem {
  id: HubModeDestination;
  eyebrow: string;
  badge: string;
  title: string;
  subtitle: string;
  destination?: HubModeDestination;
  comingSoon?: boolean;
  art?: string;
}

export const HUB_MODES: readonly HubModeItem[] = [
  {
    id: 'daily',
    eyebrow: 'Quotidiana',
    badge: 'Budget 10',
    title: 'Prova del Giorno',
    subtitle: 'Seed giornaliero fisso · +120 Fragment e +30 Polvere.',
    destination: 'daily',
    art: '/images/battle-maps/torre-boss.png',
  },
  {
    id: 'ghost',
    eyebrow: 'PvP Asincrono',
    badge: '1v1',
    title: 'Duello Fantasma',
    subtitle: 'Budget 10 · Squadre rivali con sole passive automatiche.',
    destination: 'ghost',
    art: '/images/battle-maps/trono-boss.png',
  },
  {
    id: 'backup',
    eyebrow: 'Backup Locale',
    badge: 'JSON',
    title: 'I tuoi Salvataggi',
    subtitle: 'Esporta, verifica o ripristina il tuo salvataggio locale.',
    destination: 'backup',
  },
] as const;

function MultiplayerCrest() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 19 6-6m0 0 8-8h-4m-4 8-3-3m11 9-6-6m0 0-8-8h4m4 8 3-3" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" opacity="0.35" />
    </svg>
  );
}

function ComingSoonBeacon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="11" width="14" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

interface HubModesProps {
  onNavigate: (destination: HubModeDestination) => void;
}

export default function HubModes({ onNavigate }: HubModesProps) {
  return (
    <section className="rs-hub-modes" aria-label="Modalità rapide e salvataggio">
      {HUB_MODES.map((mode, index) => {
        const isComingSoon = Boolean(mode.comingSoon || !mode.destination);
        return (
          <button
            key={mode.id}
            type="button"
            className={`hub-mode-card hub-mode-${mode.id}${isComingSoon ? ' is-coming-soon' : ''}`}
            style={{ '--mode-i': index } as CSSProperties}
            data-mode={mode.id}
            data-coming-soon={isComingSoon ? 'true' : undefined}
            disabled={isComingSoon}
            aria-disabled={isComingSoon || undefined}
            onMouseEnter={() => {
              if (!isComingSoon) sfxHover();
            }}
            onClick={() => {
              if (mode.destination) {
                sfxConfirm();
                onNavigate(mode.destination);
              }
            }}
          >
            <div className="hub-mode-head">
              {mode.art ? (
                <span className="hub-mode-media hub-mode-thumb" aria-hidden="true">
                  <img src={mode.art} alt="" loading="lazy" />
                  {isComingSoon && (
                    <span className="hub-mode-thumb-crest">
                      <MultiplayerCrest />
                    </span>
                  )}
                </span>
              ) : (
                <span className="hub-mode-media hub-mode-emblem" aria-hidden="true">
                  <Glyph name="save" size={22} />
                </span>
              )}

              <div className="hub-mode-title-group">
                <div className="hub-mode-meta">
                  <span className="hub-mode-eyebrow">{mode.eyebrow}</span>
                  <span className={`hub-mode-badge${isComingSoon ? ' is-soon' : ''}`}>
                    {isComingSoon && <i className="hub-mode-pulse" aria-hidden="true" />}
                    {mode.badge}
                  </span>
                </div>
                <h3 className="hub-mode-title">{mode.title}</h3>
              </div>
            </div>

            <div className="hub-mode-foot">
              <p className="hub-mode-desc">{mode.subtitle}</p>
              <span className="hub-mode-cta" aria-hidden="true">
                {isComingSoon ? <ComingSoonBeacon /> : <Glyph name="arrow" size={15} />}
              </span>
            </div>
          </button>
        );
      })}
    </section>
  );
}
