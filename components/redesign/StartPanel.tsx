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
import { CARDS, type Card } from '@/lib/data/cards';
import { imageUrl } from '@/lib/assets';
import { RARITY_COLORS, rarityRank, type Rarity } from '@/lib/rarity';
import { dailyChallengeForDay, isoDayFromTimestamp } from '@/lib/game/daily-challenge';
import {
  createStartThudEngine,
  START_THUD_CONFIG,
  type StartAudioState,
  type StartThudEngine,
} from '@/lib/audio/start-thud';
import { isTouchDevice, requestLandscapeFullscreen } from '@/lib/app-shell';
import './start-panel.css';

export const RIFFLE_INTERVAL_MS = 260;

export interface StartShowcaseCard {
  name: string;
  rarity: Rarity;
  image: string;
  accent: string;
}

/** Ordina il catalogo in modo deterministico (dalle carte più iconiche) per la vetrina a sfogliata rapida. */
export function buildShowcaseDeck(cards: readonly Card[] = CARDS): StartShowcaseCard[] {
  return [...cards]
    .sort((a, b) => rarityRank(b.rarity) - rarityRank(a.rarity) || a.name.localeCompare(b.name, 'it'))
    .map((card) => ({
      name: card.name,
      rarity: card.rarity,
      image: imageUrl(card.name),
      accent: RARITY_COLORS[card.rarity] ?? '#f4be5e',
    }));
}

export const START_SHOWCASE_DECK: readonly StartShowcaseCard[] = buildShowcaseDeck(CARDS);

export interface StartSaveSummaryInput {
  level: number;
  ownedCount: number;
  catalogCount: number;
  fragments: number;
  fighterName?: string | null;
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
  const trimmedName = input.fighterName?.trim() || null;

  return {
    isNewAdventure,
    statusLabel: trimmedName
      ? `${isNewAdventure ? 'Benvenuto' : 'Bentornato'}, ${trimmedName}`
      : isNewAdventure
        ? 'Nuova avventura'
        : 'Salvataggio attivo',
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
  { dx: -230, dy: -26, sz: 5, dur: 0.64, delay: 0.27 },
  { dx: -195, dy: -62, sz: 4, dur: 0.72, delay: 0.28 },
  { dx: -150, dy: -34, sz: 6, dur: 0.58, delay: 0.27 },
  { dx: -115, dy: -82, sz: 4, dur: 0.76, delay: 0.29 },
  { dx: -74, dy: -46, sz: 5, dur: 0.62, delay: 0.27 },
  { dx: -38, dy: -90, sz: 3, dur: 0.78, delay: 0.3 },
  { dx: -14, dy: -54, sz: 4, dur: 0.66, delay: 0.28 },
  { dx: 18, dy: -62, sz: 4, dur: 0.68, delay: 0.28 },
  { dx: 44, dy: -92, sz: 3, dur: 0.8, delay: 0.3 },
  { dx: 82, dy: -48, sz: 5, dur: 0.64, delay: 0.27 },
  { dx: 122, dy: -80, sz: 4, dur: 0.74, delay: 0.29 },
  { dx: 158, dy: -32, sz: 6, dur: 0.6, delay: 0.27 },
  { dx: 198, dy: -64, sz: 4, dur: 0.72, delay: 0.28 },
  { dx: 235, dy: -24, sz: 5, dur: 0.64, delay: 0.27 },
  { dx: -175, dy: -16, sz: 3, dur: 0.54, delay: 0.29 },
  { dx: 178, dy: -18, sz: 3, dur: 0.54, delay: 0.29 },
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
  const [pageVisible, setPageVisible] = useState(true);
  const [deckIndex, setDeckIndex] = useState(0);
  const [flyingCards, setFlyingCards] = useState<Array<{ index: number; key: number; dir: 'left' | 'right' }>>([]);
  const [audioState, setAudioState] = useState<StartAudioState>({
    muted: false,
    volume: START_THUD_CONFIG.defaultVolume,
    status: 'suspended',
    unlocked: false,
    pendingIntroThud: false,
  });
  const [dailyTeaser, setDailyTeaser] = useState<{ zoneName: string; rewardFf: number } | null>(null);

  const rootRef = useRef<HTMLElement | null>(null);
  const pivotRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StartThudEngine | null>(null);
  const impactTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeRafRef = useRef<number | null>(null);
  const enteringRef = useRef(false);
  const peelSeqRef = useRef(0);

  const ownedCount = useMemo(() => Object.keys(game.collection).length, [game.collection]);
  const saveSummary = useMemo(
    () =>
      summarizeSaveForStartPanel({
        level: game.save.level,
        ownedCount,
        catalogCount: CARDS.length,
        fragments: game.currency,
        fighterName: game.fighterName,
      }),
    [game.save.level, ownedCount, game.currency, game.fighterName],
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
    const decayPerSec = 2.1;
    const maxX = 11;
    const maxY = 8;
    const maxRollDeg = 0.44;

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

      // Audio a 3 fasi: Whoosh (0-280ms) -> THUD Slam (280ms) -> Long Tail (~2.0s)
      void engineRef.current?.playThud({
        fromGesture,
        includeWhoosh: !reduce,
        delaySec: 0,
        intensity: 1.05,
      });

      impactTimerRef.current = setTimeout(() => {
        setImpacted(true);
        if (!reduce) {
          triggerCameraShake(0.88);
        }
      }, delayMs);
    },
    [triggerCameraShake],
  );

  // Sync SSR-safe per Sfida del Giorno, prefers-reduced-motion e visibilità scheda
  useEffect(() => {
    const spec = dailyChallengeForDay(isoDayFromTimestamp(Date.now()));
    setDailyTeaser({ zoneName: spec.zone.nome, rewardFf: spec.rewardFragments });

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(media.matches);
    const syncVis = () => setPageVisible(!document.hidden);
    syncMotion();
    syncVis();
    media.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVis);
    return () => {
      media.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVis);
    };
  }, []);

  // Mescolata costante e veloce delle carte (anello sovrapposto di carte in volo destra/sinistra, zero pause)
  useEffect(() => {
    if (reducedMotion || !pageVisible || exiting || START_SHOWCASE_DECK.length < 2) return;
    const timer = window.setInterval(() => {
      setDeckIndex((prev) => {
        peelSeqRef.current += 1;
        const seq = peelSeqRef.current;
        const dir: 'left' | 'right' = seq % 2 === 0 ? 'left' : 'right';
        setFlyingCards((current) => [...current.slice(-2), { index: prev, key: seq, dir }]);
        return (prev + 1) % START_SHOWCASE_DECK.length;
      });
    }, RIFFLE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, pageVisible, exiting]);

  // Precarica tutte le 25 carte del catalogo all'avvio così la mescolata a 260ms non mostra mai immagini vuote
  useEffect(() => {
    if (typeof window === 'undefined' || START_SHOWCASE_DECK.length === 0) return;
    for (const card of START_SHOWCASE_DECK) {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = card.image;
    }
  }, []);

  // Inizializzazione singola del motore THUD + sblocco automatico al primo gesto sullo StartPanel
  useEffect(() => {
    const engine = createStartThudEngine({
      onStatusChange: (next) => setAudioState(next),
    });
    engineRef.current = engine;
    setAudioState(engine.getState());

    scheduleImpact(false);

    const onFirstGesture = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      // Mute, Replay e PLAY gestiscono il proprio audio sincrono nel loro click handler.
      if (target?.closest('[data-sp-mute="true"], [data-sp-replay="true"], [data-sp-play="true"]')) {
        return;
      }
      const st = engine.getState();
      if (st.muted) return;
      if (st.pendingIntroThud || !st.unlocked) {
        setIntroKey((k) => k + 1);
        scheduleImpact(true);
      } else {
        window.removeEventListener('pointerdown', onFirstGesture);
        window.removeEventListener('keydown', onFirstGesture);
      }
    };

    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture);

    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
      if (impactTimerRef.current) clearTimeout(impactTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
      if (shakeRafRef.current !== null) cancelAnimationFrame(shakeRafRef.current);
      // Chiusura differita: non tronca la coda del THUD/conferma durante il passaggio a /hub.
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
    setDeckIndex((prev) => {
      peelSeqRef.current += 1;
      const seq = peelSeqRef.current;
      const dir: 'left' | 'right' = seq % 2 === 0 ? 'left' : 'right';
      setFlyingCards((current) => [...current.slice(-2), { index: prev, key: seq, dir }]);
      return (prev + 1) % START_SHOWCASE_DECK.length;
    });
    scheduleImpact(true);
  };

  const handleToggleAudio = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const current = engine.getState();
    if (current.muted) {
      engine.setMuted(false);
      setIntroKey((k) => k + 1);
      scheduleImpact(true);
    } else if (!current.unlocked || current.pendingIntroThud) {
      setIntroKey((k) => k + 1);
      scheduleImpact(true);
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
    // Su mobile touch entra in schermo intero orizzontale dove supportato (Android Chrome / PWA).
    if (isTouchDevice()) {
      void requestLandscapeFullscreen();
    }
    // Sblocca audio sincronamente nel clic su PLAY e lancia THUD + accordo conferma che prosegue su /hub.
    void engineRef.current?.playPlayImpact();
    setExiting(true);

    if (reducedMotion) {
      onEnter();
      return;
    }
    exitTimerRef.current = setTimeout(() => {
      onEnter();
    }, 260);
  };

  const deckLength = START_SHOWCASE_DECK.length;
  const visibleSlots = [3, 2, 1, 0].map((slot) => ({
    slot,
    card: START_SHOWCASE_DECK[(deckIndex + slot) % deckLength],
  }));

  const audioNeedsTap = !audioState.muted && (audioState.status === 'blocked' || audioState.pendingIntroThud);
  const audioButtonLabel = audioState.muted
    ? 'Audio muto'
    : audioNeedsTap
      ? 'Tocca per l’impatto'
      : 'Audio attivo';

  return (
    <main
      ref={rootRef}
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
              data-sp-replay="true"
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
              data-sp-mute="true"
              onClick={handleToggleAudio}
              aria-pressed={!audioState.muted && !audioNeedsTap}
              data-highlight={String(audioNeedsTap)}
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
          <div
            className="sp-deck-showcase"
            data-riffle-active={String(!reducedMotion)}
            aria-label="Vetrina carte di CardGameAmici"
          >
            <div className="sp-deck-fan">
              {visibleSlots.map(({ slot, card }) => (
                <div
                  key={`${slot}-${card.name}`}
                  className="sp-deck-card"
                  data-slot={slot}
                  style={{ '--card-accent': card.accent } as CSSProperties}
                >
                  <img src={card.image} alt={slot === 0 ? card.name : ''} decoding="async" />
                  <div className="sp-deck-card-gloss" aria-hidden="true" />
                  {slot === 0 ? (
                    <span className="sp-deck-card-name">
                      <span className="sp-deck-card-dot" aria-hidden="true" />
                      <span>{card.name}</span>
                    </span>
                  ) : null}
                </div>
              ))}

              {!reducedMotion
                ? flyingCards.map((item) => {
                    const card = START_SHOWCASE_DECK[item.index % deckLength];
                    return (
                      <div
                        key={`fly-${item.key}`}
                        className="sp-deck-card"
                        data-role="flying"
                        data-dir={item.dir}
                        aria-hidden="true"
                        style={{ '--card-accent': card.accent } as CSSProperties}
                      >
                        <img src={card.image} alt="" decoding="async" />
                        <div className="sp-deck-card-gloss" />
                        <span className="sp-deck-card-name">
                          <span className="sp-deck-card-dot" aria-hidden="true" />
                          <span>{card.name}</span>
                        </span>
                      </div>
                    );
                  })
                : null}
            </div>
            <span className="sp-deck-counter" aria-hidden="true">
              {String((deckIndex % deckLength) + 1).padStart(2, '0')} / {deckLength} Carte
            </span>
          </div>

          <div className="sp-hero-column">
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
                data-sp-play="true"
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
