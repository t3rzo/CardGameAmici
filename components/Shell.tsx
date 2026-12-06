'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import SaveTools from './SaveTools';
import DailyTaskList from './DailyTaskList';
import { collectionPoints, ownedCards } from '@/lib/game/collection';
import { sumStats } from '@/lib/game/stats';
import { imageUrl } from '@/lib/assets';
import { RARITY_COLORS } from '@/lib/rarity';

const TABS = [
  { href: '/hub', label: '✧ Hub' },
  { href: '/gallery', label: '🏠 Galleria' },
  { href: '/summon', label: '🎰 Evocazioni' },
  { href: '/battle', label: '⚔️ Combatti' },
  { href: '/collection', label: '🎒 Collezione' },
] as const;

const THEMES = ['', 'dark-mode', 'light-mode'] as const;

type Panel = 'collection' | 'tasks' | null;

export default function Shell({ children }: { children: ReactNode }) {
  const game = useGame();
  const pathname = usePathname();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [theme, setTheme] = useState(0);

  useEffect(() => {
    document.body.classList.remove('dark-mode', 'light-mode');
    if (THEMES[theme]) document.body.classList.add(THEMES[theme]);
  }, [theme]);

  function openTasks() {
    setPanel('tasks');
  }

  const owned = ownedCards(game.collection);
  const totalPoints = collectionPoints(game.collection);

  return (
    <>
      <div className="scanline-overlay" />
      <div id="flash-overlay" />

      <div className="game-hud">
        <div className="hud-left">
          <div className="player-level">LVL <span>{game.save.level}</span></div>
          <div className="hp-bar-container">
            <span className="hp-bar-label">HP</span>
            <div className="hp-bar-fill" style={{ width: '100%' }} />
            <span className="hp-bar-label">100/100</span>
          </div>
        </div>
        <div className="hud-right">
          <div className="currency-display"><span className="ff-icon">💎</span> <span>{game.currency}</span></div>
          <button type="button" className="ctrl-btn ctrl-tasks" title="Task Giornalieri" aria-label={`Task giornalieri${game.dailyTasks.claimable ? `, ${game.dailyTasks.claimable} premi da riscuotere` : ''}`} onClick={openTasks}>🎁{game.dailyTasks.claimable > 0 && <span className="daily-task-badge" aria-hidden="true">{game.dailyTasks.claimable}</span>}</button>
          <button type="button" className={`ctrl-btn${theme ? ' active' : ''}`} title="Cambia tema" aria-label="Cambia tema" onClick={() => setTheme((t) => (t + 1) % THEMES.length)}>◐</button>
          <button type="button" className="ctrl-btn" title="Collezione" aria-label="Apri la collezione" onClick={() => setPanel('collection')}>📚</button>
        </div>
      </div>

      {game.ready && !game.saving && (
        <div className="save-warning" role="alert">⚠️ {game.saveWarning ?? 'I progressi non vengono salvati'}</div>
      )}

      <nav className="tab-nav">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={`tab${pathname === t.href ? ' active' : ''}`}>{t.label}</Link>
        ))}
      </nav>

      <main className="mode-content">{children}</main>

      <SaveTools />

      <aside className={`collection-panel${panel === 'collection' ? ' open' : ''}`}>
        <h2>⚔ LA TUA COLLEZIONE</h2>
        <div>
          {owned.length === 0 ? (
            <div className="panel-empty">Nessuna carta nella collezione.<br />Tira dal gacha per raccoglierle!</div>
          ) : (
            owned.map(({ card, entry }) => {
              const name = card.name;
              const color = RARITY_COLORS[card.rarity];
              return (
                <div
                  key={name}
                  className="collection-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => { setPanel(null); router.push(`/battle?card=${encodeURIComponent(name)}`); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') router.push(`/battle?card=${encodeURIComponent(name)}`); }}
                >
                  <SafeImg src={imageUrl(name)} />
                  <div>
                    <div className="cc-name">{name} <span style={{ color }}>[{entry.level}]</span></div>
                    <div className="cc-rarity" style={{ color }}>{card.rarity}</div>
                    <div className="collection-stats">⚔{sumStats(card.stats)}pts</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div className="panel-stats">
          <div className="panel-stats-title">STATISTICHE</div>
          <div>Carte: {owned.length}<br />Punti totali: {totalPoints}</div>
        </div>
      </aside>

      <aside className={`tasks-panel${panel === 'tasks' ? ' open' : ''}`}>
        <div className="tasks-header">
          <h3>🎐 TASK GIORNALIERI</h3>
          <button type="button" className="panel-close" aria-label="Chiudi" onClick={() => setPanel(null)}>&times;</button>
        </div>
        <DailyTaskList />
      </aside>

      {panel && <div className="overlay" onClick={() => setPanel(null)} />}
    </>
  );
}
