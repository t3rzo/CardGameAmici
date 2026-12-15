'use client';

import { useEffect, useState } from 'react';
import type { Enemy } from '@/lib/data/enemies';
import type { Zone } from '@/lib/data/zones';
import { findCard } from '@/lib/data/cards';
import { enemyPassivesFor } from '@/lib/data/enemy-passives';
import { imageUrl } from '@/lib/assets';
import { terrainForZone } from '@/lib/game/arena-rules';
import { resolveEnemyPhotoUrl } from '@/lib/game/battle-prep';
import { findTonic, type TonicId } from '@/lib/game/tonics';
import { rarityPresentation } from '@/lib/rarity-presentation';
import SafeImg from './SafeImg';

export interface BattleIntroOverlayProps {
  cardName: string;
  squadNames: readonly string[];
  enemy: Enemy & { portraitUrl?: string };
  isBoss: boolean;
  zone: Zone;
  tonicId: TonicId;
  onComplete: () => void;
  allyLabel?: string;
  allyStats?: { health: number; attack: number; defense: number; speed: number };
  opponentLabel?: string;
  opponentReserves?: readonly string[];
  multiplayerMode?: boolean;
}

export default function BattleIntroOverlay({
  cardName,
  squadNames,
  enemy,
  isBoss,
  zone,
  tonicId,
  onComplete,
  allyLabel,
  allyStats,
  opponentLabel,
  opponentReserves,
  multiplayerMode = false,
}: BattleIntroOverlayProps) {
  const leadCard = findCard(cardName);
  const pres = rarityPresentation({ name: cardName, rarity: leadCard?.rarity ?? 'comune' });
  const enemyCard = findCard(enemy.nome);
  const enemyPres = rarityPresentation({ name: enemy.nome, rarity: enemyCard?.rarity ?? 'comune' });
  const terrain = terrainForZone(zone.id);
  const tonic = findTonic(tonicId);
  const reserves = squadNames.filter((n) => n !== cardName);
  const enemyPassive = enemyPassivesFor(enemy.nome)[0];
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const t = window.setTimeout(onComplete, 80);
      return () => window.clearTimeout(t);
    }
    const exitMs = multiplayerMode ? 2450 : 2350;
    const doneMs = multiplayerMode ? 2780 : 2680;
    const exitTimer = window.setTimeout(() => setExiting(true), exitMs);
    const doneTimer = window.setTimeout(onComplete, doneMs);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete, multiplayerMode]);

  if (multiplayerMode) {
    const leftStats = allyStats ?? leadCard?.stats;
    const rightReserves = opponentReserves ?? [];
    return (
      <div
        className={`bp-vs-overlay mp-vs-3v3${exiting ? ' is-exiting' : ''}`}
        role="status"
        aria-live="polite"
        aria-label={`Rivelazione squadre 3 contro 3: ${allyLabel ?? 'Tu'} (${cardName}) contro ${opponentLabel ?? 'Avversario'} (${enemy.nome})`}
        onClick={onComplete}
        data-testid="mp-vs-3v3-overlay"
      >
        <div className="bp-vs-backdrop" aria-hidden="true" />

        <div className="mp-vs-top">
          <span className="mp-vs-zone-pill">{zone.nome}</span>
          <span className="mp-vs-terrain-pill">Terreno · {terrain.nome}</span>
        </div>

        <div className="mp-vs-3v3-stage">
          {/* LATO SINISTRO: LEADER + 2 AMICI SOTTO */}
          <section className="mp-vs-team mp-vs-team-left" aria-label={`Squadra di ${allyLabel ?? 'Tu'}`}>
            <span className="mp-vs-player-tag">{allyLabel ?? 'Tu'}</span>
            <article
              className="mp-vs-leader-card"
              style={{ '--vs-accent': pres.color } as React.CSSProperties}
            >
              <div className="mp-vs-leader-portrait">
                <SafeImg src={imageUrl(cardName)} alt={cardName} draggable={false} />
                <span className="mp-vs-role-badge">Amico 1 · Leader</span>
              </div>
              <div className="mp-vs-leader-info">
                <strong>{cardName}</strong>
                {leftStats && (
                  <span className="mp-vs-leader-stats">
                    HP {leftStats.health} · ATK {leftStats.attack} · DEF {leftStats.defense} · SPD {leftStats.speed}
                  </span>
                )}
              </div>
            </article>

            {reserves.length > 0 && (
              <div className="mp-vs-sub-row">
                {reserves.slice(0, 2).map((rName, idx) => {
                  const rCard = findCard(rName);
                  const rPres = rarityPresentation({ name: rName, rarity: rCard?.rarity ?? 'comune' });
                  return (
                    <article
                      key={rName}
                      className="mp-vs-sub-card"
                      style={{ '--vs-accent': rPres.color, '--stagger': idx } as React.CSSProperties}
                    >
                      <div className="mp-vs-sub-portrait">
                        <SafeImg src={imageUrl(rName)} alt={rName} draggable={false} />
                        <span className="mp-vs-sub-role">Amico {idx + 2}</span>
                      </div>
                      <span className="mp-vs-sub-name">{rName}</span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* CENTRO: VS CREST */}
          <div className="mp-vs-center" aria-hidden="true">
            <span className="mp-vs-ring" />
            <strong className="mp-vs-crest">VS</strong>
          </div>

          {/* LATO DESTRO: LEADER AVVERSARIO + 2 AMICI SOTTO */}
          <section className="mp-vs-team mp-vs-team-right" aria-label={`Squadra di ${opponentLabel ?? 'Avversario'}`}>
            <span className="mp-vs-player-tag is-opp">{opponentLabel ?? 'Avversario'}</span>
            <article
              className="mp-vs-leader-card"
              style={{ '--vs-accent': enemyPres.color } as React.CSSProperties}
            >
              <div className="mp-vs-leader-portrait">
                <SafeImg src={resolveEnemyPhotoUrl(enemy)} alt={enemy.nome} draggable={false} />
                <span className="mp-vs-role-badge">Amico 1 · Leader</span>
              </div>
              <div className="mp-vs-leader-info">
                <strong>{enemy.nome}</strong>
                <span className="mp-vs-leader-stats">
                  HP {enemy.stats.health} · ATK {enemy.stats.attack} · DEF {enemy.stats.defense} · SPD {enemy.stats.speed}
                </span>
              </div>
            </article>

            {rightReserves.length > 0 && (
              <div className="mp-vs-sub-row">
                {rightReserves.slice(0, 2).map((rName, idx) => {
                  const rCard = findCard(rName);
                  const rPres = rarityPresentation({ name: rName, rarity: rCard?.rarity ?? 'comune' });
                  return (
                    <article
                      key={rName}
                      className="mp-vs-sub-card"
                      style={{ '--vs-accent': rPres.color, '--stagger': idx } as React.CSSProperties}
                    >
                      <div className="mp-vs-sub-portrait">
                        <SafeImg src={imageUrl(rName)} alt={rName} draggable={false} />
                        <span className="mp-vs-sub-role">Amico {idx + 2}</span>
                      </div>
                      <span className="mp-vs-sub-name">{rName}</span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="bp-vs-bottom">
          <div className="bp-vs-fuse"><span /></div>
          <p className="bp-vs-skip">Clicca o premi Invio per iniziare subito</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`bp-vs-overlay bp-vs-clash${exiting ? ' is-exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-label={`Inizio scontro: ${cardName} contro ${enemy.nome}`}
      onClick={onComplete}
    >
      <div className="bp-vs-backdrop" aria-hidden="true" />
      <div className="bp-vs-top-banner" aria-hidden="true">
        <span className="bp-vs-zone">{zone.nome}</span>
        <span className="bp-vs-terrain">Terreno · {terrain.nome}</span>
      </div>

      <div className="bp-vs-split-stage">
        {/* LEFT HALF: ALLY */}
        <article className="bp-vs-half bp-vs-half-ally" style={{ '--vs-accent': pres.color } as React.CSSProperties}>
          <div className="bp-vs-speedlines" aria-hidden="true" />
          <SafeImg src={imageUrl(cardName)} alt={cardName} className="bp-vs-hero-img" />
          <div className="bp-vs-scrim" aria-hidden="true" />
          <div className="bp-vs-nameplate bp-vs-nameplate-left">
            <span className="bp-vs-tag">{allyLabel ?? pres.label}</span>
            <strong>{cardName}</strong>
            {(allyStats || leadCard) && (
              <span className="bp-vs-stats">
                HP {(allyStats ?? leadCard!.stats).health} · ATK {(allyStats ?? leadCard!.stats).attack} · DEF {(allyStats ?? leadCard!.stats).defense} · SPD {(allyStats ?? leadCard!.stats).speed}
              </span>
            )}
            {reserves.length > 0 && (
              <div className="bp-vs-reserves">
                {reserves.map((r) => (
                  <span key={r} className="bp-vs-mini">
                    <SafeImg src={imageUrl(r)} alt={r} />
                    <small>{r}</small>
                  </span>
                ))}
              </div>
            )}
            {tonic && <span className="bp-vs-elixir">{tonic.nome}</span>}
          </div>
        </article>

        {/* RIGHT HALF: ENEMY */}
        <article className="bp-vs-half bp-vs-half-enemy">
          <div className="bp-vs-speedlines" aria-hidden="true" />
          <SafeImg
            src={resolveEnemyPhotoUrl(enemy)}
            alt={enemy.nome}
            className="bp-vs-hero-img"
            style={enemy.nome === 'Cesarini Shadow' ? { objectPosition: 'center top' } : undefined}
          />
          <div className="bp-vs-scrim" aria-hidden="true" />
          <div className="bp-vs-nameplate bp-vs-nameplate-right">
            {isBoss ? <span className="bp-vs-boss">BOSS</span> : <span className="bp-vs-tag">{opponentLabel ?? `Lv. ${enemy.lvl}`}</span>}
            <strong>{enemy.nome}</strong>
            <span className="bp-vs-stats">
              HP {enemy.stats.health} · ATK {enemy.stats.attack} · DEF {enemy.stats.defense} · SPD {enemy.stats.speed}
            </span>
            {opponentReserves && opponentReserves.length > 0 && (
              <div className="bp-vs-reserves">
                {opponentReserves.map((r) => (
                  <span key={r} className="bp-vs-mini">
                    <SafeImg src={imageUrl(r)} alt={r} />
                    <small>{r}</small>
                  </span>
                ))}
              </div>
            )}
            {enemyPassive && <span className="bp-vs-passive-pill">{enemyPassive.nome}</span>}
          </div>
        </article>

        {/* CENTER KINETIC SLASH & VS EMBLEM */}
        <div className="bp-vs-slash" aria-hidden="true" />
        <div className="bp-vs-core" aria-hidden="true">
          <span className="bp-vs-shockwave" />
          <strong className="bp-vs-crest">VS</strong>
        </div>
      </div>

      <div className="bp-vs-bottom">
        <div className="bp-vs-fuse"><span /></div>
        <p className="bp-vs-skip">Clicca o premi Invio per iniziare subito</p>
      </div>
    </div>
  );
}
