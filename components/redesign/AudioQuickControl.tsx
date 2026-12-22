'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  getAudioPrefs,
  setAudioPrefs,
  subscribeAudioPrefs,
  toggleMasterMute,
  type AudioPrefs,
} from '@/lib/audio/audio-prefs';
import { sfxConfirm, sfxHover, sfxUnlock } from '@/lib/audio/global-sfx';
import {
  getGlobalMusic,
  getGlobalMusicSnapshot,
  subscribeGlobalMusicState,
  type GlobalMusicSnapshot,
} from '@/lib/audio/music-engine';
import './audio-quick-control.css';

function SpeakerIcon({ muted, size = 16 }: { muted: boolean; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {muted ? (
        <path d="m16 9 5 6m0-6-5 6" />
      ) : (
        <>
          <path d="M15.5 8.5a5 5 0 0 1 0 7" />
          <path d="M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      )}
    </svg>
  );
}

function MusicNoteIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 18V6l11-2v12" />
      <circle cx="6.5" cy="18.5" r="2.5" />
      <circle cx="17.5" cy="16.5" r="2.5" />
    </svg>
  );
}

function SparkSfxIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m13 2-8 11h6l-1 9 9-12h-6l0-8Z" />
    </svg>
  );
}

export default function AudioQuickControl({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<AudioPrefs>(() => getAudioPrefs());
  const [musicState, setMusicState] = useState<GlobalMusicSnapshot>(() => getGlobalMusicSnapshot());
  const wrapRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();
  const musicSliderId = useId();
  const sfxSliderId = useId();

  useEffect(() => {
    setPrefs(getAudioPrefs());
    setMusicState(getGlobalMusicSnapshot());
    const unsubPrefs = subscribeAudioPrefs((next) => setPrefs(next));
    const unsubMusic = subscribeGlobalMusicState((snap) => setMusicState(snap));
    return () => {
      unsubPrefs();
      unsubMusic();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const allMuted = prefs.masterMuted || (prefs.musicMuted && prefs.sfxMuted);
  const musicEffectivelyMuted = prefs.masterMuted || prefs.musicMuted || prefs.musicVolume <= 0;
  const sfxEffectivelyMuted = prefs.masterMuted || prefs.sfxMuted || prefs.sfxVolume <= 0;
  const equalizerActive = !musicEffectivelyMuted && !musicState.externalActive && musicState.theme !== 'none';

  const statusPill = (() => {
    if (allMuted) return { label: 'Audio mutato', tone: 'is-muted' };
    if (musicState.externalActive) return { label: 'Traccia carta', tone: '' };
    if (musicEffectivelyMuted) return { label: 'Solo SFX', tone: 'is-muted' };
    if (musicState.theme === 'battle-tension') return { label: 'Tensione Battaglia', tone: 'is-battle' };
    return { label: 'Jazz Relax', tone: '' };
  })();

  const musicPct = Math.round(prefs.musicVolume * 100);
  const sfxPct = Math.round(prefs.sfxVolume * 100);

  const handleTogglePopover = () => {
    getGlobalMusic()?.unlock();
    sfxUnlock();
    sfxHover();
    setOpen((prev) => !prev);
  };

  const handleMasterToggle = () => {
    const next = toggleMasterMute();
    if (!next.masterMuted) {
      getGlobalMusic()?.unlock();
      sfxUnlock();
      sfxConfirm();
    }
  };

  const handleMusicMuteToggle = () => {
    const nextMuted = !prefs.musicMuted;
    setAudioPrefs(nextMuted ? { musicMuted: true } : { musicMuted: false, masterMuted: false });
    if (!nextMuted) {
      getGlobalMusic()?.unlock();
    }
    sfxHover();
  };

  const handleSfxMuteToggle = () => {
    const nextMuted = !prefs.sfxMuted;
    setAudioPrefs(nextMuted ? { sfxMuted: true } : { sfxMuted: false, masterMuted: false });
    if (!nextMuted) {
      sfxUnlock();
      sfxConfirm();
    }
  };

  return (
    <div className="cga-audio-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`cga-audio-btn${compact ? ' is-compact' : ''}${allMuted ? ' is-muted' : ''}`}
        data-testid="topbar-audio-btn"
        aria-label={allMuted ? 'Audio mutato, apri controlli audio' : 'Apri controlli audio'}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? popoverId : undefined}
        onClick={handleTogglePopover}
      >
        <SpeakerIcon muted={allMuted} size={compact ? 15 : 16} />
        <span className={`cga-audio-eq${equalizerActive ? ' is-active' : ''}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Controlli audio e musica"
          className="cga-audio-popover"
          data-testid="topbar-audio-popover"
        >
          <div className="cga-audio-pop-head">
            <span className="cga-audio-pop-title">Audio</span>
            <span className={`cga-audio-status-pill ${statusPill.tone}`.trim()} role="status">
              <span className="cga-audio-dot" aria-hidden="true" />
              {statusPill.label}
            </span>
          </div>

          <button
            type="button"
            className={`cga-audio-master-btn${prefs.masterMuted ? ' is-muted' : ''}`}
            aria-pressed={prefs.masterMuted}
            onClick={handleMasterToggle}
          >
            <span>{prefs.masterMuted ? 'Riattiva tutto l’audio' : 'Silenzia tutto'}</span>
            <SpeakerIcon muted={prefs.masterMuted} size={15} />
          </button>

          <div className="cga-audio-channels">
            <div className="cga-audio-channel">
              <div className="cga-audio-channel-top">
                <button
                  type="button"
                  className={`cga-audio-mute-chip${musicEffectivelyMuted ? ' is-muted' : ''}`}
                  aria-pressed={musicEffectivelyMuted}
                  onClick={handleMusicMuteToggle}
                >
                  <MusicNoteIcon />
                  <span>Musica (Jazz / Battaglia)</span>
                </button>
                <span className="cga-audio-pct">{musicEffectivelyMuted ? '0%' : `${musicPct}%`}</span>
              </div>
              <input
                id={musicSliderId}
                type="range"
                min={0}
                max={100}
                step={1}
                aria-label="Volume Musica (Jazz / Battaglia)"
                className="cga-audio-slider"
                value={musicPct}
                style={{
                  background: `linear-gradient(90deg, #f3c15b ${musicPct}%, rgba(210,190,156,0.18) ${musicPct}%)`,
                }}
                onChange={(event) => {
                  const pct = Number(event.target.value);
                  const vol = Math.max(0, Math.min(1, pct / 100));
                  setAudioPrefs(
                    vol > 0
                      ? { musicVolume: vol, musicMuted: false, masterMuted: false }
                      : { musicVolume: 0 },
                  );
                  if (vol > 0) getGlobalMusic()?.unlock();
                }}
              />
            </div>

            <div className="cga-audio-channel">
              <div className="cga-audio-channel-top">
                <button
                  type="button"
                  className={`cga-audio-mute-chip${sfxEffectivelyMuted ? ' is-muted' : ''}`}
                  aria-pressed={sfxEffectivelyMuted}
                  onClick={handleSfxMuteToggle}
                >
                  <SparkSfxIcon />
                  <span>Effetti SFX</span>
                </button>
                <span className="cga-audio-pct">{sfxEffectivelyMuted ? '0%' : `${sfxPct}%`}</span>
              </div>
              <input
                id={sfxSliderId}
                type="range"
                min={0}
                max={100}
                step={1}
                aria-label="Volume Effetti SFX"
                className="cga-audio-slider"
                value={sfxPct}
                style={{
                  background: `linear-gradient(90deg, #e88934 ${sfxPct}%, rgba(210,190,156,0.18) ${sfxPct}%)`,
                }}
                onChange={(event) => {
                  const pct = Number(event.target.value);
                  const vol = Math.max(0, Math.min(1, pct / 100));
                  setAudioPrefs(
                    vol > 0
                      ? { sfxVolume: vol, sfxMuted: false, masterMuted: false }
                      : { sfxVolume: 0 },
                  );
                  if (vol > 0) sfxUnlock();
                }}
                onPointerUp={() => {
                  if (!prefs.masterMuted && !prefs.sfxMuted && prefs.sfxVolume > 0) {
                    sfxHover();
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
