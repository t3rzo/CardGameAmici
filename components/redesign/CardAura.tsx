import type { CSSProperties } from 'react';
import { rarityPresentation } from '@/lib/rarity-presentation';
import './card-aura.css';

/** An independent overlay: never filters faces, replaces transforms or captures input. */
export function CardAura({ card, quiet = false }: { card: { name: string; rarity: string }; quiet?: boolean }) {
  const presentation = rarityPresentation(card);
  return <span className="rs-card-aura" data-effect={presentation.effect} data-quiet={quiet} aria-hidden="true" style={{ '--aura-color': presentation.color } as CSSProperties}>
    <span className="rs-aura-surface" /><span className="rs-aura-edge" /><span className="rs-aura-inscription" />
  </span>;
}
