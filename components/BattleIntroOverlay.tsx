'use client';

import { useEffect } from 'react';
import type { Enemy } from '@/lib/data/enemies';
import type { Zone } from '@/lib/data/zones';
import { findCard } from '@/lib/data/cards';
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

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ms = reduced ? 80 : 1050;
    const t = window.setTimeout(onComplete, ms);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [onComplete]);

  return (
    <div
      className="bp-vs-overlay"
      role="status"
      aria-live="polite"
      aria-label={`Inizio scontro: ${cardName} contro ${enemy.nome}`}
      onClick={onComplete}
    >
      <div className="bp-vs-backdrop" aria-hidden="true" />
      <div className="bp-vs-stage">
        <article className="bp-vs-plate bp-vs-left" style={{ '--vs-accent': pres.color } as React.CSSProperties}>
          <div className="bp-vs-photo-wrap">
            <SafeImg src={imageUrl(cardName)} alt={cardName} className="bp-vs-photo" />
            <span className="bp-vs-tag">{pres.label}</span>
          </div>
          <div className="bp-vs-info">
            <strong>{cardName}</strong>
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

        <div className="bp-vs-center" aria-hidden="true">
          <span className="bp-vs-zone">{zone.nome}</span>
          <strong className="bp-vs-crest">VS</strong>
          <span className="bp-vs-terrain">Terreno: {terrain.nome}</span>
        </div>

        <article className="bp-vs-plate bp-vs-right">
          <div className="bp-vs-photo-wrap">
            <SafeImg
              src={resolveEnemyPhotoUrl(enemy)}
              alt={enemy.nome}
              className="bp-vs-photo"
              style={enemy.nome === 'Cesarini Shadow' ? { objectPosition: 'center top' } : undefined}
            />
            {isBoss ? <span className="bp-vs-boss">BOSS</span> : <span className="bp-vs-tag">Lv. {enemy.lvl}</span>}
          </div>
          <div className="bp-vs-info">
            <strong>{enemy.nome}</strong>
            <span className="bp-vs-stats">
              HP {enemy.stats.health} · ATK {enemy.stats.attack} · DEF {enemy.stats.defense}
            </span>
          </div>
        </article>
      </div>
      <p className="bp-vs-skip">Tocca o premi Invio per iniziare subito</p>
    </div>
  );
}
