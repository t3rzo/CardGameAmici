'use client';

import { useEffect, useRef } from 'react';
import { Glyph } from './RisonanzaUI';
import './summon-charge.css';

/** Presentation only. Results have already been committed before `ready` is true. */
export default function SummonCharge({ count, ready, onReveal }: { count: 1 | 10; ready: boolean; onReveal: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element?.showModal();
    return () => { if (element?.open) element.close(); document.body.style.overflow = overflow; };
  }, []);
  useEffect(() => { if (ready) skip.current?.focus({ preventScroll: true }); }, [ready]);
  return <dialog ref={dialog} className="rs-ritual" data-ready={ready} aria-labelledby="rs-ritual-title" aria-describedby="rs-ritual-status" onCancel={event => { event.preventDefault(); if (ready) onReveal(); }}>
    <div className="rs-ritual-orbit" aria-hidden="true"><span /><span /><span /><div className="rs-ritual-seal"><Glyph name="star" size={62} /><i /><i /><i /><i /></div></div>
    <div className="rs-ritual-copy"><p className="rs-ritual-count">{count === 10 ? 'Dieci nuovi incontri' : 'Un nuovo incontro'}</p><h2 id="rs-ritual-title">La risonanza prende forma.</h2><p id="rs-ritual-status" role="status">{ready ? 'Il sigillo si apre. Scopri chi ti ha raggiunto.' : 'Preparazione e salvataggio dell’evocazione…'}</p></div>
    <button ref={skip} type="button" className="rs-ritual-skip" disabled={!ready} onClick={onReveal}>Salta animazione <Glyph name="arrow" size={17} /></button>
    <p className="rs-ritual-saved">{ready ? 'Carte già salvate nella collezione.' : 'Attendi la conferma del salvataggio.'}</p>
  </dialog>;
}
