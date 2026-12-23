'use client';

import { useEffect, useState } from 'react';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import { isFullscreenActive, isFullscreenSupported, toggleAppFullscreen } from '@/lib/app-shell';

export default function FullscreenButton() {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    setSupported(isFullscreenSupported());
    const sync = () => setActive(isFullscreenActive());
    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync as EventListener);
    };
  }, []);

  if (!supported) return null;

  return (
    <button
      type="button"
      className={`rs-fullscreen-btn${active ? ' is-active' : ''}`}
      aria-pressed={active}
      aria-label={active ? 'Esci da schermo intero' : 'Attiva schermo intero'}
      title={active ? 'Esci da schermo intero' : 'Schermo intero'}
      onMouseEnter={() => sfxHover()}
      onClick={() => {
        sfxConfirm();
        void toggleAppFullscreen().then(setActive);
      }}
    >
      {active ? (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 3v3a2 2 0 0 1-2 2H3" />
          <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
          <path d="M3 16h3a2 2 0 0 1 2 2v3" />
          <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 3H5a2 2 0 0 0-2 2v3" />
          <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
          <path d="M3 16v3a2 2 0 0 0 2 2h3" />
          <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        </svg>
      )}
    </button>
  );
}
