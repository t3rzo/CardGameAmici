'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useGame } from '../GameProvider';
import SafeImg from '../SafeImg';
import DailyTaskList from '../DailyTaskList';
import { collectionPoints, ownedCards } from '@/lib/game/collection';
import { characterPassives } from '@/lib/data/passives';
import { passiveDensity, passiveVisualMeta } from '@/lib/passive-format';
import { sumStats } from '@/lib/game/stats';
import { imageUrl } from '@/lib/assets';
import PassiveText from '../PassiveText';
import { Glyph } from './RisonanzaUI';
import './passives.css';
import './panels.css';
import { CardAura } from './CardAura';
import { rarityPresentation } from '@/lib/rarity-presentation';

export default function RisonanzaPanels() {
  const game = useGame();
  const [panel, setPanel] = useState<'tasks' | 'collection' | null>(null);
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
    setPanel(which);
  }

  return <>
    <div className="rs-panel-triggers">
      <button type="button" aria-label={`Task giornalieri${game.dailyTasks.claimable ? `, ${game.dailyTasks.claimable} premi da riscuotere` : ''}`} title="Task giornalieri" onClick={(e) => open('tasks', e.currentTarget)}><Glyph name="bolt" size={19} />{game.dailyTasks.claimable > 0 && <span className="daily-task-badge" aria-hidden="true">{game.dailyTasks.claimable}</span>}</button>
      <button type="button" aria-label="Apri la collezione rapida" title="Collezione rapida" onClick={(e) => open('collection', e.currentTarget)}><Glyph name="cards" size={19} /></button>
    </div>
    {panel && <dialog ref={dialog} className="rs-side-panel" aria-labelledby="rs-panel-title" onCancel={(e) => { e.preventDefault(); close(); }} onClick={(e) => { if (e.target === e.currentTarget) { const r=e.currentTarget.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close(); } }}>
      <header className="rs-panel-heading"><div><p>{panel === 'tasks' ? 'Il tuo percorso' : owned.length === 1 ? '1 carta raccolta' : `${owned.length} carte raccolte`}</p><h2 id="rs-panel-title">{panel === 'tasks' ? 'Task giornalieri' : 'La tua collezione'}</h2></div><button type="button" aria-label="Chiudi pannello" onClick={close} autoFocus><Glyph name="close" /></button></header>
      {panel === 'tasks' ? <DailyTaskList /> : <>
        <p className="rs-panel-summary">{collectionPoints(game.collection)} punti totali. Scegli una carta per combattere.</p>
        {owned.length ? <ul className="rs-panel-cards">{owned.map(({ card, entry }) => {
          const passives = characterPassives(card.name);
          const density = passiveDensity(passives.length);
          return <li key={card.name}>
            <Link href={`/battle?card=${encodeURIComponent(card.name)}`} className="rs-panel-card-link" onClick={close}>
              <div className="rs-panel-card-top">
                <span className="rs-panel-portrait"><SafeImg src={imageUrl(card.name)} alt="" /><CardAura card={card} quiet /></span>
                <div className="rs-panel-card-meta">
                  <h3>{card.name}</h3>
                  <p className="rs-panel-card-sub">{rarityPresentation(card).label} · Livello {entry.level}</p>
                  <span className="rs-panel-card-pts">{sumStats(card.stats)} punti</span>
                </div>
                <Glyph name="sword" size={18} />
              </div>
              {passives.length > 0 && (
                <div className="rs-panel-passives" data-density={density}>
                  {passives.map((p) => {
                    const pMeta = passiveVisualMeta(p);
                    return (
                      <div key={p.id} className="rs-panel-passive" data-tone={pMeta.tone} title={`${p.name}: ${p.effect}`}>
                        <div className="rs-panel-passive-head">
                          <strong className="rs-panel-passive-name">{p.name}</strong>
                          <span className="rs-panel-passive-cat">{pMeta.category}</span>
                        </div>
                        <p className="rs-panel-passive-effect"><PassiveText text={p.effect} /></p>
                      </div>
                    );
                  })}
                </div>
              )}
            </Link>
          </li>;
        })}</ul> : <div className="rs-panel-empty"><Glyph name="cards" size={32} /><p>La tua collezione inizia con un’evocazione.</p><Link href="/summon" className="rs-action" onClick={close}><span>Vai alle evocazioni</span></Link></div>}
        <div className="rs-panel-links">
          <Link href="/collection" className="rs-panel-album" onClick={close}>Apri l’album completo</Link>
          <Link href="/collection#save-tools" className="rs-panel-album" onClick={close}>Backup / Salvataggi</Link>
        </div>
      </>}
    </dialog>}
  </>;
}
