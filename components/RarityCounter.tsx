'use client';

import { useGame } from './GameProvider';
import { RARITIES, RARITY_COLORS } from '@/lib/rarity';

export default function RarityCounter() {
  const { collection } = useGame();
  const counts: Partial<Record<string, number>> = {};
  for (const entry of Object.values(collection)) counts[entry.rarity] = (counts[entry.rarity] ?? 0) + 1;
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
