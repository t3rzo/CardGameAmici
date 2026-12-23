'use client';

import Link from 'next/link';
import { getImageProps } from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import CardDetail from './CardDetail';
import SafeImg from './SafeImg';
import { useGame } from './GameProvider';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import { CardAura } from './redesign/CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import { CARDS, findCard } from '@/lib/data/cards';
import { imageUrl } from '@/lib/assets';
import { isOwned } from '@/lib/game/collection';
import { RARITIES, RARITY_COLORS, type Rarity } from '@/lib/rarity';

export default function Gallery({ author }: { author: string }) {
  const router = useRouter();
  const game = useGame();
  const card = author ? findCard(author) : undefined;
  const [query, setQuery] = useState(author);
  const [rarity, setRarity] = useState<Rarity | ''>('');
  const [open, setOpen] = useState(false);
  const [searchHidden, setSearchHidden] = useState(false);

  useEffect(() => {
    setQuery(author);
    setSearchHidden(false);
    setOpen(false);
  }, [author]);

  const q = query.trim().toLowerCase();
  const matches = CARDS.filter((item) => item.name.toLowerCase().includes(q));
  const visible = matches.filter((item) => !rarity || item.rarity === rarity);

  function search(event: FormEvent) {
    event.preventDefault();
    const first = card ? matches[0] : visible[0];
    if (first) { setOpen(false); router.push(`/gallery?author=${encodeURIComponent(first.name)}`); }
  }
  function reset() {
    setQuery(''); setRarity(''); setOpen(false);
    if (author) router.push('/gallery');
  }

  return (
    <CatalogFrame>
      {card ? (
        <div className="rs-detail-shell">
          <div className="rs-detail-breadcrumb">
            <Link className="rs-back-link" href="/gallery">← Tutti gli Amici</Link>
            {!searchHidden && (
              <form
                role="search"
                onSubmit={search}
                className="rs-catalog-search"
                style={{ maxWidth: 280 }}
                onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}
              >
                <div className="rs-search-field">
                  <input
                    id="rs-author-input"
                    type="search"
                    autoComplete="off"
                    placeholder="Cerca un altro Amico…"
                    value={query}
                    onFocus={() => setOpen(true)}
                    onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
                    aria-controls={open && q && matches.length ? 'rs-search-matches' : undefined}
                  />
                  <button type="submit" aria-label="Apri il primo risultato" disabled={!matches.length}><Glyph name="arrow" size={18} /></button>
                </div>
                {open && q && matches.length > 0 && <ul id="rs-search-matches" className="rs-search-matches" aria-label="Amici trovati">
                  {matches.slice(0, 8).map((item) => <li key={item.name}><Link href={`/gallery?author=${encodeURIComponent(item.name)}`} onClick={() => setOpen(false)}>{item.name}<span>{rarityPresentation(item).label}</span></Link></li>)}
                </ul>}
                {open && q && matches.length === 0 && <p className="rs-search-no-match" role="status">Nessun Amico con questo nome.</p>}
              </form>
            )}
          </div>
          <CardDetail key={card.name} card={card} onCyber={() => setSearchHidden(true)} />
        </div>
      ) : (
        <div className="rs-gallery-shell">
          <header className="rs-gallery-topbar">
            <div className="rs-gallery-topbar-title">
              <h1>Galleria</h1>
              <span className="rs-gallery-count-pill" role="status" aria-live="polite">
                {visible.length}/{CARDS.length} Amici · {RARITIES.length} rarità
              </span>
            </div>
            <div className="rs-gallery-topbar-controls">
              <form role="search" onSubmit={search} className="rs-catalog-search">
                <div className="rs-search-field">
                  <input id="rs-author-input" type="search" autoComplete="off" aria-label="Cerca un Amico" placeholder="Cerca nome, duo, storia…"
                    value={query} onChange={(event) => setQuery(event.target.value)} />
                  <button type="submit" aria-label="Apri il primo risultato" disabled={!visible.length}><Glyph name="arrow" size={18} /></button>
                </div>
              </form>
              <div className="rs-rarity-filter">
                <select id="rs-rarity" aria-label="Filtra per rarità" value={rarity} onChange={(event) => setRarity(event.target.value as Rarity | '')}>
                  <option value="">Tutte le rarità</option>{RARITIES.map((item) => <option key={item} value={item}>{item.replace('-', ' ')}</option>)}
                </select>
              </div>
              {(q || rarity) && <button type="button" className="rs-company-reset" onClick={reset}>Reset</button>}
            </div>
          </header>

          <div className="rs-app-scroll-pane" aria-label="Catalogo degli Amici">
            {author && <p className="rs-catalog-notice" role="status">Nessun Amico corrisponde a “{author}”. Cerca un altro nome o <button type="button" onClick={reset}>torna al catalogo</button>.</p>}
            {visible.length ? <div className="rs-catalog-grid">
              {visible.map((item, index) => {
                const owned = isOwned(game.collection, item.name);
                const { props: portrait } = getImageProps({ src: imageUrl(item.name), alt: '', width: 600, height: 750, priority: index < 4, sizes: '(max-width: 580px) 45vw, (max-width: 1000px) 40vw, 25vw' });
                return <Link className="rs-catalog-card" key={item.name} href={`/gallery?author=${encodeURIComponent(item.name)}`} onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()} style={{ '--card-rarity': RARITY_COLORS[item.rarity], '--portrait-position': item.name === 'Umberto Cesarini' ? '15% 50%' : undefined } as CSSProperties}>
                  <div className="rs-catalog-portrait"><SafeImg {...portrait} loading={index < 4 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : undefined} /><CardAura card={item} /><span className="rs-catalog-rarity">{rarityPresentation(item).label}</span></div>
                  <div className="rs-catalog-caption"><h2>{item.name}</h2><p>{owned ? 'Nella collezione' : 'Da incontrare'}</p><Glyph name="arrow" size={17} /></div>
                </Link>;
              })}
            </div> : <section className="rs-catalog-empty"><Glyph name="cards" size={42} /><h2>Nessun incontro, per ora.</h2><p>Prova un altro nome o scegli una rarità diversa.</p><button className="rs-action rs-action-secondary" type="button" onClick={reset}><span>Mostra tutti gli Amici</span></button></section>}
          </div>
        </div>
      )}
    </CatalogFrame>
  );
}
