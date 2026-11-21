'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { OwnedCard } from '@/lib/game/collection';
import { imageUrl } from '@/lib/assets';
import { Glyph } from './RisonanzaUI';

export default function BattleLobby({ roster }: { roster: OwnedCard[] }) {
  const [name, setName] = useState(roster[0]?.card.name ?? '');
  const fighter = roster.find(({ card }) => card.name === name) ?? roster[0];
  return (
    <section className="battle-lobby">
      <div className="battle-landscape"><h1>Combatti</h1></div>
      <div className="battle-loadout">
        {fighter ? <>
          <img key={fighter.card.name} src={imageUrl(fighter.card.name)} alt="" />
          <div><label htmlFor="lobby-fighter">Scegli il tuo combattente</label>
            <select id="lobby-fighter" value={fighter.card.name} onChange={event => setName(event.target.value)}>
              {roster.map(({ card }) => <option key={card.name}>{card.name}</option>)}
            </select>
            <p>Livello {fighter.entry.level} · Attacco {fighter.card.stats.attack} · Difesa {fighter.card.stats.defense}</p>
          </div>
          <Link className="battle-enter" href={`/battle?card=${encodeURIComponent(fighter.card.name)}`}>Entra in arena <Glyph name="arrow" /></Link>
        </> : <>
          <div><h2>Evoca il tuo primo combattente</h2><p>Per entrare in arena ti serve una carta nella collezione.</p></div>
          <Link className="battle-enter" href="/summon">Vai alle evocazioni <Glyph name="arrow" /></Link>
        </>}
      </div>
    </section>
  );
}
