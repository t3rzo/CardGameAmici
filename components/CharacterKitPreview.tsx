'use client';

import type { CSSProperties } from 'react';
import { characterSkillKit } from '@/lib/data/character-skills';
import { characterPassives } from '@/lib/data/passives';
import PassiveText from './PassiveText';
import './redesign/character-kit.css';

interface CharacterKitPreviewProps {
  cardName: string;
  compact?: boolean;
  showPassives?: boolean;
}

export default function CharacterKitPreview({
  cardName,
  compact = false,
  showPassives = false,
}: CharacterKitPreviewProps) {
  const kit = characterSkillKit(cardName);
  const passives = showPassives ? characterPassives(cardName) : [];

  return (
    <section
      className={`rs-kit-preview${compact ? ' is-compact' : ''}`}
      aria-label={`Mosse attive di ${cardName}`}
    >
      <header className="rs-kit-head">
        <h3>Kit di combattimento</h3>
        <span>Skill Firma · Ultima</span>
      </header>
      <div className="rs-kit-grid">
        <article
          className="rs-kit-card"
          style={{ '--kit-accent': kit.signature.accentColor } as CSSProperties}
        >
          <div className="rs-kit-card-top">
            <span className="rs-kit-icon" aria-hidden="true">{kit.signature.icon}</span>
            <div className="rs-kit-title-wrap">
              <small>SKILL FIRMA · CD {kit.signature.cooldown}T</small>
              <strong>{kit.signature.name}</strong>
            </div>
          </div>
          <p>{kit.signature.description}</p>
        </article>

        <article
          className="rs-kit-card is-ultimate"
          style={{ '--kit-accent': kit.ultimate.accentColor } as CSSProperties}
        >
          <div className="rs-kit-card-top">
            <span className="rs-kit-icon" aria-hidden="true">{kit.ultimate.icon}</span>
            <div className="rs-kit-title-wrap">
              <small>ULTIMA · 100⚡</small>
              <strong>{kit.ultimate.name}</strong>
            </div>
          </div>
          <p>{kit.ultimate.description}</p>
        </article>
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
