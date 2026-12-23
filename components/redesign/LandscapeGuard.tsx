'use client';

import { useEffect, useState } from 'react';
import {
  isFullscreenSupported,
  isStandaloneApp,
  requestLandscapeFullscreen,
  syncViewportMetrics,
} from '@/lib/app-shell';

/**
 * Hard non-dismissible Landscape Gate + global viewport orientation controller.
 * - Keeps `--app-vh`/`--app-vw` and `data-orientation` synchronized across resize,
 *   orientationchange, and iOS/Android visualViewport transitions.
 * - Resets accidental window scroll offsets after rotations so the app never glitches
 *   between vertical and horizontal states.
 * - Blocks interaction whenever the viewport is portrait (`height > width`), with no
 *   dismiss bypass, and offers a one-tap Fullscreen Landscape trigger where supported.
 */
export default function LandscapeGuard() {
  const [portrait, setPortrait] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    setCanFullscreen(isFullscreenSupported());
    setStandalone(isStandaloneApp());

    let settle1: number | null = null;
    let settle2: number | null = null;

    const update = () => {
      const orient = syncViewportMetrics();
      setPortrait(orient === 'portrait');
    };

    const updateWithSettle = () => {
      update();
      if (settle1 !== null) window.clearTimeout(settle1);
      if (settle2 !== null) window.clearTimeout(settle2);
      settle1 = window.setTimeout(update, 140);
      settle2 = window.setTimeout(update, 360);
    };

    update();
    window.addEventListener('resize', updateWithSettle, { passive: true });
    window.addEventListener('orientationchange', updateWithSettle, { passive: true });
    window.addEventListener('pageshow', updateWithSettle, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener('resize', updateWithSettle);
    vv?.addEventListener('scroll', update);

    return () => {
      if (settle1 !== null) window.clearTimeout(settle1);
      if (settle2 !== null) window.clearTimeout(settle2);
      window.removeEventListener('resize', updateWithSettle);
      window.removeEventListener('orientationchange', updateWithSettle);
      window.removeEventListener('pageshow', updateWithSettle);
      vv?.removeEventListener('resize', updateWithSettle);
      vv?.removeEventListener('scroll', update);
    };
  }, []);

  return (
    <div
      className={`rs-landscape-guard${portrait ? ' is-portrait' : ''}`}
      role="alertdialog"
      aria-modal="true"
      aria-hidden={!portrait}
      aria-label="Ruota il dispositivo in orizzontale"
      data-testid="landscape-guard"
    >
      <div className="rs-landscape-guard-card">
        <div className="rs-landscape-guard-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="2" width="16" height="20" rx="2" />
            <path d="M12 18h.01" />
          </svg>
        </div>
        <span className="rs-landscape-guard-eyebrow">Modalità App Orizzontale</span>
        <h2>Ruota in orizzontale</h2>
        <p>
          CardGameAmici è un’avventura RPG 2D progettata esclusivamente in formato orizzontale (Landscape).
          Ruota il dispositivo o allarga la finestra per continuare a giocare.
        </p>
        {canFullscreen && (
          <button
            type="button"
            className="rs-landscape-guard-action"
            onClick={() => {
              void requestLandscapeFullscreen().then(() => {
                setPortrait(syncViewportMetrics() === 'portrait');
              });
            }}
          >
            Attiva schermo intero orizzontale
          </button>
        )}
        {!standalone && (
          <small className="rs-landscape-guard-tip">
            Consiglio app: aggiungi CardGameAmici alla schermata Home per aprirlo a tutto schermo senza barre del browser.
          </small>
        )}
      </div>
    </div>
  );
}
