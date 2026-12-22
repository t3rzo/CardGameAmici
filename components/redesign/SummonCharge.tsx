'use client';

import { useEffect, useRef, useState } from 'react';
import { Glyph } from './RisonanzaUI';
import SummonCinematicCanvas from './SummonCinematicCanvas';
import { rarityToSummonTier, summonChargeDurationMs, type SummonRarityTier } from '@/lib/audio/summon-sfx';
import './summon-charge.css';

interface TierEventCopy {
  badge: string;
  act1Title: string;
  act2Title: string;
  climaxStamp: string;
  subtitle: string;
}

const TIER_COPY: Record<SummonRarityTier, TierEventCopy> = {
  standard: {
    badge: 'Sigillo d’Ottone',
    act1Title: 'La risonanza prende forma.',
    act2Title: 'Il sigillo si schiude.',
    climaxStamp: 'RISONANZA',
    subtitle: 'Un nuovo compagno risponde al richiamo.',
  },
  rare: {
    badge: 'Pioggia Smeraldo · Raro',
    act1Title: 'Le scie smeraldo convergono.',
    act2Title: 'Una luce cristallina esplode!',
    climaxStamp: 'RARO',
    subtitle: 'Energia smeraldo vibra sull’altare.',
  },
  epic: {
    badge: 'Tempesta d’Ambra · Epico',
    act1Title: 'Il portale si carica di fulmini.',
    act2Title: 'La tempesta epica squarcia il velo!',
    climaxStamp: 'EPICO!',
    subtitle: 'Scintille d’ambra e ametista invadono il cielo.',
  },
  legendary: {
    badge: 'Eclissi Solare · Leggendario',
    act1Title: 'Il cielo si oscura…',
    act2Title: 'L’ECLISSI DORATA SI SCHIUDE!',
    climaxStamp: 'LEGGENDARIO!',
    subtitle: 'Lance solari discendono sull’altare della risonanza.',
  },
  exotic: {
    badge: 'Frattura Esotica · Esotico',
    act1Title: 'Lo spazio inizia a incrinarsi…',
    act2Title: 'LA REALTÀ SI FRANTUMA!',
    climaxStamp: 'ESOTICO!',
    subtitle: 'Schegge prismatiche fendono la dimensione.',
  },
  mythic: {
    badge: 'Cataclisma Mitico · Mitico!',
    act1Title: 'Qualcosa di immenso sta bruciando…',
    act2Title: 'RISONANZA SUPREMA · IGNIZIONE!',
    climaxStamp: 'MITICO!',
    subtitle: 'Un pilastro cremisi e oro squarcia l’orizzonte.',
  },
  secret: {
    badge: 'Anomalia Segreta · Segreto!',
    act1Title: 'Segnale sconosciuto intercettato…',
    act2Title: 'SINGOLARITÀ CELESTE RILEVATA!',
    climaxStamp: 'SEGRETO!',
    subtitle: 'Le costellazioni si allineano oltre il velo.',
  },
};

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
  const durationMs = summonChargeDurationMs(peakRarity);
  const copy = TIER_COPY[tier];
  const [act, setAct] = useState<1 | 2 | 3>(1);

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
    if (!ready) {
      setAct(1);
      return;
    }
    skip.current?.focus({ preventScroll: true });
    const t2 = window.setTimeout(() => setAct(2), Math.round(durationMs * 0.3));
    const t3 = window.setTimeout(() => setAct(3), Math.round(durationMs * 0.74));
    return () => {
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [ready, durationMs]);

  const isTopTier = tier === 'legendary' || tier === 'exotic' || tier === 'mythic' || tier === 'secret';

  return (
    <dialog
      ref={dialog}
      className="rs-ritual"
      data-testid="summon-charge-ritual"
      data-ready={ready}
      data-tier={tier}
      data-act={act}
      data-count={count}
      aria-labelledby="rs-ritual-title"
      aria-describedby="rs-ritual-status"
      onCancel={(event) => {
        event.preventDefault();
        if (ready) onReveal();
      }}
    >
      {/* Full-screen 60fps HTML5 Canvas scenic VFX stage */}
      <SummonCinematicCanvas
        tier={tier}
        mode="ritual"
        count={count}
        durationMs={durationMs}
        active={true}
        className="rs-ritual-canvas"
      />

      {/* Cinematic letterbox framing bars for high-rarity drama */}
      <div className={`rs-ritual-letterbox${isTopTier ? ' is-dramatic' : ''}`} aria-hidden="true" />

      {/* Tier-specific scenic center emblem */}
      <div className="rs-ritual-centerpiece" aria-hidden="true">
        <div className="rs-ritual-orbit">
          <span className="rs-orbit-outer" />
          <span className="rs-orbit-mid" />
          <span className="rs-orbit-inner" />
          {tier === 'legendary' && <span className="rs-event-eclipse-ring" />}
          {tier === 'exotic' && <span className="rs-event-prism-frame" />}
          {tier === 'mythic' && <span className="rs-event-flame-crown" />}
          {tier === 'secret' && <span className="rs-event-hex-lock" />}
          <div className="rs-ritual-seal">
            <Glyph name="star" size={56} />
            <i /><i /><i /><i />
          </div>
        </div>

        {/* Act 2/3 Climax Event Stamp */}
        <div className={`rs-ritual-climax-stamp${act >= 2 ? ' is-visible' : ''}`}>
          <span>{copy.climaxStamp}</span>
        </div>
      </div>

      {/* Scenic bottom narrative & controls */}
      <div className="rs-ritual-hud">
        <div className="rs-ritual-copy">
          <p className="rs-ritual-count">
            <span>{count === 10 ? 'Evocazione ×10' : 'Evocazione ×1'}</span>
            <em data-testid="summon-ritual-badge">{copy.badge}</em>
          </p>
          <h2 id="rs-ritual-title" key={`${tier}-${act >= 2 ? 'a2' : 'a1'}`}>
            {act >= 2 ? copy.act2Title : copy.act1Title}
          </h2>
          <p id="rs-ritual-status" role="status">
            {ready ? copy.subtitle : 'Preparazione e salvataggio dell’evocazione…'}
          </p>
        </div>

        <div className="rs-ritual-controls">
          <button
            ref={skip}
            type="button"
            className="rs-ritual-skip"
            data-testid="summon-charge-skip"
            disabled={!ready}
            onClick={onReveal}
          >
            Salta animazione <Glyph name="arrow" size={16} />
          </button>
          <p className="rs-ritual-saved">
            {ready ? 'Carte già salvate nella collezione.' : 'Conferma salvataggio in corso…'}
          </p>
        </div>
      </div>
    </dialog>
  );
}
