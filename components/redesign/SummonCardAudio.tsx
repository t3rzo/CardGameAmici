'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { createCardAudio, type CardAudioController, type CardAudioState } from '@/lib/card-audio';
import { setExternalAudioActive } from '@/lib/audio/music-engine';
import { hasCardSound, soundUrl } from '@/lib/assets';
import { CARD_REVEAL_MS } from '@/lib/game-sounds';

/** Mounted only for the focused result: leaving it always releases its song. */
export default function SummonCardAudio({ name, duckIntro = false }: { name: string; duckIntro?: boolean }) {
  const media = useRef<HTMLAudioElement>(null);
  const controller = useRef<CardAudioController | null>(null);
  const [state, setState] = useState<CardAudioState>('idle');
  const hasAudio = hasCardSound(name);
  const statusId = useId();
  useEffect(() => {
    if (!hasAudio) return;
    const element = media.current;
    if (!element) return;
    const audio = createCardAudio(soundUrl(name), setState, source => {
      element.src = source;
      element.volume = duckIntro ? .22 : .7;
      return element;
    });
    controller.current = audio;
    audio.play();
    const started = performance.now();
    let frame = 0;
    const restoreVolume = (time: number) => {
      const progress = Math.min(1, (time - started) / CARD_REVEAL_MS);
      element.volume = .22 + .48 * progress;
      if (progress < 1) frame = requestAnimationFrame(restoreVolume);
    };
    if (duckIntro) frame = requestAnimationFrame(restoreVolume);
    return () => { cancelAnimationFrame(frame); audio.dispose(); if (controller.current === audio) controller.current = null; };
  }, [name, duckIntro, hasAudio]);
  useEffect(() => {
    setExternalAudioActive(state === 'playing');
    return () => {
      setExternalAudioActive(false);
    };
  }, [state]);
  if (!hasAudio) {
    return <div className="rs-reveal-audio" role="group" aria-label={`Canzone di ${name}`}>
      <p id={statusId} role="status">Nessuna canzone associata a questa carta.</p>
    </div>;
  }
  return <div className="rs-reveal-audio" role="group" aria-label={`Canzone di ${name}`}>
    <audio ref={media} hidden preload="none" />
    <button type="button" aria-describedby={statusId} disabled={state === 'loading'} onClick={() => {
      if (state === 'playing') media.current?.pause();
      else controller.current?.play();
    }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">{state === 'playing' ? <path d="M8 4v16M16 4v16" /> : <path d="m8 4 12 8-12 8Z" />}</svg>
      {state === 'playing' ? 'Pausa canzone' : state === 'loading' ? 'Avvio canzone…' : state === 'error' ? 'Riprova canzone' : state === 'ended' ? 'Riascolta canzone' : 'Riproduci canzone'}
    </button>
    <p id={statusId} role="status">{state === 'blocked' ? 'Il browser ha bloccato l’avvio automatico. Premi Riproduci canzone.' : state === 'error' ? 'Canzone non disponibile per questa carta.' : state === 'playing' ? 'Canzone in riproduzione.' : state === 'ended' ? 'Riproduzione terminata.' : state === 'idle' ? 'Premi Riproduci canzone per ascoltarla.' : 'Avvio della canzone…'}</p>
  </div>;
}
