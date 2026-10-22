'use client';

import Link from 'next/link';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import { imageUrl } from '@/lib/assets';
import { collectionPoints, ownedCards } from '@/lib/game/collection';
import { RARITY_COLORS } from '@/lib/rarity';

export default function CollectionView() {
  const { collection, ready } = useGame();
  const owned = ownedCards(collection);

  return (
    <div className="gacha-container collection-page">
      <h2 className="collection-title">⚔ LA TUA COLLEZIONE</h2>

      {!ready && <div className="collection-empty">Caricamento collezione...</div>}
      {ready && owned.length === 0 && (
        <div className="collection-empty">Nessuna carta collezionata.<br />Usa il gacha per iniziare!</div>
      )}

      {owned.map(({ card, entry }) => {
        const color = RARITY_COLORS[card.rarity];
        const s = card.stats;
        return (
          <Link key={card.name} href={`/?author=${encodeURIComponent(card.name)}`} className="collection-row" style={{ borderColor: color }}>
            <SafeImg src={imageUrl(card.name)} />
            <div>
              <div className="collection-row-name">{card.name} <span style={{ color }}>Lv.{entry.level}</span></div>
              <div className="collection-row-rarity">{card.rarity}</div>
              <div className="collection-row-stats">ATK:{s.attack} VITA:{s.health} DIF:{s.defense} SPD:{s.speed}</div>
            </div>
          </Link>
        );
      })}

      {owned.length > 0 && (
        <div className="collection-total">Totale carte: {owned.length} | Punti: {collectionPoints(collection)}</div>
      )}

      <div className="collection-back">
        <Link href="/" className="gacha-btn">← Torna alla Galleria</Link>
      </div>
    </div>
  );
}
