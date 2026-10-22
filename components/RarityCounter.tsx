'use client';

import { useGame } from './GameProvider';
import { ownedCards } from '@/lib/game/collection';
import { RARITIES, RARITY_COLORS } from '@/lib/rarity';

export default function RarityCounter() {
  const { collection } = useGame();
  const counts: Partial<Record<string, number>> = {};
  for (const { card } of ownedCards(collection)) counts[card.rarity] = (counts[card.rarity] ?? 0) + 1;
  return (
    <div className="rarities-counter">
      {RARITIES.map((r) => (
        <div key={r} className="rc-item">
          <div className="rc-dot" style={{ background: RARITY_COLORS[r] }} />
          {r}
          <span className="rc-count">{counts[r] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}
