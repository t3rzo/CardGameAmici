'use client';

import Link from 'next/link';
import { getImageProps } from 'next/image';
import { useState, type CSSProperties } from 'react';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import SaveTools from './SaveTools';
import CatalogFrame from './redesign/CatalogFrame';
import { Glyph } from './redesign/RisonanzaUI';
import { CardAura } from './redesign/CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { imageUrl } from '@/lib/assets';
import { CARDS } from '@/lib/data/cards';
import { collectionPoints, ownedCards } from '@/lib/game/collection';
import { RARITY_COLORS } from '@/lib/rarity';
import './redesign/collection.css';

export default function CollectionView() {
  const { collection, ready } = useGame();
  const [order, setOrder] = useState('acquired');
  const owned = ownedCards(collection);
  if (order === 'level') owned.sort((a, b) => b.entry.level - a.entry.level);
  if (order === 'name') owned.sort((a, b) => a.card.name.localeCompare(b.card.name, 'it'));
  const progress = CARDS.length ? Math.min(100, owned.length / CARDS.length * 100) : 0;

  return (
    <CatalogFrame activePath="/collection">
      <header className="rs-company-heading">
        <div><h1>La tua collezione</h1><p>Livelli e statistiche degli Amici che hai raccolto.</p></div>
        <a href="#save-tools" className="rs-company-backup-link">Backup del salvataggio</a>
      </header>
      <div className="rs-company-summary">
        <div><strong>{owned.length}<span>/{CARDS.length}</span></strong><span>Amici collezionati</span></div>
        <div className="rs-company-progress" role="progressbar" aria-label="Completamento collezione" aria-valuenow={owned.length} aria-valuemin={0} aria-valuemax={CARDS.length}><span style={{ width: `${progress}%` }} /></div>
        <p><strong>{collectionPoints(collection)}</strong> punti complessivi</p>
      </div>

      {!ready && <p role="status" className="rs-company-loading">Caricamento della collezione…</p>}
      {ready && owned.length === 0 && <section className="rs-company-empty">
        <Glyph name="cards" size={44} /><h2>Il primo incontro ti aspetta.</h2><p>Le carte che raccogli appariranno qui, insieme ai loro livelli e alle statistiche.</p>
        <Link href="/summon" className="rs-action"><span>Entra nelle evocazioni <Glyph name="star" size={18} /></span></Link>
      </section>}

      {owned.length > 0 && <label className="company-sort">Ordina le carte
        <select value={order} onChange={event => setOrder(event.target.value)}>
          <option value="acquired">Ordine di acquisizione</option><option value="level">Livello più alto</option><option value="name">Nome A–Z</option>
        </select>
      </label>}
      {owned.length > 0 && <div className="rs-company-grid">{owned.map(({ card, entry }, index) => {
        const { props: portrait } = getImageProps({ src: imageUrl(card.name), alt: '', width: 360, height: 450, priority: index < 2, sizes: '(max-width: 580px) 90px, 122px' });
        return <Link key={card.name} href={`/gallery?author=${encodeURIComponent(card.name)}`} className="rs-company-card" style={{ '--card-rarity': RARITY_COLORS[card.rarity], '--portrait-position': card.name === 'Umberto Cesarini' ? '15% 50%' : undefined } as CSSProperties}>
          <div className="rs-company-portrait"><SafeImg {...portrait} loading={index < 2 ? 'eager' : 'lazy'} /><CardAura card={card} /></div>
          <div className="rs-company-card-heading"><span className="rs-company-rarity">{rarityPresentation(card).label}</span><h2>{card.name}</h2><span className="rs-company-level">Livello {entry.level}</span></div>
          <dl className="rs-company-stats"><div><dt>Attacco</dt><dd>{card.stats.attack}</dd></div><div><dt>Vita</dt><dd>{card.stats.health}</dd></div><div><dt>Difesa</dt><dd>{card.stats.defense}</dd></div><div><dt>Velocità</dt><dd>{card.stats.speed}</dd></div></dl>
          <span className="rs-company-card-link">Vedi carta <Glyph name="arrow" size={16} /></span>
        </Link>;
      })}</div>}
      <div className="rs-company-gallery"><Link href="/gallery">Esplora tutti gli Amici</Link><Glyph name="arrow" size={16} /></div>
      <SaveTools appearance="risonanza" />
    </CatalogFrame>
  );
}
