'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../GameProvider';
import SafeImg from '../SafeImg';
import { TASKS } from '@/lib/data/tasks';
import { collectionPoints, ownedCards } from '@/lib/game/collection';
import { sumStats } from '@/lib/game/stats';
import { imageUrl } from '@/lib/assets';
import { KEYS, readJSON } from '@/lib/storage';
import { Glyph } from './RisonanzaUI';
import './panels.css';
import { CardAura } from './CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';

export default function RisonanzaPanels() {
  const game = useGame();
  const [panel, setPanel] = useState<'tasks' | 'collection' | null>(null);
  const [dayTasks, setDayTasks] = useState<Record<string, boolean>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const owned = ownedCards(game.collection);

  useEffect(() => {
    const el = dialog.current;
    if (!panel || !el) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!el.open) el.showModal();
    return () => { if (el.open) el.close(); document.body.style.overflow = overflow; };
  }, [panel]);

  function close() {
    dialog.current?.close();
    setPanel(null);
    trigger.current?.focus({ preventScroll: true });
  }

  function open(which: 'tasks' | 'collection', button: HTMLButtonElement) {
    trigger.current = button;
    if (which === 'tasks') {
      const all = readJSON<Record<string, Record<string, boolean>> | null>(KEYS.tasks, null) ?? {};
      setDayTasks(all[new Date().toDateString()] ?? {});
    }
    setPanel(which);
  }

  return <>
    <div className="rs-panel-triggers">
      <button type="button" aria-label="Task giornalieri" title="Task giornalieri" onClick={(e) => open('tasks', e.currentTarget)}><Glyph name="bolt" size={19} /></button>
      <button type="button" aria-label="Apri la collezione rapida" title="Collezione rapida" onClick={(e) => open('collection', e.currentTarget)}><Glyph name="cards" size={19} /></button>
    </div>
    {panel && <dialog ref={dialog} className="rs-side-panel" aria-labelledby="rs-panel-title" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) { const r=e.currentTarget.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close(); } }}>
      <header className="rs-panel-heading"><div><p>{panel === 'tasks' ? 'Il tuo percorso' : owned.length === 1 ? '1 carta raccolta' : `${owned.length} carte raccolte`}</p><h2 id="rs-panel-title">{panel === 'tasks' ? 'Task giornalieri' : 'La tua collezione'}</h2></div><button type="button" aria-label="Chiudi pannello" onClick={close} autoFocus><Glyph name="close" /></button></header>
      {panel === 'tasks' ? <ul className="rs-task-list">{TASKS.map((task) => {
        const done = Boolean(dayTasks[task.id]);
        return <li key={task.id}><span className={`rs-task-state${done ? ' is-done' : ''}`} aria-label={done ? 'Completato' : 'Da completare'}>{done ? '✓' : '○'}</span><div><h3>{task.nome}</h3><p>{task.descrizione}</p><span className="rs-task-reward"><Glyph name="gem" size={14} />{task.rewardFf} Fragment</span></div></li>;
      })}</ul> : <>
        <p className="rs-panel-summary">{collectionPoints(game.collection)} punti totali. Scegli una carta per combattere.</p>
        {owned.length ? <ul className="rs-panel-cards">{owned.map(({ card, entry }) => <li key={card.name}><Link href={`/battle?card=${encodeURIComponent(card.name)}`} onClick={close}><span className="rs-panel-portrait"><SafeImg src={imageUrl(card.name)} alt="" /><CardAura card={card} quiet /></span><div><h3>{card.name}</h3><p>{rarityPresentation(card).label} · Livello {entry.level}</p><span>{sumStats(card.stats)} punti</span></div><Glyph name="sword" size={18} /></Link></li>)}</ul> : <div className="rs-panel-empty"><Glyph name="cards" size={32} /><p>La tua collezione inizia con un’evocazione.</p><Link href="/summon" className="rs-action" onClick={close}><span>Vai alle evocazioni</span></Link></div>}
        <Link href="/collection" className="rs-panel-album" onClick={close}>Apri l’album completo</Link>
      </>}
    </dialog>}
  </>;
}
