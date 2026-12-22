'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import { bannerRates, bannerTenPullRates } from '../../lib/game/banner-rates';
import { imageUrl } from '../../lib/assets';
import { applyImageFallback } from '../SafeImg';

const rates = bannerRates();
const tenPullByName = new Map(bannerTenPullRates().map(({ card, percentage: rate }) => [card.name, rate]));
const percentage = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 3 });

export default function BannerCharacters({ defaultOpen = false }: { defaultOpen?: boolean } = {}) {
  const search = useId();
  const [query, setQuery] = useState('');
  const filtered = rates.filter(({ card }) => card.name.toLocaleLowerCase('it-IT').includes(query.trim().toLocaleLowerCase('it-IT')));
  return <details className="rs-banner-characters" open={defaultOpen}>
    <summary>Controlla rate personaggi<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></summary>
    <div className="rs-banner-catalog">
      <h2>I personaggi del banner</h2>
      <p>Probabilità per una singola evocazione e per le prime nove carte di x10. La decima carta segue la garanzia pesata Raro o superiore (colonna ×10).</p>
      <p>Seleziona un personaggio per aprire la scheda completa con statistiche, equipaggiamento e passive.</p>
      <label htmlFor={search}>Cerca un personaggio nel banner</label>
      <input id={search} type="search" placeholder="Nome del personaggio…" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="rs-banner-list-heading"><span>Personaggio</span><span>x1 · 10ª x10</span></div>
      {filtered.length ? <ul>{filtered.map(({ card, percentage: rate }) => {
        const tenRate = tenPullByName.get(card.name) ?? 0;
        return <li key={card.name}>
          <Link className="rs-banner-character" href={`/gallery?author=${encodeURIComponent(card.name)}`}>
            <img src={imageUrl(card.name)} alt="" width="48" height="60" loading="lazy" onError={event => applyImageFallback(event.currentTarget)} />
            <span className="rs-banner-character-name"><strong>{card.name}</strong><small>{card.rarity.replace('-', ' ')}</small></span>
            <span className="rs-banner-percentage">{percentage.format(rate)}%<small> · 10ª: {percentage.format(tenRate)}%</small></span>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>
          </Link>
        </li>;
      })}</ul> : <p role="status" className="rs-banner-empty">Nessun personaggio corrisponde alla ricerca.</p>}
    </div>
  </details>;
}
