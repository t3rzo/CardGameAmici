'use client';

import { useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import { sfxConfirm, sfxHover, sfxVsClash } from '@/lib/audio/global-sfx';
import { ownedCards } from '@/lib/game/collection';
import { BATTLE_ZONES } from '@/lib/data/zones';
import { useGame } from './GameProvider';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import './redesign/battle-mode-hub.css';

export type BattleHubModeId = 'single' | 'multiplayer' | 'story' | 'events';

interface ModeSilhouette {
  src: string;
  position: 'left' | 'right' | 'center';
  flip?: boolean;
  scale?: number;
}

interface BattleHubModeSpec {
  id: BattleHubModeId;
  railLabel: string;
  railSub: string;
  title: string;
  description: string;
  accent: string;
  accentSoft: string;
  /** Slot pronto per wallpaper personalizzati futuri (es. '/images/modes/singolo.webp'). */
  wallpaperSrc?: string;
  backdropArt: string;
  topTag: string;
  details: readonly string[];
  silhouettes: readonly ModeSilhouette[];
  href?: string;
  comingSoon?: boolean;
}

const MODES: readonly BattleHubModeSpec[] = [
  {
    id: 'single',
    railLabel: 'SINGOLO',
    railSub: 'Avventura · Zone · Boss · Livelli',
    title: 'SINGOLO',
    description:
      'Esplora le zone, affronta nemici e Boss, accumula XP, Fragment ed equipaggiamenti per potenziare la tua compagnia.',
    accent: '#5cf2ff',
    accentSoft: 'rgba(92, 242, 255, 0.22)',
    backdropArt: '/images/battle-maps/foresta-boss.png',
    topTag: 'Modalità Classica · Progressione',
    details: ['XP & Livelli', 'Zone & Boss', 'Auto-Farm AFK'],
    silhouettes: [
      { src: '/images/silhouettes/michele-ss3.png', position: 'left', scale: 1.08 },
      { src: '/images/silhouettes/ugo-stance.png', position: 'right', flip: true, scale: 0.96 },
    ],
    href: '/battle?mode=single',
  },
  {
    id: 'multiplayer',
    railLabel: 'MULTIPLAYER',
    railSub: '1v1 Online · Crea o Unisciti via QR',
    title: 'MULTIPLAYER',
    description:
      'Sfida un amico in tempo reale 1v1 con squadra segreta da 3 Amici (Budget 10), cambio in campo e codice QR istantaneo.',
    accent: '#ff9d3b',
    accentSoft: 'rgba(255, 157, 59, 0.24)',
    backdropArt: '/images/battle-maps/citta-boss.png',
    topTag: 'Arena Online 1v1 · Budget 10',
    details: ['Crea / Unisciti', '3v3 Blind Pick', 'Cambio Amico'],
    silhouettes: [
      { src: '/images/silhouettes/michele-ss3.png', position: 'left', scale: 1.06 },
      { src: '/images/silhouettes/cesarini-stance.png', position: 'right', flip: true, scale: 1.04 },
    ],
    href: '/multiplayer',
  },
  {
    id: 'story',
    railLabel: 'STORIA',
    railSub: 'Capitoli narrativi · In arrivo',
    title: 'STORIA',
    description:
      'Vivi la campagna originale del mondo Amici con il tuo nome combattente, dialoghi dedicati e scontri boss esclusivi.',
    accent: '#b89cff',
    accentSoft: 'rgba(184, 156, 255, 0.22)',
    backdropArt: '/images/battle-maps/torre-boss.png',
    topTag: 'Campagna Narrativa · Prossimamente',
    details: ['Capitoli & Lore', 'Boss Dedicati', 'Premi Unici'],
    silhouettes: [
      { src: '/images/silhouettes/michele-base.png', position: 'center', scale: 1.06 },
      { src: '/images/silhouettes/ugo-stance.png', position: 'left', scale: 0.9 },
    ],
    comingSoon: true,
  },
  {
    id: 'events',
    railLabel: 'EVENTI',
    railSub: 'Sfide speciali a tempo · In arrivo',
    title: 'EVENTI',
    description:
      'Partecipa a sfide speciali a rotazione, regole d’arena inedite e ricompense limitate per mettere alla prova ogni squadra.',
    accent: '#ff6b81',
    accentSoft: 'rgba(255, 107, 129, 0.22)',
    backdropArt: '/images/battle-maps/trono-boss.png',
    topTag: 'Eventi Speciali · Prossimamente',
    details: ['Regole Speciali', 'Sfide a Tempo', 'Premi Esclusivi'],
    silhouettes: [
      { src: '/images/silhouettes/cesarini-stance.png', position: 'left', scale: 1.02 },
      { src: '/images/silhouettes/michele-ss3.png', position: 'right', flip: true, scale: 1.06 },
    ],
    comingSoon: true,
  },
] as const;

export default function BattleModeHub() {
  const router = useRouter();
  const game = useGame();
  const [activeId, setActiveId] = useState<BattleHubModeId>('single');
  const [launchingId, setLaunchingId] = useState<BattleHubModeId | null>(null);

  const activeMode = MODES.find((m) => m.id === activeId) ?? MODES[0];
  const owned = ownedCards(game.collection);
  const frontierZone =
    [...BATTLE_ZONES].reverse().find((z) => game.save.level >= z.livelloMin) ?? BATTLE_ZONES[0];

  function selectPreview(id: BattleHubModeId) {
    if (id === activeId) return;
    sfxHover();
    setActiveId(id);
  }

  function launchMode(mode: BattleHubModeSpec) {
    if (mode.comingSoon || !mode.href || launchingId) return;
    sfxConfirm();
    if (mode.id === 'multiplayer') sfxVsClash();
    setLaunchingId(mode.id);
    router.push(mode.href);
  }

  const liveTopDetail =
    activeMode.id === 'single'
      ? `Lv. ${game.save.level} · Frontiera: ${frontierZone.nome} · ${owned.length} Amici`
      : activeMode.id === 'multiplayer'
        ? game.fighterName
          ? `Combattente: ${game.fighterName} · QR e codice 6 caratteri`
          : 'Crea una stanza o entra col codice amico'
        : 'In preparazione · Anteprima interattiva';

  return (
    <CatalogFrame activePath="/battle">
      <section
        className="bmh-shell"
        style={
          {
            '--bmh-accent': activeMode.accent,
            '--bmh-accent-soft': activeMode.accentSoft,
          } as CSSProperties
        }
        aria-label="Scegli modalità di combattimento"
        data-testid="battle-mode-hub"
        data-active-mode={activeMode.id}
      >
        {/* SINISTRA: DETTAGLI + FOTO/ANIMAZIONI SHOWCASE + TITOLO + DESCRIZIONE + VAI */}
        <div className="bmh-stage">
          {/* Sfondo animato con crossfade fluido ad ogni cambio hover */}
          <div key={`bg-${activeMode.id}`} className="bmh-backdrop" aria-hidden="true">
            <img
              src={activeMode.wallpaperSrc ?? activeMode.backdropArt}
              alt=""
              className={`bmh-backdrop-img${activeMode.wallpaperSrc ? ' is-wallpaper' : ''}`}
              draggable={false}
            />
            <div className="bmh-backdrop-scrim" />
            <div className="bmh-backdrop-glow" />
            <div className="bmh-scan-sweep" />
          </div>

          {/* Silhouette d'ombra dei personaggi (dettaglio atmosferico animato fino ai wallpaper dedicati) */}
          <div key={`sil-${activeMode.id}`} className="bmh-silhouettes" aria-hidden="true">
            {activeMode.silhouettes.map((s, idx) => (
              <img
                key={`${activeMode.id}-${idx}`}
                src={s.src}
                alt=""
                draggable={false}
                className={`bmh-silhouette is-${s.position}${s.flip ? ' is-flip' : ''}`}
                style={{ '--sil-scale': s.scale ?? 1 } as CSSProperties}
              />
            ))}
          </div>

          {/* TOP-LEFT: DETTAGLI */}
          <header key={`top-${activeMode.id}`} className="bmh-top-details">
            <div className="bmh-top-pills">
              <span className="bmh-top-kicker">
                <span className="bmh-top-dot" aria-hidden="true" />
                {activeMode.topTag}
              </span>
              <span className="bmh-top-live">{liveTopDetail}</span>
            </div>
            {activeMode.id === 'single' && (
              <div className="bmh-quick-links">
                <button
                  type="button"
                  className="bmh-quick-chip"
                  onMouseEnter={() => sfxHover()}
                  onClick={() => {
                    sfxConfirm();
                    router.push('/battle?mode=daily');
                  }}
                >
                  Prova del Giorno
                </button>
                <button
                  type="button"
                  className="bmh-quick-chip"
                  onMouseEnter={() => sfxHover()}
                  onClick={() => {
                    sfxConfirm();
                    router.push('/battle?mode=ghost');
                  }}
                >
                  Duello Fantasma
                </button>
              </div>
            )}
          </header>

          {/* BOTTOM: DETT. A SINISTRA + TITOLO / DESCRIZIONE / VAI AL CENTRO */}
          <div key={`copy-${activeMode.id}`} className="bmh-bottom">
            <div className="bmh-dett" aria-label="Caratteristiche modalità">
              <span className="bmh-dett-label">Dettagli</span>
              <ul className="bmh-dett-list">
                {activeMode.details.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="bmh-hero-foot">
              <h1 className="bmh-mode-title" data-testid="bmh-active-title">
                {activeMode.title}
              </h1>
              <div className="bmh-title-rule" aria-hidden="true" />
              <p className="bmh-mode-desc">{activeMode.description}</p>
              {activeMode.comingSoon ? (
                <span className="bmh-coming-btn" aria-live="polite">
                  In arrivo nei prossimi aggiornamenti
                </span>
              ) : (
                <button
                  type="button"
                  className="bmh-go-btn"
                  disabled={Boolean(launchingId)}
                  onMouseEnter={() => sfxHover()}
                  onClick={() => launchMode(activeMode)}
                  data-testid="bmh-go-btn"
                >
                  <span>{launchingId === activeMode.id ? 'APERTURA…' : 'VAI'}</span>
                  <Glyph name="arrow" size={22} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* DESTRA: RAIL VERTICALE MODALITÀ (SINGOLO / MULTIPLAYER / STORIA / EVENTI) */}
        <aside className="bmh-rail" aria-label="Elenco modalità di gioco">
          <div className="bmh-rail-head">
            <span>Modalità di Gioco</span>
          </div>
          <nav className="bmh-rail-list">
            {MODES.map((mode) => {
              const isSelected = mode.id === activeId;
              return (
                <button
                  key={mode.id}
                  type="button"
                  className={`bmh-rail-item${isSelected ? ' is-active' : ''}${mode.comingSoon ? ' is-soon' : ''}`}
                  style={{ '--item-accent': mode.accent } as CSSProperties}
                  aria-current={isSelected ? 'true' : undefined}
                  onMouseEnter={() => selectPreview(mode.id)}
                  onFocus={() => selectPreview(mode.id)}
                  onClick={() => {
                    if (isSelected && !mode.comingSoon) {
                      launchMode(mode);
                    } else {
                      selectPreview(mode.id);
                    }
                  }}
                  data-testid={`bmh-mode-${mode.id}`}
                >
                  <span className="bmh-rail-bar" aria-hidden="true" />
                  <span className="bmh-rail-copy">
                    <strong className="bmh-rail-title">{mode.railLabel}</strong>
                    <span className="bmh-rail-sub">{mode.railSub}</span>
                  </span>
                  {mode.comingSoon ? (
                    <span className="bmh-rail-soon-tag">Presto</span>
                  ) : (
                    <span className="bmh-rail-arrow" aria-hidden="true">
                      <Glyph name="arrow" size={18} />
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>
      </section>
    </CatalogFrame>
  );
}
