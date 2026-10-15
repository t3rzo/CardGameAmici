'use client';

import Link from 'next/link';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import { imageUrl } from '@/lib/assets';
import { entryPoints } from '@/lib/game/collection';
import { legacyToRpg } from '@/lib/game/stats';
import { RARITY_COLORS } from '@/lib/rarity';

export default function CollectionView() {
  const { collection, ready } = useGame();
  const names = Object.keys(collection);
  const total = names.reduce((sum, n) => sum + entryPoints(collection[n]), 0);

  return (
    <div className="gacha-container collection-page">
      <h2 className="collection-title">⚔ LA TUA COLLEZIONE</h2>

      {!ready && <div className="collection-empty">Caricamento collezione...</div>}
      {ready && names.length === 0 && (
        <div className="collection-empty">Nessuna carta collezionata.<br />Usa il gacha per iniziare!</div>
      )}

      {names.map((name) => {
        const c = collection[name];
        const s = c.stats_rpg ?? legacyToRpg(c.stats);
        const color = RARITY_COLORS[c.rarity] ?? '#fff';
        return (
          <Link key={name} href={`/?author=${encodeURIComponent(name)}`} className="collection-row" style={{ borderColor: color }}>
            <SafeImg src={imageUrl(name)} />
            <div>
              <div className="collection-row-name">{name} <span style={{ color }}>Lv.{c.level ?? 1}</span></div>
              <div className="collection-row-rarity">{c.rarity}</div>
              <div className="collection-row-stats">ATK:{s.attacco} VITA:{s.vita} DIF:{s.difesa} SPD:{s.velocità}</div>
            </div>
          </Link>
        );
      })}

      {names.length > 0 && <div className="collection-total">Totale carte: {names.length} | Punti: {total}</div>}

      <div className="collection-back">
        <Link href="/" className="gacha-btn">← Torna alla Galleria</Link>
      </div>
    </div>
  );
}
