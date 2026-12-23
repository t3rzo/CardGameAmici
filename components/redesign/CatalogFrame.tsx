'use client';

import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { sfxConfirm, sfxHover } from '@/lib/audio/global-sfx';
import { xpToReach } from '@/lib/game/battle';
import { useGame } from '../GameProvider';
import AudioQuickControl from './AudioQuickControl';
import FullscreenButton from './FullscreenButton';
import { Glyph, RollingNumber } from './RisonanzaUI';
import RisonanzaPanels from './RisonanzaPanels';
import './risonanza.css';
import './catalog.css';

const destinations = [
  { href: '/hub', name: 'Hub', icon: 'home' },
  { href: '/gallery', name: 'Galleria', icon: 'cards' },
  { href: '/summon', name: 'Evoca', icon: 'star' },
  { href: '/battle', name: 'Combatti', icon: 'sword' },
  { href: '/collection', name: 'Collezione', icon: 'gem' },
] as const;

export default function CatalogFrame({ children, activePath = '/gallery' }: { children: ReactNode; activePath?: '/gallery' | '/collection' | '/battle' | '/multiplayer' }) {
  const game = useGame();
  const isBattleActive = activePath === '/battle' || activePath === '/multiplayer';
  const level = game.save.level;
  const xpNeeded = xpToReach(level + 1);
  const currentXp = Math.max(0, Math.min(xpNeeded, Math.floor(game.save.xp ?? 0)));
  const xpPct = xpNeeded > 0 ? Math.min(100, Math.round((currentXp / xpNeeded) * 100)) : 0;
  const dustCount = game.resonanceDust ?? 0;

  return (
    <div className={`rs rs-catalog${activePath === '/collection' ? ' rs-collection' : ''}${activePath === '/battle' ? ' rs-combat' : ''}${activePath === '/multiplayer' ? ' rs-combat rs-multiplayer' : ''}`}>
      <div id="flash-overlay" aria-hidden="true" />
      <header className="rs-header">
        <Link className="rs-brand" href="/hub" aria-label="CardGameAmici, apri l’hub" onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()}>
          <span className="rs-brand-crest" aria-hidden="true"><Glyph name="star" size={32} /></span>
          <span>amici<span className="rs-brand-dot">.</span><small>CardGameAmici</small></span>
        </Link>
        <nav className="rs-top-nav" aria-label="Schermate principali">
          <Link href="/hub" onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()}>Il tuo mondo</Link>
          <Link href="/battle" aria-current={isBattleActive ? 'page' : undefined} onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()}>Combatti</Link>
          <Link href="/summon" onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()}>Evocazioni</Link>
          <Link href="/gallery" aria-current={activePath === '/gallery' ? 'page' : undefined} onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()}>Galleria</Link>
          <Link href="/collection" aria-current={activePath === '/collection' ? 'page' : undefined} onMouseEnter={() => sfxHover()} onClick={() => sfxConfirm()}>Collezione</Link>
        </nav>
        <div className="rs-wallet">
          <div className="rs-currency" aria-label={`Saldo ${game.currency} Fragment`}>
            <span className="rs-currency-crest" aria-hidden="true"><Glyph name="gem" size={22} /></span>
            <RollingNumber value={game.currency} />
            <span className="rs-currency-label">Fragment</span>
          </div>
          {dustCount > 0 && (
            <div className="rs-dust-pill" aria-label={`${dustCount} Polvere di Risonanza`} title="Polvere di Risonanza">
              <span className="rs-dust-icon" aria-hidden="true"><Glyph name="star" size={16} /></span>
              <strong>{new Intl.NumberFormat('it-IT').format(dustCount)}</strong>
              <span className="rs-dust-label">Polvere</span>
            </div>
          )}
          <AudioQuickControl />
          <FullscreenButton />
          <RisonanzaPanels />
          <div
            className="rs-level-pill"
            aria-label={`Livello ${level}`}
            title={`${game.fighterName ? `${game.fighterName} · ` : ''}Livello ${level} — ${currentXp}/${xpNeeded} XP`}
          >
            <span className="rs-level-crest" aria-hidden="true">
              <small>Lv.</small>
              <strong>{level}</strong>
            </span>
            <div className="rs-level-meta" aria-hidden="true">
              <div className="rs-level-top">
                <span className="rs-level-name">{game.fighterName || `Livello ${level}`}</span>
                <span className="rs-level-xp-text">{currentXp}/{xpNeeded} XP</span>
              </div>
              <div className="rs-xp-track">
                <span className="rs-xp-fill" style={{ '--xp-pct': `${xpPct}%` } as CSSProperties} />
              </div>
            </div>
          </div>
        </div>
      </header>
      <div className="rs-layout">
        <nav className="rs-rail" aria-label="Navigazione rapida">
          {destinations.map(({ href, name, icon }, index) => (
            <Link
              key={href}
              href={href}
              style={{ '--nav-i': index } as CSSProperties}
              aria-current={href === activePath || (href === '/battle' && isBattleActive) ? 'page' : undefined}
              onMouseEnter={() => sfxHover()}
              onClick={() => sfxConfirm()}
            >
              <span className="rs-rail-icon" aria-hidden="true"><Glyph name={icon} size={22} /></span>
              <span>{name}</span>
            </Link>
          ))}
          <span className="rs-rail-bottom" aria-hidden="true">◇</span>
        </nav>
        <main className="rs-main">
          {game.ready && !game.saving && <p className="rs-save-warning" role="alert">{game.saveWarning ?? 'I progressi non vengono salvati.'}</p>}
          {children}
          <footer className="rs-footer">
            <span>CardGameAmici</span>
            <span>Ogni Amico ha la sua storia.</span>
            <Link className="rs-footer-link" href="/collection#save-tools" onClick={() => sfxConfirm()}>Gestisci il salvataggio</Link>
          </footer>
        </main>
      </div>
    </div>
  );
}
