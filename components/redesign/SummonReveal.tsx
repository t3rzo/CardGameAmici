'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Portrait } from './Risonanza';
import { CardAura } from './CardAura';
import SummonCardAudio from './SummonCardAudio';
import SummonCinematicCanvas from './SummonCinematicCanvas';
import { Glyph } from './RisonanzaUI';
import { rarityPresentation } from '@/lib/rarity-presentation';
import { getGlobalSummonSfx, highestPullRarity, rarityToSummonTier } from '@/lib/audio/summon-sfx';
import CharacterKitPreview from '../CharacterKitPreview';
import './summon-reveal.css';

const TIER_EVENT_FLARE: Record<string, string> = {
  legendary: 'ECLISSI SOLARE · LEGGENDARIO',
  exotic: 'FRATTURA ESOTICA · ESOTICO',
  mythic: 'RISONANZA SUPREMA · MITICO!',
  secret: 'ANOMALIA CELESTE · SEGRETO!',
};

function RevealScene({
  card,
  index,
  onReveal,
}: {
  card: Portrait;
  index: number;
  onReveal?: (rarity: string) => void;
}) {
  const image = useRef<HTMLImageElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const sounded = useRef(false);

  useEffect(() => {
    if (ready && !sounded.current) {
      sounded.current = true;
      onReveal?.(card.rarity);
    }
  }, [ready, onReveal, card.rarity]);

  const presentation = rarityPresentation(card);
  const tier = rarityToSummonTier(card.rarity);
  const eventFlare = TIER_EVENT_FLARE[tier];

  useEffect(() => {
    if (image.current?.complete) {
      setFailed(image.current.naturalWidth === 0);
      setReady(true);
    }
  }, []);

  return (
    <section
      className="rs-reveal-scene"
      data-testid="summon-reveal-scene"
      data-effect={presentation.effect}
      data-tier={tier}
      data-ready={ready}
      style={{ '--reveal-color': presentation.color } as CSSProperties}
      aria-label={`Carta ${index + 1}: ${card.name}`}
    >
      <div className="rs-reveal-art">
        <div className="rs-reveal-halo" aria-hidden="true" />
        <div className="rs-reveal-rays" aria-hidden="true" />
        <div className="rs-reveal-trace" aria-hidden="true" />
        <div className="rs-reveal-shockwave" aria-hidden="true" />
        <div className="rs-reveal-shockwave is-second" aria-hidden="true" />
        <div className="rs-reveal-sparks" aria-hidden="true">
          <i /><i /><i /><i /><i /><i /><i /><i />
        </div>
        <div className="rs-reveal-card">
          <div className="rs-reveal-card-back" aria-hidden="true">
            <Glyph name="star" size={62} />
            <span>amici.</span>
          </div>
          <img
            ref={image}
            src={card.image}
            srcSet={card.srcSet}
            sizes="(max-width: 580px) 72vw, 310px"
            width={600}
            height={800}
            alt={failed ? '' : card.name}
            fetchPriority="high"
            onLoad={() => setReady(true)}
            onError={() => {
              setFailed(true);
              setReady(true);
            }}
            data-failed={failed}
          />
          {failed && (
            <div className="rs-reveal-image-fallback">
              <Glyph name="cards" size={54} />
              <span>Immagine non disponibile</span>
            </div>
          )}
          <CardAura card={card} />
          <div className="rs-reveal-card-shade" />
          <span className="rs-reveal-seal" aria-hidden="true">
            <Glyph name="star" size={24} />
          </span>
          <div className="rs-reveal-card-title">
            <span>{presentation.label}</span>
            <strong>{card.name}</strong>
          </div>
        </div>
        {!ready && (
          <p className="rs-reveal-image-loading" role="status">
            Preparazione della carta…
          </p>
        )}
      </div>
      <div className="rs-reveal-copy">
        <div className="rs-reveal-badges">
          <span className="rs-reveal-rarity">
            <Glyph name="star" size={16} />
            {presentation.label}
          </span>
          {eventFlare && <span className="rs-reveal-event-pill">{eventFlare}</span>}
        </div>
        <p className="rs-reveal-headline">{presentation.headline}</p>
        <h3>{card.name}</h3>
        <p className="rs-reveal-description">{card.description}</p>
        {ready && <SummonCardAudio name={card.name} duckIntro={!!onReveal} />}
        <div className="rs-reveal-divider" aria-hidden="true">
          <span />✧<span />
        </div>
        <CharacterKitPreview cardName={card.name} compact showPassives />
      </div>
    </section>
  );
}

export default function SummonReveal({
  cards,
  onClose,
  demo,
  onCue,
}: {
  cards: Portrait[];
  onClose: () => void;
  demo?: boolean;
  onCue?: (cue: 'reveal' | 'summary', rarity?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState(0);
  const [overview, setOverview] = useState(false);
  const card = cards[index];
  const peakRarity = useMemo(() => highestPullRarity(cards.map((c) => c.rarity)), [cards]);
  const activeTier = useMemo(
    () => rarityToSummonTier(overview ? peakRarity : card?.rarity),
    [overview, peakRarity, card?.rarity],
  );

  useEffect(() => {
    if (overview) {
      onCue?.('summary', peakRarity);
      getGlobalSummonSfx()?.playSummaryFanfare(peakRarity);
    }
  }, [overview, onCue, peakRarity]);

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
    primary.current?.focus({ preventScroll: true });
  }, [overview, index]);

  useEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
  }, [overview, index]);

  if (!card) return null;
  const presentation = rarityPresentation(card);

  return (
    <dialog
      className="rs-reveal"
      data-testid="summon-reveal-dialog"
      data-tier={activeTier}
      ref={dialog}
      aria-labelledby="rs-reveal-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      data-overview={overview}
    >
      {/* Full-viewport scenic rarity backdrop canvas */}
      <SummonCinematicCanvas
        tier={activeTier}
        mode="reveal"
        active={true}
        className="rs-reveal-canvas"
      />

      <div className="rs-reveal-shell">
        <header className="rs-reveal-header">
          <div>
            <p>
              {overview
                ? 'Tutti i tuoi incontri'
                : cards.length > 1
                  ? `Incontro ${index + 1} di ${cards.length}`
                  : 'Il tuo incontro'}
            </p>
            <h2 id="rs-reveal-title">{overview ? 'La tua nuova compagnia.' : 'Risonanza stabilita.'}</h2>
          </div>
          <button type="button" onClick={onClose} autoFocus aria-label="Chiudi i risultati">
            <Glyph name="close" />
          </button>
        </header>

        <p className="rs-reveal-announcement" role="status">
          {overview
            ? `${cards.length} carte nel riepilogo.`
            : `Incontro ${index + 1} di ${cards.length}: ${card.name}, ${presentation.label}.`}
        </p>

        <div className="rs-reveal-body">
          {overview ? (
            <div className="rs-reveal-album" data-testid="summon-reveal-album">
              {cards.map((item, i) => {
                const itemPres = rarityPresentation(item);
                const itemTier = rarityToSummonTier(item.rarity);
                return (
                  <button
                    className="rs-reveal-thumbnail"
                    data-tier={itemTier}
                    style={{ '--card-i': i, '--thumb-color': itemPres.color } as CSSProperties}
                    type="button"
                    key={`${item.name}-${i}`}
                    aria-label={`Rivedi ${item.name}, incontro ${i + 1}`}
                    onClick={() => {
                      setIndex(i);
                      setOverview(false);
                    }}
                  >
                    <span className="rs-reveal-thumb-photo">
                      <img
                        src={item.image}
                        srcSet={item.srcSet}
                        sizes="(max-width: 580px) 38vw, 150px"
                        width={300}
                        height={400}
                        loading="lazy"
                        alt=""
                      />
                      <CardAura card={item} quiet />
                    </span>
                    <span>{itemPres.label}</span>
                    <strong>{item.name}</strong>
                  </button>
                );
              })}
            </div>
          ) : (
            <RevealScene
              key={index}
              card={card}
              index={index}
              onReveal={(rarity) => {
                onCue?.('reveal', rarity);
                getGlobalSummonSfx()?.playCardReveal(rarity);
              }}
            />
          )}
        </div>

        <footer className="rs-reveal-footer">
          <p role="status">
            {demo ? 'Anteprima: nessun salvataggio modificato.' : 'Carte già salvate nella tua collezione.'}
          </p>
          <div className="rs-reveal-actions">
            {!overview && cards.length > 1 && (
              <button
                type="button"
                className="rs-text-button"
                data-testid="summon-reveal-show-all"
                onClick={() => setOverview(true)}
              >
                Mostra tutte
              </button>
            )}
            <button
              ref={primary}
              type="button"
              className="rs-action"
              data-testid="summon-reveal-primary"
              onClick={() => {
                if (overview || cards.length === 1) onClose();
                else if (index < cards.length - 1) setIndex(index + 1);
                else setOverview(true);
              }}
            >
              <span>
                {overview || cards.length === 1
                  ? 'Continua'
                  : index < cards.length - 1
                    ? 'Prossima carta'
                    : 'Vedi riepilogo'}
                <Glyph name="arrow" size={18} />
              </span>
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  );
}
