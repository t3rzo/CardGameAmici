'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useGame } from '../GameProvider';
import { Glyph, RollingNumber } from './RisonanzaUI';
import RisonanzaPanels from './RisonanzaPanels';
import './risonanza.css';
import './catalog.css';

const destinations = [
  { href: '/hub', name: 'Hub', icon: 'home' },
  { href: '/gallery', name: 'Galleria', icon: 'cards' },
  { href: '/summon', name: 'Evoca', icon: 'star' },
  { href: '/battle', name: 'Combatti', icon: 'sword' },
  { href: '/collection', name: 'Collezione', icon: 'cards' },
] as const;

export default function CatalogFrame({ children, activePath = '/gallery' }: { children: ReactNode; activePath?: '/gallery' | '/collection' | '/battle' }) {
  const game = useGame();
  return (
    <div className={`rs rs-catalog${activePath === '/collection' ? ' rs-collection' : ''}${activePath === '/battle' ? ' rs-combat' : ''}`}>
      <div id="flash-overlay" aria-hidden="true" />
      <header className="rs-header">
        <Link className="rs-brand" href="/hub" aria-label="CardGameAmici, apri l’hub">
          <Glyph name="star" size={30} /><span>amici<span className="rs-brand-dot">.</span><small>CardGameAmici</small></span>
        </Link>
        <nav className="rs-top-nav" aria-label="Schermate principali">
          <Link href="/hub">Il tuo mondo</Link><Link href="/summon">Evocazioni</Link><Link href="/gallery" aria-current={activePath === '/gallery' ? 'page' : undefined}>Galleria</Link><Link href="/collection" aria-current={activePath === '/collection' ? 'page' : undefined}>Collezione</Link>
        </nav>
        <div className="rs-wallet">
          <div className="rs-currency" aria-label={`Saldo ${game.currency} Fragment`}><Glyph name="gem" size={19} /><RollingNumber value={game.currency} /><span className="rs-currency-label">Fragment</span></div>
          <RisonanzaPanels />
          <span className="rs-avatar" aria-label={`Livello ${game.save.level}`}>{game.save.level}</span>
        </div>
      </header>
      <div className="rs-layout">
        <nav className="rs-rail" aria-label="Navigazione rapida">
          {destinations.map(({ href, name, icon }) => <Link key={href} href={href} aria-current={href === activePath ? 'page' : undefined}><Glyph name={icon} /><span>{name}</span></Link>)}
          <span className="rs-rail-bottom" aria-hidden="true">◇</span>
        </nav>
        <main className="rs-main">
          {game.ready && !game.saving && <p className="rs-save-warning" role="alert">{game.saveWarning ?? 'I progressi non vengono salvati.'}</p>}
          {children}
          <footer className="rs-footer"><span>CardGameAmici</span><Link href="/collection#save-tools">Gestisci il salvataggio</Link></footer>
        </main>
      </div>
    </div>
  );
}
