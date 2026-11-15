import type { CSSProperties } from 'react';
import './redesign/passive-feedback.css';

export type PassiveFeedbackKind = 'breeze' | 'tasks' | 'popolano' | 'reunion' | 'confusion' | 'bleed' | 'founder' | 'surge' | 'growth' | 'siphon' | 'ward' | 'counter';
export type PassiveFeedbackEvent = { id: number; kind: PassiveFeedbackKind; label: string };

const glyphs: Record<PassiveFeedbackKind, string> = {
  surge:'M13 2L4 14h7l-1 8 10-13h-7l0-7z',
  growth:'M4 20h16 M7 17v-4 M12 17V9 M17 17V5 M5 8l6-5 4 1',
  siphon:'M12 21S3 15 3 9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6-9 12-9 12z M8 12h8 M12 8v8',
  ward:'M12 2l9 4v6c0 6-9 10-9 10S3 18 3 12V6l9-4z M8 12l3 3 5-6',
  counter:'M4 6h10a6 6 0 0 1 0 12h-3 M8 2L4 6l4 4 M12 15l-3 3 3 3',
  breeze: 'M3 9h12a3 3 0 1 0-3-3 M5 13h15a2 2 0 1 1-2 2 M3 17h7a2 2 0 1 1-2 2',
  tasks: 'M9 5h10v15H5V5h1 M9 3h6v4H9z M8 12l2 2 4-4 M8 17h7',
  popolano: 'M5 19V9l3-2 3 2 3-2 3 2 2-1 2 3-2 8H5z M8 9v5 M11 9v4 M14 9v4 M17 10v4 M5 19v3h13v-3',
  reunion: 'M10 8H8a5 5 0 0 0 0 10h3 M14 6h2a5 5 0 0 1 0 10h-3 M8 13h8 M10 3l2 2 2-2 M10 21l2-2 2 2',
  confusion: 'M12 12c-3-4 4-8 6-4 3 5-5 12-10 9C1 13 5 3 13 3 M5 6l-1 4 4-1 M15 20l4-2-1-4',
  bleed: 'M12 3C10 7 5 12 5 15a7 7 0 0 0 14 0c0-3-5-8-7-12z M8 15a4 4 0 0 0 4 4',
  founder: 'M3 7l4 4 5-7 5 7 4-4-2 11H5L3 7z M6 21h12 M8 14h8',
};

/** Presentation only: the battle's pause-aware clock owns event expiry. */
export default function PassiveCombatFeedback({ event }: { event: PassiveFeedbackEvent | null }) {
  if (!event) return null;

  return (
    <div key={event.id} className="rs-passive-feedback" data-kind={event.kind} data-event-id={event.id} role="status" aria-live="polite" aria-atomic="true">
      <div className="rs-passive-feedback-art" aria-hidden="true">
        <span className="rs-passive-feedback-ring" />
        <span className="rs-passive-feedback-orbit" />
        {[0, 1, 2, 3, 4, 5].map(index => (
          <span key={index} className="rs-passive-feedback-particle" style={{ '--particle-angle': `${index * 60 + 15}deg` } as CSSProperties} />
        ))}
        <span className="rs-passive-feedback-emblem">
          <svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            <path d={glyphs[event.kind]} />
          </svg>
        </span>
      </div>
      <span className="rs-passive-feedback-label">{event.label}</span>
    </div>
  );
}
