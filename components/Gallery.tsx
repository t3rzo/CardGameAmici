'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import CardDetail from './CardDetail';
import { CARDS, findCard } from '@/lib/data/cards';

export default function Gallery({ author }: { author: string }) {
  const router = useRouter();
  const card = author ? findCard(author) : undefined;
  const [query, setQuery] = useState(author);
  const [open, setOpen] = useState(false);
  const [searchHidden, setSearchHidden] = useState(false);

  useEffect(() => {
    setQuery(author);
    setSearchHidden(false);
  }, [author]);

  const q = query.trim().toLowerCase();
  const suggestions = q ? CARDS.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 8) : [];

  function go(name: string) {
    setOpen(false);
    router.push(`/?author=${encodeURIComponent(name)}`);
  }

  return (
    <div className="gallery">
      {!searchHidden && (
        <div className="search-container">
          <input
            type="text"
            id="authorInput"
            placeholder="CERCA UN GUERRIERO..."
            autoComplete="off"
            aria-label="Cerca un guerriero"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => { if (e.key === 'Enter' && suggestions[0]) go(suggestions[0].name); }}
          />
          {open && suggestions.length > 0 && (
            <div id="suggestions" style={{ display: 'block' }}>
              {suggestions.map((c) => (
                <div key={c.name} className="sugg-item" onMouseDown={() => go(c.name)}>{c.name}</div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="result-area">
        {card ? (
          <CardDetail key={card.name} card={card} onCyber={() => setSearchHidden(true)} />
        ) : (
          <div className="welcome-banner">
            <h2>✨ BENVENUTO NEL CARDS RPG ✨</h2>
            <p>
              Benvenuto nel gioco! Cerca un guerriero con la barra sopra,<br />
              oppure inizia subito tirando dal <strong>Gacha</strong>!<br /><br />
              Ogni carta ha statistiche uniche: <strong>Attacco</strong>, <strong>Vita</strong>, <strong>Difesa</strong>, <strong>Velocità</strong>.
              Colleziona carte, migliora i livelli, equipaggia armi e combatti nemici!
            </p>
            <div className="welcome-actions">
              <Link href="/gacha" className="gacha-btn single">🎰 Inizia dal Gacha</Link>
              <Link href={`/?author=${encodeURIComponent('Michele Castaldo')}`} className="gacha-btn">📖 Guarda Prima Carta</Link>
            </div>
            <p className="welcome-count">🇮🇹 {CARDS.length} guerrieri disponibili | 8 rarità | Sistema level &amp; equipaggiamenti</p>
          </div>
        )}
      </div>

      <div className="gallery-footer">
        CARD RPG v1.0 — {CARDS.length} GUERRIERI DISPONIBILI |{' '}
        <Link href="/gacha">→ Vai al Gacha ←</Link>
      </div>
    </div>
  );
}
