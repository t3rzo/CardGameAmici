'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { rarityPresentation } from '@/lib/rarity-presentation';
import './card-aura.css';

/** An independent overlay: never filters faces, replaces transforms or captures input. */
export function CardAura({ card, quiet = false }: { card: { name: string; rarity: string }; quiet?: boolean }) {
  const presentation = rarityPresentation(card);
  const aura = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = aura.current;
    if (!element || quiet || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      element.dataset.visible = String(entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [quiet]);
  return <span ref={aura} className="rs-card-aura" data-effect={presentation.effect} data-quiet={quiet} aria-hidden="true" style={{ '--aura-color': presentation.color } as CSSProperties}>
    <span className="rs-aura-surface" /><span className="rs-aura-edge" /><span className="rs-aura-inscription" />
  </span>;
}
