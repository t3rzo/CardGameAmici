'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getAudioPrefs, subscribeAudioPrefs } from '@/lib/audio/audio-prefs';
import { sfxUnlock } from '@/lib/audio/global-sfx';
import {
  getGlobalMusic,
  getGlobalMusicSnapshot,
  setMusicRouteTheme,
  subscribeGlobalMusicState,
  type MusicTheme,
} from '@/lib/audio/music-engine';

const JAZZ_ROUTE_PREFIXES = [
  '/hub',
  '/summon',
  '/gacha',
  '/collection',
  '/gallery',
  '/battle',
  '/multiplayer',
  '/card',
] as const;

export function resolveRouteMusicTheme(pathname: string): MusicTheme {
  const clean = (pathname || '/').trim() || '/';
  if (clean === '/') return 'none';
  for (const prefix of JAZZ_ROUTE_PREFIXES) {
    if (clean === prefix || clean.startsWith(`${prefix}/`)) {
      return 'hub-jazz';
    }
  }
  return 'hub-jazz';
}

function syncAudioDataset(): void {
  if (typeof document === 'undefined') return;
  const prefs = getAudioPrefs();
  const snap = getGlobalMusicSnapshot();
  if (prefs.masterMuted || prefs.musicMuted) {
    document.documentElement.dataset.audioMusic = 'muted';
    return;
  }
  if (snap.externalActive) {
    document.documentElement.dataset.audioMusic = 'external';
    return;
  }
  if (snap.theme === 'battle-tension') {
    document.documentElement.dataset.audioMusic = `battle-tension:${snap.intensity}`;
    return;
  }
  document.documentElement.dataset.audioMusic = snap.theme;
}

export default function AudioController({ active = true }: { active?: boolean }) {
  const pathname = usePathname() || '/';

  useEffect(() => {
    const targetTheme: MusicTheme = active ? resolveRouteMusicTheme(pathname) : 'none';
    setMusicRouteTheme(targetTheme);
    syncAudioDataset();
  }, [active, pathname]);

  useEffect(() => {
    if (!active) return;

    const unlockBoth = () => {
      getGlobalMusic()?.unlock();
      sfxUnlock();
      syncAudioDataset();
    };

    const unsubPrefs = subscribeAudioPrefs(() => {
      syncAudioDataset();
    });
    const unsubMusic = subscribeGlobalMusicState(() => {
      syncAudioDataset();
    });

    // Tenta l'avvio immediato se il browser ha già un gesto utente (es. clic su PLAY dallo StartPanel)
    unlockBoth();

    window.addEventListener('pointerdown', unlockBoth, { passive: true, capture: true });
    window.addEventListener('keydown', unlockBoth, { passive: true, capture: true });

    return () => {
      unsubPrefs();
      unsubMusic();
      window.removeEventListener('pointerdown', unlockBoth, { capture: true });
      window.removeEventListener('keydown', unlockBoth, { capture: true });
      if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.audioMusic;
      }
    };
  }, [active]);

  return null;
}
