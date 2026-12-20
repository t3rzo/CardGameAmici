'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Portrait } from './Risonanza';
import { CardAura } from './CardAura';
import SummonCardAudio from './SummonCardAudio';
import { Glyph } from './RisonanzaUI';
import { rarityPresentation } from '@/lib/rarity-presentation';
import CharacterKitPreview from '../CharacterKitPreview';
import './summon-reveal.css';

function RevealScene({ card, index, onReveal }: { card: Portrait; index: number; onReveal?: () => void }) {
  const image = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const sounded = useRef(false);
  useEffect(() => {
    if (ready && !sounded.current) { sounded.current = true; onReveal?.(); }
  }, [ready, onReveal]);
  const presentation = rarityPresentation(card);
  useEffect(() => {
    // Cached images can complete before React attaches the load listener.
    if (image.current?.complete) {
      setFailed(image.current.naturalWidth === 0);
      setReady(true);
    }
  }, []);
  return <section className="rs-reveal-scene" data-effect={presentation.effect} data-ready={ready} style={{ '--reveal-color': presentation.color } as CSSProperties} aria-label={`Carta ${index + 1}: ${card.name}`}>
    <div className="rs-reveal-art">
      <div className="rs-reveal-halo" aria-hidden="true" /><div className="rs-reveal-rays" aria-hidden="true" />
      <div className="rs-reveal-trace" aria-hidden="true" />
      <div className="rs-reveal-card">
        <div className="rs-reveal-card-back" aria-hidden="true"><Glyph name="star" size={62} /><span>amici.</span></div>
        <img ref={image} src={card.image} srcSet={card.srcSet} sizes="(max-width: 580px) 72vw, 280px" width={600} height={800} alt={failed ? '' : card.name} fetchPriority="high" onLoad={() => setReady(true)} onError={() => { setFailed(true); setReady(true); }} data-failed={failed} />
        {failed && <div className="rs-reveal-image-fallback"><Glyph name="cards" size={54} /><span>Immagine non disponibile</span></div>}
        <CardAura card={card} /><div className="rs-reveal-card-shade" /><span className="rs-reveal-seal" aria-hidden="true"><Glyph name="star" size={26} /></span>
        <div className="rs-reveal-card-title"><span>{presentation.label}</span><strong>{card.name}</strong></div>
      </div>
      {!ready && <p className="rs-reveal-image-loading" role="status">Preparazione della carta…</p>}
    </div>
    <div className="rs-reveal-copy"><span className="rs-reveal-rarity"><Glyph name="star" size={19} />{presentation.label}</span><p className="rs-reveal-headline">{presentation.headline}</p><h3>{card.name}</h3><p className="rs-reveal-description">{card.description}</p>{ready && <SummonCardAudio name={card.name} duckIntro={!!onReveal} />}<div className="rs-reveal-divider" aria-hidden="true"><span />✧<span /></div><CharacterKitPreview cardName={card.name} compact showPassives /></div>
  </section>;
}

export default function SummonReveal({ cards, onClose, demo, onCue }: { cards: Portrait[]; onClose: () => void; demo?: boolean; onCue?: (cue: 'reveal' | 'summary') => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);
  const [overview, setOverview] = useState(false);
  const card = cards[index];
  useEffect(() => { if (overview) onCue?.('summary'); }, [overview, onCue]);
  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element?.showModal();
    return () => { if (element?.open) element.close(); document.body.style.overflow = overflow; };
  }, []);
  useEffect(() => { primary.current?.focus({ preventScroll: true }); }, [overview, index]);
  useEffect(() => { if (dialog.current) dialog.current.scrollTop = 0; }, [overview, index]);
  if (!card) return null;
  const presentation = rarityPresentation(card);
  return <dialog className="rs-reveal" ref={dialog} aria-labelledby="rs-reveal-title" onCancel={event => { event.preventDefault(); onClose(); }} data-overview={overview}>
    <header className="rs-reveal-header"><div><p>{overview ? 'Tutti i tuoi incontri' : cards.length > 1 ? `Incontro ${index + 1} di ${cards.length}` : 'Il tuo incontro'}</p><h2 id="rs-reveal-title">{overview ? 'La tua nuova compagnia.' : 'Risonanza stabilita.'}</h2></div><button type="button" onClick={onClose} autoFocus aria-label="Chiudi i risultati"><Glyph name="close" /></button></header>
    <p className="rs-reveal-announcement" role="status">{overview ? `${cards.length} carte nel riepilogo.` : `Incontro ${index + 1} di ${cards.length}: ${card.name}, ${presentation.label}.`}</p>
    {overview ? <div className="rs-reveal-album">{cards.map((item, i) => <button className="rs-reveal-thumbnail" type="button" key={`${item.name}-${i}`} aria-label={`Rivedi ${item.name}, incontro ${i + 1}`} onClick={() => { setIndex(i); setOverview(false); }}>
      <span className="rs-reveal-thumb-photo"><img src={item.image} srcSet={item.srcSet} sizes="(max-width: 580px) 38vw, 150px" width={300} height={400} loading="lazy" alt="" /><CardAura card={item} quiet /></span><span>{rarityPresentation(item).label}</span><strong>{item.name}</strong>
    </button>)}</div> : <RevealScene key={index} card={card} index={index} onReveal={onCue ? () => onCue('reveal') : undefined} />}
    <footer className="rs-reveal-footer"><p role="status">{demo ? 'Anteprima: nessun salvataggio modificato.' : 'Carte già salvate nella tua collezione.'}</p><div className="rs-reveal-actions">
      {!overview && cards.length > 1 && <button type="button" className="rs-text-button" onClick={() => setOverview(true)}>Mostra tutte</button>}
      <button ref={primary} type="button" className="rs-action" onClick={() => { if (overview || cards.length === 1) onClose(); else if (index < cards.length - 1) setIndex(index + 1); else setOverview(true); }}><span>{overview || cards.length === 1 ? 'Continua' : index < cards.length - 1 ? 'Prossima carta' : 'Vedi riepilogo'}<Glyph name="arrow" size={18} /></span></button>
    </div></footer>
  </dialog>;
}
