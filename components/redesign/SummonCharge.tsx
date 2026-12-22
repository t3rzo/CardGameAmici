'use client';

import { useEffect, useRef } from 'react';
import { Glyph } from './RisonanzaUI';
import { rarityToSummonTier } from '@/lib/audio/summon-sfx';
import './summon-charge.css';

const TIER_COPY = {
  standard: {
    badge: 'Sigillo d’Ottone',
    title: 'La risonanza prende forma.',
  },
  rare: {
    badge: 'Scintilla Smeraldo',
    title: 'Una luce intensa risponde al richiamo.',
  },
  epic: {
    badge: 'Fiamma d’Ambra',
    title: 'Il portale vibra di energia epica.',
  },
  legendary: {
    badge: 'Bagliore Solare · Leggendario',
    title: 'Un’aura dorata squarcia il cielo!',
  },
  mythic: {
    badge: 'Frattura Astrale · Mitico!',
    title: 'Il sigillo supremo sta per infrangersi!',
  },
} as const;

/** Presentation only. Results have already been committed before `ready` is true. */
export default function SummonCharge({
  count,
  ready,
  peakRarity = 'comune',
  onReveal,
}: {
  count: 1 | 10;
  ready: boolean;
  peakRarity?: string;
  onReveal: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const tier = rarityToSummonTier(peakRarity);
  const copy = TIER_COPY[tier];
  const meteorCount = count === 10 ? 10 : 3;

  useEffect(() => {
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element?.showModal();
    return () => {
      if (element?.open) element.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (ready) skip.current?.focus({ preventScroll: true });
  }, [ready]);

  return (
    <dialog
      ref={dialog}
      className="rs-ritual"
      data-testid="summon-charge-ritual"
      data-ready={ready}
      data-tier={tier}
      data-count={count}
      aria-labelledby="rs-ritual-title"
      aria-describedby="rs-ritual-status"
      onCancel={(event) => {
        event.preventDefault();
        if (ready) onReveal();
      }}
    >
      {/* Atmospheric sky beams & converging meteors */}
      <div className="rs-ritual-sky" aria-hidden="true">
        <div className="rs-ritual-rays" />
        <div className="rs-ritual-meteors">
          {Array.from({ length: meteorCount }).map((_, idx) => (
            <span key={idx} style={{ '--m-i': idx, '--m-n': meteorCount } as React.CSSProperties} />
          ))}
        </div>
        <div className="rs-ritual-crack" />
        <div className="rs-ritual-bloom" />
      </div>

      {/* Central Arcane Compass Seal */}
      <div className="rs-ritual-orbit" aria-hidden="true">
        <span className="rs-orbit-outer" />
        <span className="rs-orbit-mid" />
        <span className="rs-orbit-inner" />
        <div className="rs-ritual-seal">
          <Glyph name="star" size={58} />
          <i /><i /><i /><i />
        </div>
      </div>

      <div className="rs-ritual-copy">
        <p className="rs-ritual-count">
          <span>{count === 10 ? 'Dieci evocazioni' : 'Evocazione singola'}</span>
          <em>{copy.badge}</em>
        </p>
        <h2 id="rs-ritual-title">{copy.title}</h2>
        <p id="rs-ritual-status" role="status">
          {ready ? 'Il sigillo si schiude. Scopri chi risponde al richiamo.' : 'Preparazione e salvataggio dell’evocazione…'}
        </p>
      </div>

      <button
        ref={skip}
        type="button"
        className="rs-ritual-skip"
        data-testid="summon-charge-skip"
        disabled={!ready}
        onClick={onReveal}
      >
        Salta animazione <Glyph name="arrow" size={17} />
      </button>
      <p className="rs-ritual-saved">
        {ready ? 'Carte già salvate nella collezione.' : 'Attendi la conferma del salvataggio.'}
      </p>
    </dialog>
  );
}
