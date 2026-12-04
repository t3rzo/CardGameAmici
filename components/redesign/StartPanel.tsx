'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { useGame } from '../GameProvider';
import { CARDS } from '@/lib/data/cards';
import { dailyChallengeForDay, isoDayFromTimestamp } from '@/lib/game/daily-challenge';
import {
  createStartThudEngine,
  START_THUD_CONFIG,
  type StartAudioState,
  type StartThudEngine,
} from '@/lib/audio/start-thud';
import './start-panel.css';

export interface StartSaveSummaryInput {
  level: number;
  ownedCount: number;
  catalogCount: number;
  fragments: number;
}

export interface StartSaveSummary {
  isNewAdventure: boolean;
  statusLabel: string;
  playCue: string;
  levelLabel: string;
  cardsLabel: string;
  fragmentsLabel: string;
}

/** Formatta lo stato del salvataggio in sola lettura per la fascia inferiore del pannello iniziale. */
export function summarizeSaveForStartPanel(input: StartSaveSummaryInput): StartSaveSummary {
  const level = Number.isFinite(input.level) ? Math.max(1, Math.floor(input.level)) : 1;
  const ownedCount = Number.isFinite(input.ownedCount) ? Math.max(0, Math.floor(input.ownedCount)) : 0;
  const catalogCount = Number.isFinite(input.catalogCount) ? Math.max(1, Math.floor(input.catalogCount)) : CARDS.length;
  const fragments = Number.isFinite(input.fragments) ? Math.max(0, Math.floor(input.fragments)) : 0;
  const isNewAdventure = ownedCount === 0 && level <= 1;

  return {
    isNewAdventure,
    statusLabel: isNewAdventure ? 'Nuova avventura' : 'Salvataggio attivo',
    playCue: isNewAdventure ? 'Entra nel gioco' : 'Continua',
    levelLabel: `Lv. ${level}`,
    cardsLabel: `${ownedCount}/${catalogCount}`,
    fragmentsLabel: `${fragments} FF`,
  };
}

interface SparkSpec {
  dx: number;
  dy: number;
  sz: number;
  dur: number;
  delay: number;
}

/** 16 scintille/particelle di polvere deterministiche all'impatto del titolo AMICI. */
export const START_SPARKS: readonly SparkSpec[] = [
  { dx: -230, dy: -26, sz: 5, dur: 0.64, delay: 0.25 },
  { dx: -195, dy: -62, sz: 4, dur: 0.72, delay: 0.26 },
  { dx: -150, dy: -34, sz: 6, dur: 0.58, delay: 0.25 },
  { dx: -115, dy: -82, sz: 4, dur: 0.76, delay: 0.27 },
  { dx: -74, dy: -46, sz: 5, dur: 0.62, delay: 0.25 },
  { dx: -38, dy: -90, sz: 3, dur: 0.78, delay: 0.28 },
  { dx: -14, dy: -54, sz: 4, dur: 0.66, delay: 0.26 },
  { dx: 18, dy: -62, sz: 4, dur: 0.68, delay: 0.26 },
  { dx: 44, dy: -92, sz: 3, dur: 0.8, delay: 0.28 },
  { dx: 82, dy: -48, sz: 5, dur: 0.64, delay: 0.25 },
  { dx: 122, dy: -80, sz: 4, dur: 0.74, delay: 0.27 },
  { dx: 158, dy: -32, sz: 6, dur: 0.6, delay: 0.25 },
  { dx: 198, dy: -64, sz: 4, dur: 0.72, delay: 0.26 },
  { dx: 235, dy: -24, sz: 5, dur: 0.64, delay: 0.25 },
  { dx: -175, dy: -16, sz: 3, dur: 0.54, delay: 0.27 },
  { dx: 178, dy: -18, sz: 3, dur: 0.54, delay: 0.27 },
];

export interface StartPanelProps {
  onEnter: () => void;
}

export default function StartPanel({ onEnter }: StartPanelProps) {
  const game = useGame();
  const [introKey, setIntroKey] = useState(0);
  const [impacted, setImpacted] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [audioState, setAudioState] = useState<StartAudioState>({
    muted: false,
    volume: START_THUD_CONFIG.defaultVolume,
    status: 'suspended',
    unlocked: false,
  });
  const [dailyTeaser, setDailyTeaser] = useState<{ zoneName: string; rewardFf: number } | null>(null);

  const pivotRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StartThudEngine | null>(null);
  const impactTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeRafRef = useRef<number | null>(null);
  const enteringRef = useRef(false);

  const ownedCount = useMemo(() => Object.keys(game.collection).length, [game.collection]);
  const saveSummary = useMemo(
    () =>
      summarizeSaveForStartPanel({
        level: game.save.level,
        ownedCount,
        catalogCount: CARDS.length,
        fragments: game.currency,
      }),
    [game.save.level, ownedCount, game.currency],
  );

  // Trauma-based screen shake su pivot visivo (somma di seni a frequenze incommensurabili, rientro a 0,0)
  const triggerCameraShake = useCallback((initialTrauma: number) => {
    if (shakeRafRef.current !== null) {
      cancelAnimationFrame(shakeRafRef.current);
      shakeRafRef.current = null;
    }
    const pivot = pivotRef.current;
    if (!pivot) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pivot.style.transform = '';
      return;
    }

    let trauma = Math.max(0, Math.min(1, initialTrauma));
    let elapsed = 0;
    let lastTs = performance.now();
    const decayPerSec = 2.4;
    const maxX = 10;
    const maxY = 7;
    const maxRollDeg = 0.42;

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;
      trauma = Math.max(0, trauma - decayPerSec * dt);
      if (trauma <= 0) {
        pivot.style.transform = '';
        shakeRafRef.current = null;
        return;
      }
      elapsed += dt * 34;
      const shake = trauma * trauma;
      const ox = maxX * shake * Math.sin(elapsed * 1.7);
      const oy = maxY * shake * Math.sin(elapsed * 2.3);
      const rot = maxRollDeg * shake * Math.sin(elapsed * 1.1);
      pivot.style.transform = `translate3d(${ox.toFixed(2)}px, ${oy.toFixed(2)}px, 0) rotate(${rot.toFixed(3)}deg)`;
      shakeRafRef.current = requestAnimationFrame(step);
    };

    shakeRafRef.current = requestAnimationFrame(step);
  }, []);

  const scheduleImpact = useCallback(
    (fromGesture: boolean) => {
      if (impactTimerRef.current) {
        clearTimeout(impactTimerRef.current);
        impactTimerRef.current = null;
      }
      setImpacted(false);

      const reduce =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const delayMs = reduce ? 0 : START_THUD_CONFIG.impactDelayMs;

      void engineRef.current?.playThud({
        fromGesture,
        delaySec: delayMs / 1000,
        intensity: 1,
      });

      impactTimerRef.current = setTimeout(() => {
        setImpacted(true);
        if (!reduce) {
          triggerCameraShake(0.86);
        }
      }, delayMs);
    },
    [triggerCameraShake],
  );

  // Sync SSR-safe per Sfida del Giorno e prefers-reduced-motion
  useEffect(() => {
    const spec = dailyChallengeForDay(isoDayFromTimestamp(Date.now()));
    setDailyTeaser({ zoneName: spec.zone.nome, rewardFf: spec.rewardFragments });

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(media.matches);
    syncMotion();
    media.addEventListener('change', syncMotion);
    return () => media.removeEventListener('change', syncMotion);
  }, []);

  // Inizializzazione singola del motore THUD + sblocco audio al primo gesto utente
  useEffect(() => {
    const engine = createStartThudEngine({
      onStatusChange: (next) => setAudioState(next),
    });
    engineRef.current = engine;
    setAudioState(engine.getState());

    scheduleImpact(false);

    const unlockOnGesture = () => {
      void engine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true, passive: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      if (impactTimerRef.current) clearTimeout(impactTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (shakeRafRef.current !== null) cancelAnimationFrame(shakeRafRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [scheduleImpact]);

  const handleReplayIntro = () => {
    const engine = engineRef.current;
    if (engine && engine.getState().muted) {
      engine.setMuted(false);
    }
    setIntroKey((k) => k + 1);
    scheduleImpact(true);
  };

  const handleToggleAudio = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const current = engine.getState();
    if (current.muted) {
      engine.setMuted(false);
      void engine.unlock().then((ok) => {
        if (ok) void engine.playThud({ fromGesture: true, intensity: 0.72 });
      });
    } else if (!current.unlocked) {
      void engine.unlock().then((ok) => {
        if (ok) void engine.playThud({ fromGesture: true, intensity: 0.72 });
      });
    } else {
      engine.setMuted(true);
    }
  };

  const handlePlayHover = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse') return;
    engineRef.current?.playHover();
  };

  const handleEnter = () => {
    if (enteringRef.current) return;
    enteringRef.current = true;
    void engineRef.current?.playConfirm();
    setExiting(true);

    if (reducedMotion) {
      onEnter();
      return;
    }
    exitTimerRef.current = setTimeout(() => {
      onEnter();
    }, 220);
  };

  const audioButtonLabel = audioState.muted
    ? 'Audio muto'
    : audioState.status === 'blocked'
      ? 'Attiva audio'
      : 'Audio attivo';

  return (
    <main
      className="sp-root"
      data-screen="start-panel"
      data-impacted={String(impacted)}
      data-exiting={String(exiting)}
      aria-label="Schermata iniziale AMICI"
    >
      <div className="sp-backdrop" aria-hidden="true">
        <img
          src="/images/battle-maps/trono-boss.png"
          alt=""
          className="sp-backdrop-art"
          decoding="async"
        />
        <div className="sp-backdrop-vignette" />
      </div>

      <div ref={pivotRef} className="sp-camera-pivot">
        <header className="sp-topbar">
          <div className="sp-teaser-badge" aria-label="Arena 2D e Sfida del Giorno">
            <span className="sp-teaser-dot" aria-hidden="true" />
            <span className="sp-teaser-text">
              <strong>Arena 2D</strong>
              <span className="sp-teaser-sep" aria-hidden="true">·</span>
              <span>Sfida del Giorno</span>
              {dailyTeaser ? (
                <>
                  <span className="sp-teaser-sep" aria-hidden="true">·</span>
                  <span className="sp-teaser-zone">
                    {dailyTeaser.zoneName} (+{dailyTeaser.rewardFf} FF)
                  </span>
                </>
              ) : null}
            </span>
          </div>

          <div className="sp-controls">
            <button
              type="button"
              className="sp-control-btn"
              onClick={handleReplayIntro}
              aria-label="Riproduci intro con impatto audio THUD"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
              <span>Riproduci intro</span>
              <span className="sp-thud-tag">THUD</span>
            </button>

            <button
              type="button"
              className="sp-control-btn"
              onClick={handleToggleAudio}
              aria-pressed={!audioState.muted && audioState.status !== 'blocked'}
              data-highlight={String(audioState.status === 'blocked' && !audioState.muted)}
            >
              {audioState.muted ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M23 9l-6 6" />
                  <path d="M17 9l6 6" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  <path d="M19 5a10 10 0 0 1 0 14" />
                </svg>
              )}
              <span>{audioButtonLabel}</span>
            </button>
          </div>
        </header>

        <section className="sp-stage" aria-labelledby="sp-main-title">
          <div className="sp-emblem" aria-hidden="true">
            <img src="/images/Il%20Trio%20Tarallo.png" alt="" decoding="async" />
          </div>

          <div key={introKey} className="sp-title-arena">
            <div className="sp-floor-glow" aria-hidden="true" />
            <div className="sp-shockwave" aria-hidden="true" />
            <div className="sp-sparks" aria-hidden="true">
              {START_SPARKS.map((spark, index) => (
                <span
                  key={index}
                  className="sp-spark"
                  style={
                    {
                      '--dx': `${spark.dx}px`,
                      '--dy': `${spark.dy}px`,
                      '--sz': `${spark.sz}px`,
                      '--dur': `${spark.dur}s`,
                      '--delay': `${spark.delay}s`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>

            <h1 id="sp-main-title" className="sp-title">
              AMICI
            </h1>
            <div className="sp-floor-line" aria-hidden="true" />
          </div>

          <p className="sp-subtitle">
            Carte leggendarie, passive automatiche a turni e arene 2D.
          </p>

          <div className="sp-cta-wrap">
            <button
              type="button"
              className="sp-play-btn"
              onClick={handleEnter}
              onPointerEnter={handlePlayHover}
              disabled={exiting}
            >
              <span className="sp-play-copy">
                <span className="sp-play-word">PLAY</span>
                <span className="sp-play-cue">{saveSummary.playCue}</span>
              </span>
              <span className="sp-play-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M7 5.5v13l11-6.5-11-6.5z" />
                </svg>
              </span>
            </button>
          </div>
        </section>

        <footer className="sp-footer">
          <div className="sp-save-strip" role="status" aria-label="Stato del salvataggio locale">
            <span className="sp-save-status">{saveSummary.statusLabel}</span>
            <div className="sp-save-metrics">
              <span className="sp-save-metric">
                <small>Livello</small>
                <strong>{saveSummary.levelLabel}</strong>
              </span>
              <span className="sp-save-metric">
                <small>Carte</small>
                <strong>{saveSummary.cardsLabel}</strong>
              </span>
              <span className="sp-save-metric">
                <small>Frammenti</small>
                <strong>{saveSummary.fragmentsLabel}</strong>
              </span>
            </div>
          </div>

          <span className="sp-identity-note">CardGameAmici · Combattimento a turni solo passive</span>
        </footer>
      </div>
    </main>
  );
}
