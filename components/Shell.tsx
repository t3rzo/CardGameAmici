'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useGame } from './GameProvider';
import SafeImg from './SafeImg';
import { TASKS } from '@/lib/data/tasks';
import { collectionPoints, ownedCards } from '@/lib/game/collection';
import { sumStats } from '@/lib/game/stats';
import { imageUrl } from '@/lib/assets';
import { RARITY_COLORS } from '@/lib/rarity';
import { KEYS, readJSON } from '@/lib/storage';

const TABS = [
  { href: '/', label: '🏠 Galleria' },
  { href: '/gacha', label: '🎰 Gacha' },
  { href: '/battle', label: '⚔️ Combatti' },
  { href: '/collection', label: '🎒 Collezione' },
] as const;

const THEMES = ['', 'dark-mode', 'light-mode'] as const;

type Panel = 'collection' | 'tasks' | null;
type DayTasks = Record<string, boolean>;

export default function Shell({ children }: { children: ReactNode }) {
  const game = useGame();
  const pathname = usePathname();
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [theme, setTheme] = useState(0);
  const [dayTasks, setDayTasks] = useState<DayTasks>({});
  const [backupMessage, setBackupMessage] = useState('');

  useEffect(() => {
    document.body.classList.remove('dark-mode', 'light-mode');
    if (THEMES[theme]) document.body.classList.add(THEMES[theme]);
  }, [theme]);

  function openTasks() {
    const all = readJSON<Record<string, DayTasks> | null>(KEYS.tasks, null) ?? {};
    setDayTasks(all[new Date().toDateString()] ?? {});
    setPanel('tasks');
  }

  function downloadBackup() {
    const result = game.exportBackup();
    if (!result.ok) {
      setBackupMessage(result.reason === 'conflict'
        ? 'La partita è cambiata in un’altra scheda. Ricarica la pagina prima di esportare.'
        : 'Backup non disponibile: impossibile leggere un salvataggio valido. Ricarica la pagina per riprovare.');
      return;
    }
    let url: string | undefined;
    const link = document.createElement('a');
    try {
      url = URL.createObjectURL(new Blob([result.raw], { type: 'application/json' }));
      link.href = url;
      link.download = `cardgameamici-backup-${new Date().toISOString().replace(/:/g, '-')}.json`;
      document.body.appendChild(link);
      link.click();
      setBackupMessage('Download avviato. Conserva il file per recuperare il tuo ultimo salvataggio.');
    } catch {
      setBackupMessage('Impossibile avviare il download del backup. Riprova da questo browser.');
    } finally {
      link.remove();
      // Lascia al browser il tempo di acquisire il file prima di liberare la risorsa.
      if (url) {
        const downloadUrl = url;
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      }
    }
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
          <button type="button" className="ctrl-btn ctrl-tasks" title="Task Giornalieri" aria-label="Task giornalieri" onClick={openTasks}>🎁</button>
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

      <section className="save-backup" aria-label="Backup del salvataggio">
        <button type="button" onClick={downloadBackup} aria-describedby="backup-description">💾 Scarica backup</button>
        <p id="backup-description">Scarica una copia dell’ultimo salvataggio su questo dispositivo. I progressi non salvati sono esclusi. La partita non viene modificata.</p>
        <p role="status">{backupMessage}</p>
      </section>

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
        {TASKS.map((t) => {
          const done = Boolean(dayTasks[t.id]);
          return (
            <div key={t.id} className={`task-row${done ? ' done' : ''}`}>
              <span className="task-icon">{t.icon}</span>
              <div className="task-text">
                <div className="task-name">{t.nome}</div>
                <div className="task-desc">{t.descrizione}</div>
              </div>
              <div className="task-reward">{done ? '✓' : '○'} {t.rewardFf}💎</div>
            </div>
          );
        })}
      </aside>

      {panel && <div className="overlay" onClick={() => setPanel(null)} />}
    </>
  );
}
