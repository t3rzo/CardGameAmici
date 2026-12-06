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
  enemy: Enemy;
  isBoss: boolean;
  zone: Zone;
  tonicId: TonicId;
  onComplete: () => void;
}

export default function BattleIntroOverlay({
  cardName,
  squadNames,
  enemy,
  isBoss,
  zone,
  tonicId,
  onComplete,
}: BattleIntroOverlayProps) {
  const leadCard = findCard(cardName);
  const pres = rarityPresentation({ name: cardName, rarity: leadCard?.rarity ?? 'comune' });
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
    const exitTimer = window.setTimeout(() => setExiting(true), 2350);
    const doneTimer = window.setTimeout(onComplete, 2680);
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
  }, [onComplete]);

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
            <span className="bp-vs-tag">{pres.label}</span>
            <strong>{cardName}</strong>
            {leadCard && (
              <span className="bp-vs-stats">
                HP {leadCard.stats.health} · ATK {leadCard.stats.attack} · DEF {leadCard.stats.defense} · SPD {leadCard.stats.speed}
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
            {isBoss ? <span className="bp-vs-boss">BOSS</span> : <span className="bp-vs-tag">Lv. {enemy.lvl}</span>}
            <strong>{enemy.nome}</strong>
            <span className="bp-vs-stats">
              HP {enemy.stats.health} · ATK {enemy.stats.attack} · DEF {enemy.stats.defense} · SPD {enemy.stats.speed}
            </span>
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
