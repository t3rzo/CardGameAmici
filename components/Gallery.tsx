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
  const [missingOnly, setMissingOnly] = useState(false);
  const [open, setOpen] = useState(false);
  const [searchHidden, setSearchHidden] = useState(false);

  useEffect(() => {
    setQuery(author);
    setSearchHidden(false);
    setOpen(false);
  }, [author]);

  const q = query.trim().toLowerCase();
  const matches = CARDS.filter((item) => item.name.toLowerCase().includes(q));
  const visible = matches.filter((item) => (!rarity || item.rarity === rarity) && (!missingOnly || !isOwned(game.collection, item.name)));

  function search(event: FormEvent) {
    event.preventDefault();
    const first = card ? matches[0] : visible[0];
    if (first) { setOpen(false); router.push(`/gallery?author=${encodeURIComponent(first.name)}`); }
  }
  function reset() {
    setQuery(''); setRarity(''); setMissingOnly(false); setOpen(false);
    if (author) router.push('/gallery');
  }

  return (
    <CatalogFrame>
      {card ? <div className="rs-detail-breadcrumb"><Link className="rs-back-link" href="/gallery">Tutti gli Amici</Link></div> : <header className="rs-catalog-intro">
        <div>
          <h1>Galleria degli Amici</h1>
          <p>Cerca un Amico e apri la carta per scoprirne le statistiche.</p>
        </div>
        <span className="rs-catalog-total">{CARDS.length} Amici <span aria-hidden="true">/</span> {RARITIES.length} rarità</span>
      </header>}

      {!searchHidden && <div className="rs-catalog-tools">
        <form role="search" onSubmit={search} className="rs-catalog-search"
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
          <label htmlFor="rs-author-input">Cerca un Amico</label>
          <div className="rs-search-field">
            <input id="rs-author-input" type="search" autoComplete="off" placeholder="Un nome, un duo, una storia…"
              value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
              aria-controls={card && open && q && matches.length ? 'rs-search-matches' : undefined} />
            <button type="submit" aria-label="Apri il primo risultato" disabled={!(card ? matches.length : visible.length)}><Glyph name="arrow" size={20} /></button>
          </div>
          {card && open && q && matches.length > 0 && <ul id="rs-search-matches" className="rs-search-matches" aria-label="Amici trovati">
            {matches.slice(0, 8).map((item) => <li key={item.name}><Link href={`/gallery?author=${encodeURIComponent(item.name)}`} onClick={() => setOpen(false)}>{item.name}<span>{rarityPresentation(item).label}</span></Link></li>)}
          </ul>}
          {card && open && q && matches.length === 0 && <p className="rs-search-no-match" role="status">Nessun Amico con questo nome. Prova un’altra ricerca.</p>}
        </form>
        {!card && <div className="rs-rarity-filter"><label htmlFor="rs-rarity">Rarità</label><select id="rs-rarity" value={rarity} onChange={(event) => setRarity(event.target.value as Rarity | '')}>
          <option value="">Tutte le rarità</option>{RARITIES.map((item) => <option key={item} value={item}>{item.replace('-', ' ')}</option>)}
        </select></div>}
        {!card && <button type="button" className="archive-toggle" aria-pressed={missingOnly} onClick={() => setMissingOnly(value => !value)}>Solo mancanti</button>}
      </div>}

      {card ? <CardDetail key={card.name} card={card} onCyber={() => setSearchHidden(true)} /> : <>
        {author && <p className="rs-catalog-notice" role="status">Nessun Amico corrisponde a “{author}”. Cerca un altro nome o <button type="button" onClick={reset}>torna al catalogo</button>.</p>}
        <div className="rs-catalog-summary"><p role="status" aria-live="polite">{visible.length} {visible.length === 1 ? 'Amico da scoprire' : 'Amici da scoprire'}</p>{(q || rarity || missingOnly) && <button type="button" onClick={reset}>Cancella i filtri</button>}</div>
        {visible.length ? <div className="rs-catalog-grid">
          {visible.map((item, index) => {
            const owned = isOwned(game.collection, item.name);
            const { props: portrait } = getImageProps({ src: imageUrl(item.name), alt: '', width: 600, height: 750, priority: index < 4, sizes: '(max-width: 580px) 45vw, (max-width: 1000px) 40vw, 25vw' });
            return <Link className="rs-catalog-card" key={item.name} href={`/gallery?author=${encodeURIComponent(item.name)}`} style={{ '--card-rarity': RARITY_COLORS[item.rarity], '--portrait-position': item.name === 'Umberto Cesarini' ? '15% 50%' : undefined } as CSSProperties}>
              <div className="rs-catalog-portrait"><SafeImg {...portrait} loading={index < 4 ? 'eager' : 'lazy'} fetchPriority={index === 0 ? 'high' : undefined} /><CardAura card={item} /><span className="rs-catalog-rarity">{rarityPresentation(item).label}</span></div>
              <div className="rs-catalog-caption"><h2>{item.name}</h2><p>{owned ? 'Nella collezione' : 'Da incontrare'}</p><Glyph name="arrow" size={17} /></div>
            </Link>;
          })}
        </div> : <section className="rs-catalog-empty"><Glyph name="cards" size={42} /><h2>Nessun incontro, per ora.</h2><p>Prova un altro nome o scegli una rarità diversa.</p><button className="rs-action rs-action-secondary" type="button" onClick={reset}><span>Mostra tutti gli Amici</span></button></section>}
        <aside className="rs-catalog-invitation"><div><h2>Il prossimo incontro ti aspetta.</h2><p>Entra nelle evocazioni per ampliare la tua compagnia.</p></div><Link href="/summon" className="rs-action"><span>Vai alle evocazioni <Glyph name="star" size={18} /></span></Link></aside>
      </>}
    </CatalogFrame>
  );
}
