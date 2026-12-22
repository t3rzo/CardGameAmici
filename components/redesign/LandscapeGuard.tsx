'use client';

import { useState } from 'react';

/**
 * Non-blocking landscape guidance banner shown ONLY on touch portrait phones
 * (controlled via CSS media query `(orientation: portrait) and (max-width: 760px) and (pointer: coarse)`).
 * Desktop, tablets, landscape phones, and automated tests never see it.
 */
export default function LandscapeGuard() {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div className="rs-landscape-guard" role="dialog" aria-modal="false" aria-label="Modalità orizzontale consigliata">
      <div className="rs-landscape-guard-card">
        <div className="rs-landscape-guard-icon" aria-hidden="true">⚔</div>
        <h2>Ruota in orizzontale</h2>
        <p>
          CardGameAmici è progettato come avventura RPG 2D in orizzontale per vedere al meglio personaggi, mappe animate e mosse speciali.
        </p>
        <button
          type="button"
          className="rs-landscape-guard-dismiss"
          onClick={() => setDismissed(true)}
        >
          Continua comunque
        </button>
      </div>
    </div>
  );
}
