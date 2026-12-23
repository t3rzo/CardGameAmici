'use client';

import type { CSSProperties } from 'react';
import {
  characterSkillKit,
  type SkillCardCategory,
  type SkillCardDefinition,
} from '@/lib/data/character-skills';
import { ELEMENT_META, type ElementId } from '@/lib/data/elements';
import { characterPassives } from '@/lib/data/passives';
import { SkillCardIcon } from './combat/SkillCardIcon';
import { ElementSigil } from './redesign/ElementSigil';
import PassiveText from './PassiveText';
import './redesign/character-kit.css';

interface CharacterKitPreviewProps {
  cardName: string;
  compact?: boolean;
  showPassives?: boolean;
}

const CATEGORY_LABELS: Readonly<Record<SkillCardCategory, string>> = {
  attack: 'ATTACCO',
  stance: 'STANCE',
  defense: 'DIFESA',
  support: 'SUPPORTO',
  signature: 'FIRMA',
  ultimate: 'ULTIMA',
};

function renderSkillCard(card: SkillCardDefinition, element: ElementId, isUltimate = false) {
  const r1 = card.ranks[1];
  const r2 = card.ranks[2];
  const r3 = card.ranks[3];
  return (
    <article
      key={card.id}
      className={`rs-kit-card${isUltimate ? ' is-ultimate cc-kit-card-full' : ''}`}
      data-skill-slot={card.slot}
      style={{ '--kit-accent': card.accentColor } as CSSProperties}
    >
      <div className="rs-kit-card-top">
        <span className="rs-kit-icon rs-kit-icon-svg" aria-hidden="true">
          <SkillCardIcon
            archetype={card.animationArchetype}
            category={card.category}
            element={element}
            rank={isUltimate ? 3 : 2}
            isUltimate={isUltimate}
          />
        </span>
        <div className="rs-kit-title-wrap">
          <small>
            {CATEGORY_LABELS[card.category]}
            {isUltimate ? ' · 5 SFERE' : ''}
          </small>
          <strong>{card.name}</strong>
        </div>
      </div>
      {isUltimate ? (
        <p>{r3.summary}</p>
      ) : (
        <div className="cc-kit-rank-chips">
          <span className="cc-kit-rank-chip">★1 {r1.summary}</span>
          <span className="cc-kit-rank-chip">★2 {r2.summary}</span>
          <span className="cc-kit-rank-chip">★3 {r3.summary}</span>
        </div>
      )}
    </article>
  );
}

export default function CharacterKitPreview({
  cardName,
  compact = false,
  showPassives = false,
}: CharacterKitPreviewProps) {
  const kit = characterSkillKit(cardName);
  const passives = showPassives ? characterPassives(cardName) : [];
  const elemMeta = ELEMENT_META[kit.element];

  return (
    <section
      className={`rs-kit-preview${compact ? ' is-compact' : ''}`}
      aria-label={`Kit carte di ${cardName}`}
      data-testid="character-kit-preview"
    >
      <header className="rs-kit-head">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <ElementSigil element={kit.element} size="sm" />
          <h3>Kit 4 Carte + Ultima</h3>
        </div>
        <span style={{ color: elemMeta.color }}>
          {elemMeta.label} · {elemMeta.subtitle}
        </span>
      </header>

      <div className="cc-kit-cards-grid">
        {kit.cards.map((card) => renderSkillCard(card, kit.element, false))}
        {renderSkillCard(kit.ultimateCard, kit.element, true)}
      </div>

      {showPassives && passives.length > 0 && (
        <div className="rs-kit-passives">
          <span className="rs-kit-passives-kicker">Passive automatiche ({passives.length})</span>
          <ul>
            {passives.map((p) => (
              <li key={p.id}>
                <strong>{p.name}:</strong> <PassiveText text={p.effect} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
