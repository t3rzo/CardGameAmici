import React, { type CSSProperties } from 'react';
import { ELEMENT_META, type ElementId } from '../../lib/data/elements';

export type ElementSigilSize = 'xs' | 'sm' | 'md' | 'lg';

export interface ElementSigilProps {
  element: ElementId;
  size?: ElementSigilSize;
  showLabel?: boolean;
  label?: string;
  className?: string;
  title?: string;
  style?: CSSProperties;
}

const SIZE_PX: Readonly<Record<ElementSigilSize, number>> = {
  xs: 14,
  sm: 18,
  md: 24,
  lg: 36,
};

const FONT_PX: Readonly<Record<ElementSigilSize, number>> = {
  xs: 9,
  sm: 10,
  md: 11,
  lg: 13,
};

function renderSigilGlyph(element: ElementId, color: string, secondary: string) {
  switch (element) {
    case 'caos':
      // Jagged fractured spiral-fang vortex
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M16 2.5 L20.8 7.6 L28.2 6.8 L25 13.8 L29.4 19.6 L22.2 21.8 L21.4 29.2 L14.4 25.4 L8.4 29 L9.4 21.2 L2.8 17.8 L8.4 13.2 L6.4 5.8 L13.8 8.4 Z"
            fill={color}
            fillOpacity="0.16"
            stroke={color}
            strokeWidth="1.9"
          />
          <path
            d="M16 6.2 C21.8 6.4 25.4 11.4 23.6 17 C22.1 21.8 16.8 23.8 12.6 21.4 C9.2 19.5 8.6 14.6 11.2 12 C13.2 10 16.6 10.4 17.8 12.6"
            stroke={secondary}
            strokeWidth="2.1"
          />
          <path
            d="M15.6 11.6 L19.4 16 L15.2 20.4 L12.2 16.2 Z"
            fill={color}
            stroke="#fff1f2"
            strokeWidth="1.1"
          />
          <path d="M16 14.4 L17.6 16 L15.8 17.6 L14.4 16 Z" fill="#fef2f2" />
        </g>
      );

    case 'brezza':
      // Asymmetric crescent-eye wind glyph
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M25.6 6.4 C17.6 3.2 7.8 7.8 5.4 16.4 C3.6 22.8 8.8 29 16.2 28.4 C21.8 27.9 26.2 24.4 28.4 19.6 C24.6 23.4 18.4 24.4 13.8 21.4 C9.6 18.6 9.2 12.2 13.6 8.8 C16.8 6.4 21.6 6.2 25.6 6.4 Z"
            fill={color}
            fillOpacity="0.2"
            stroke={color}
            strokeWidth="1.9"
          />
          <path
            d="M11.6 16.2 C14.6 12.2 20.6 11.6 25.8 15.2 C22.4 19.6 15.8 20.2 11.6 16.2 Z"
            fill={secondary}
            fillOpacity="0.22"
            stroke={secondary}
            strokeWidth="1.7"
          />
          <path
            d="M18.6 13.3 L19.8 15.6 L18.4 18.1 L17.2 15.7 Z"
            fill="#ecfdf5"
            stroke={color}
            strokeWidth="0.9"
          />
          <path
            d="M21.2 9.4 C24.2 8.8 26.8 9.6 28.8 11.4 M8.2 25.8 C11.4 26.6 14.8 26.2 17.8 24.8"
            stroke={secondary}
            strokeWidth="1.4"
          />
        </g>
      );

    case 'estro':
      // Eccentric prism-star tuning fork
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M12.4 4.2 L9.4 14.6 C8.4 18.2 10.8 21.8 14.8 22.4 L13.4 28.8 M22.6 5.6 L21.4 16.2 C21 19.8 18.4 22.4 14.8 22.4"
            stroke={secondary}
            strokeWidth="2.2"
          />
          <path
            d="M16.8 6.4 L19.8 12.2 L26.2 13.6 L20.4 16.8 L18.8 22.6 L15.2 17.2 L9.2 16.2 L14.4 12.4 Z"
            fill={color}
            fillOpacity="0.26"
            stroke={color}
            strokeWidth="1.75"
          />
          <circle cx="17.2" cy="14.4" r="2.1" fill="#fef3c7" stroke={secondary} strokeWidth="1" />
          <path
            d="M4.2 10.6 C5.8 11.4 6.6 13 6.4 14.8 M27.6 18.4 C26.6 20 25.2 21.2 23.4 21.6"
            stroke={color}
            strokeWidth="1.45"
          />
        </g>
      );

    case 'assoluto':
      // Eclipse-crown twin-ring sigil
      return (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <ellipse
            cx="16"
            cy="17.5"
            rx="12.2"
            ry="5.2"
            transform="rotate(-24 16 17.5)"
            stroke={color}
            strokeWidth="1.65"
          />
          <ellipse
            cx="16"
            cy="17.5"
            rx="12.2"
            ry="5.2"
            transform="rotate(24 16 17.5)"
            stroke="#fef08a"
            strokeOpacity="0.82"
            strokeWidth="1.35"
          />
          <circle cx="16" cy="17.5" r="6.4" fill={secondary} stroke={color} strokeWidth="1.9" />
          <path
            d="M18.6 12.4 A5.6 5.6 0 0 1 18.6 22.6 A4.5 4.5 0 0 0 18.6 12.4 Z"
            fill="#fef08a"
          />
          <path
            d="M9.6 10.8 L11.4 5.4 L14.4 8.6 L16 3.2 L17.6 8.6 L20.6 5.4 L22.4 10.8 Z"
            fill={color}
            fillOpacity="0.34"
            stroke={color}
            strokeWidth="1.5"
          />
        </g>
      );
  }
}

export function ElementSigil({
  element,
  size = 'sm',
  showLabel = false,
  label,
  className = '',
  title,
  style,
}: ElementSigilProps) {
  const meta = ELEMENT_META[element];
  const px = SIZE_PX[size];
  const fontPx = FONT_PX[size];
  const resolvedLabel = label ?? meta.label;
  const resolvedTitle = title ?? `${meta.label} — ${meta.subtitle}`;

  return (
    <span
      className={`amici-element-sigil amici-element-sigil--${element} amici-element-sigil--${size}${className ? ` ${className}` : ''}`}
      title={resolvedTitle}
      data-element={element}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: showLabel ? '0.32em' : 0,
        verticalAlign: 'middle',
        lineHeight: 1,
        color: meta.color,
        ...style,
      }}
    >
      <svg
        width={px}
        height={px}
        viewBox="0 0 32 32"
        role="img"
        aria-label={meta.label}
        style={{ display: 'block', flexShrink: 0, overflow: 'visible' }}
      >
        {renderSigilGlyph(element, meta.color, meta.secondaryColor)}
      </svg>
      {showLabel ? (
        <span
          style={{
            fontSize: `${fontPx}px`,
            fontWeight: 800,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: meta.color,
          }}
        >
          {resolvedLabel}
        </span>
      ) : null}
    </span>
  );
}

export default ElementSigil;
