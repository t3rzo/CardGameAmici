'use client';

import type { ReactNode } from 'react';

export interface SpecialCutInState {
  kind: 'signature' | 'ultimate' | 'overdrive' | 'card-call';
  side: 'player' | 'enemy';
  durationMs: number;
  name: string;
  moveName: string;
  calloutHeadline: string;
  icon: string;
  accentColor: string;
  portraitUrl: string;
  videoUrl?: string;
  /** Card rank (1 = Bronze, 2 = Silver, 3 = Gold Overdrive / Ultimate). */
  rank?: 1 | 2 | 3;
  /** Localized card category badge (e.g. ATTACCO, STANCE, DIFESA, SUPPORTO, FIRMA, ULTIMA). */
  categoryLabel?: string;
  /** Optional element accent color (CAOS/BREZZA/ESTRO/ASSOLUTO). */
  elementColor?: string;
  /** Optional element label. */
  elementLabel?: string;
  /** Optional custom SVG element sigil node. */
  elementSigil?: ReactNode;
  /** Optional active Catena Amici step (2 or 3). */
  comboChain?: number;
}

function rankStarsText(rank?: 1 | 2 | 3, isUltimate?: boolean): string {
  if (isUltimate) return '★ ULTIMA ★';
  if (rank === 3) return '★★★';
  if (rank === 2) return '★★';
  return '★';
}

export default function SpecialMoveCutIn({
  cutIn,
  muted,
}: {
  cutIn: SpecialCutInState | null;
  muted: boolean;
}) {
  if (!cutIn) return null;

  const isUltimate = cutIn.kind === 'ultimate';
  const isOverdrive = cutIn.kind === 'overdrive' || cutIn.rank === 3;
  const isDramaticHalfScreen = isUltimate || isOverdrive;

  // Pluggable full-screen video cutscene hook (via lib/special-cutscenes.ts)
  if (cutIn.videoUrl) {
    return (
      <div
        className={`rs-ult-cutin is-${cutIn.kind} is-side-${cutIn.side} is-dramatic`}
        data-special-kind={cutIn.kind}
        data-special-side={cutIn.side}
        data-testid="special-move-cutin"
        style={{
          ['--ult-accent' as string]: cutIn.accentColor,
          ['--special-dur' as string]: `${cutIn.durationMs}ms`,
        }}
      >
        <video
          className="rs-cutscene-video"
          src={cutIn.videoUrl}
          autoPlay
          muted={muted}
          playsInline
        />
      </div>
    );
  }

  // Normal / Rank 1 / Rank 2 skill card: sleek, brief, non-blocking tactical card-call ribbon (NO corner sticker!)
  if (!isDramaticHalfScreen) {
    const rankNum = cutIn.rank ?? 1;
    return (
      <div
        className={`cc-card-ribbon is-side-${cutIn.side} is-rank-${rankNum}`}
        data-special-kind="card-call"
        data-special-side={cutIn.side}
        data-rank={rankNum}
        data-testid="tactical-card-ribbon"
        style={{
          ['--ribbon-accent' as string]: cutIn.elementColor ?? cutIn.accentColor,
          ['--ribbon-dur' as string]: `${cutIn.durationMs}ms`,
        }}
      >
        <div className="cc-card-ribbon-inner">
          {cutIn.elementSigil ? (
            <span className="cc-card-ribbon-sigil" aria-hidden="true">
              {cutIn.elementSigil}
            </span>
          ) : (
            <span className="cc-card-ribbon-icon" aria-hidden="true">
              {cutIn.icon}
            </span>
          )}
          <div className="cc-card-ribbon-copy">
            <div className="cc-card-ribbon-meta">
              <span className={`cc-card-ribbon-stars is-rank-${rankNum}`}>
                {rankStarsText(cutIn.rank, false)}
              </span>
              {cutIn.categoryLabel && (
                <span className="cc-card-ribbon-cat">{cutIn.categoryLabel}</span>
              )}
              {cutIn.comboChain && cutIn.comboChain >= 2 && (
                <span className="cc-card-ribbon-chain">CATENA ×{cutIn.comboChain}</span>
              )}
            </div>
            <strong className="cc-card-ribbon-title">{cutIn.moveName}</strong>
          </div>
          <span className="cc-card-ribbon-actor">{cutIn.name}</span>
        </div>
      </div>
    );
  }

  // TRUE HALF-SCREEN RED/GOLD COMIC DRAMATIC CUT-IN for ULTIMATE ('FINAL ATT.') and Rank ★3 Overdrive!
  const headline = isUltimate
    ? (cutIn.calloutHeadline || 'FINAL\nATT.!')
    : (cutIn.calloutHeadline || 'OVERDRIVE\n★★★');

  return (
    <div
      className={`cc-halfscreen-cutin is-${isUltimate ? 'ultimate' : 'overdrive'} is-side-${cutIn.side}`}
      data-special-kind={isUltimate ? 'ultimate' : 'overdrive'}
      data-special-side={cutIn.side}
      data-rank={cutIn.rank ?? 3}
      data-testid="halfscreen-comic-cutin"
      style={{
        ['--cutin-accent' as string]: cutIn.accentColor || '#ef4444',
        ['--cutin-elem' as string]: cutIn.elementColor || '#fbbf24',
        ['--special-dur' as string]: `${cutIn.durationMs}ms`,
      }}
    >
      {/* Dramatic arena slash vignette & impact flash (NO backdrop-filter) */}
      <div className="cc-cutin-backdrop" aria-hidden="true" />

      {/* Half-Screen Jagged Comic Panel Silhouette (~50% width) */}
      <div className="cc-cutin-panel">
        {/* Bold Red/Gold Comic Outer Border & Speedlines SVG */}
        <svg
          className="cc-cutin-frame-svg"
          viewBox="0 0 640 540"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ccCutinBgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isUltimate ? '#7f1d1d' : '#991b1b'} />
              <stop offset="48%" stopColor={isUltimate ? '#dc2626' : '#ea580c'} />
              <stop offset="82%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fef08a" />
            </linearGradient>
            <linearGradient id="ccCutinGoldRim" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff7cc" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>
          {/* Outer heavy comic gold/ink jagged spike backing */}
          <polygon
            points="0,0 595,0 520,108 638,162 505,274 622,366 492,456 565,540 0,540"
            fill="url(#ccCutinGoldRim)"
            stroke="#0b0705"
            strokeWidth="14"
            strokeLinejoin="miter"
          />
          {/* Inner fiery crimson-gold panel */}
          <polygon
            points="0,12 562,12 492,114 606,166 476,274 588,362 464,448 532,528 0,528"
            fill="url(#ccCutinBgGrad)"
            stroke="#0b0705"
            strokeWidth="10"
            strokeLinejoin="miter"
          />
        </svg>

        {/* Clipped Portrait & Dynamic Diagonal Speedlines Stage */}
        <div className="cc-cutin-art-clip">
          {/* Dynamic diagonal speedlines */}
          <div className="cc-cutin-speedlines" aria-hidden="true" />
          <div className="cc-cutin-halftone" aria-hidden="true" />

          {/* ACTUAL CHARACTER PORTRAIT/STANCE zoomed aggressively inside the comic panel */}
          <div className="cc-cutin-portrait-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cutIn.portraitUrl}
              alt={cutIn.name}
              className="cc-cutin-portrait"
              draggable={false}
            />
            <div className="cc-cutin-portrait-rim" aria-hidden="true" />
          </div>

          {/* Crisp Comic Diagonal Slash Beam */}
          <div className="cc-cutin-slash-beam" aria-hidden="true" />
        </div>

        {/* Comic Typography Overlay: Headline + Character + Card Title + Charge Bar */}
        <div className="cc-cutin-copy">
          <div className="cc-cutin-kicker-row">
            <span className="cc-cutin-tier-pill">
              {isUltimate ? '★ FINAL ATT. ★' : '★★★ OVERDRIVE'}
            </span>
            {cutIn.elementSigil && (
              <span className="cc-cutin-elem-badge" aria-hidden="true">
                {cutIn.elementSigil}
              </span>
            )}
            {cutIn.comboChain && cutIn.comboChain >= 2 && (
              <span className="cc-cutin-chain-pill">CATENA ×{cutIn.comboChain}</span>
            )}
          </div>

          <div className="cc-cutin-headline">
            {headline.split('\n').map((line, i) => (
              <span key={i} className="cc-cutin-headline-line">
                {line}
              </span>
            ))}
          </div>

          <div className="cc-cutin-nameplate">
            <span className="cc-cutin-actor-name">{cutIn.name}</span>
            <strong className="cc-cutin-move-name">
              <span className="cc-cutin-move-icon" aria-hidden="true">
                {cutIn.icon}
              </span>
              <span>{cutIn.moveName}</span>
            </strong>
          </div>

          <div className="cc-cutin-charge-track" aria-hidden="true">
            <span className="cc-cutin-charge-fill" />
          </div>
        </div>
      </div>
    </div>
  );
}
