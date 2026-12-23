import React from 'react';
import type { SkillAnimationArchetype, SkillCardCategory } from '@/lib/data/character-skills';
import { ELEMENT_META, type ElementId } from '@/lib/data/elements';

export interface SkillCardIconProps {
  archetype: SkillAnimationArchetype;
  category: SkillCardCategory;
  element: ElementId;
  rank: 1 | 2 | 3;
  isUltimate?: boolean;
  className?: string;
}

/**
 * Hand-crafted bespoke vector emblems for every combat skill archetype.
 * Zero character photos, zero generic emoji — bold ink-outlined fighting-game iconography
 * tinted dynamically by Essence & Rank so every card reads in <0.4s.
 */
export function SkillCardIcon({
  archetype,
  category,
  element,
  rank,
  isUltimate = false,
  className = '',
}: SkillCardIconProps) {
  const elem = ELEMENT_META[element];
  const primary = isUltimate ? '#fde047' : elem.color;
  const secondary = isUltimate ? '#ef4444' : elem.secondaryColor;
  const rim = isUltimate
    ? '#fffbeb'
    : rank === 3
      ? '#fef08a'
      : rank === 2
        ? '#f1f5f9'
        : '#f7c994';

  const uid = `${archetype}-${element}-${rank}-${isUltimate ? 'u' : 'n'}`;

  return (
    <svg
      viewBox="0 0 80 80"
      className={`cc-skill-emblem-svg ${className}`.trim()}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id={`bg-${uid}`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor={primary} stopOpacity="0.45" />
          <stop offset="58%" stopColor={secondary} stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0c0805" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`blade-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fffdf4" />
          <stop offset="48%" stopColor={rim} />
          <stop offset="100%" stopColor={primary} />
        </linearGradient>
        <linearGradient id={`core-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={rim} />
          <stop offset="55%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
      </defs>

      {/* Subtle arcane halo ring */}
      <circle cx="40" cy="40" r="34" fill={`url(#bg-${uid})`} />
      <circle
        cx="40"
        cy="40"
        r="29"
        fill="none"
        stroke={rim}
        strokeWidth={isUltimate || rank === 3 ? '1.8' : '1.1'}
        strokeOpacity={isUltimate || rank === 3 ? '0.6' : '0.32'}
        strokeDasharray={category === 'stance' || category === 'defense' ? '7 4' : 'none'}
      />

      {/* Archetype-specific fighting-game icon */}
      {archetype === 'strike_light' && (
        <g stroke="#0c0805" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* Dynamic diagonal crescent blade slash */}
          <path
            d="M15 58 C24 38, 42 20, 66 14 C56 32, 41 49, 21 63 Z"
            fill={`url(#blade-${uid})`}
          />
          <path
            d="M27 64 C40 53, 55 39, 65 25"
            fill="none"
            stroke={rim}
            strokeWidth="2.6"
          />
          {/* Speed spark star */}
          <path
            d="M57 53 L60 46 L63 53 L70 56 L63 59 L60 66 L57 59 L50 56 Z"
            fill="#fff9db"
            strokeWidth="1.6"
          />
        </g>
      )}

      {archetype === 'multi_slash' && (
        <g stroke="#0c0805" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
          {/* Triple crossing claw / rapid slash arcs */}
          <path d="M14 26 C30 22, 48 34, 65 56 C49 44, 33 34, 14 33 Z" fill={`url(#blade-${uid})`} />
          <path d="M16 58 C29 36, 46 21, 66 15 C55 30, 40 46, 23 64 Z" fill={`url(#core-${uid})`} />
          <path d="M22 66 C39 54, 54 41, 67 28 C58 44, 43 58, 26 69 Z" fill="#fffdf4" />
          <circle cx="40" cy="40" r="5" fill="#fffbeb" stroke="#0c0805" strokeWidth="2" />
        </g>
      )}

      {archetype === 'strike_heavy' && (
        <g stroke="#0c0805" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* Ground shatter shockwave + crushing fist/meteor crest */}
          <path d="M11 60 L26 53 L34 61 L40 50 L48 61 L55 53 L69 60 L58 67 L22 67 Z" fill={secondary} />
          <path
            d="M40 12 L56 26 L51 48 L40 55 L29 48 L24 26 Z"
            fill={`url(#core-${uid})`}
          />
          <path d="M32 27 L40 20 L48 27 L45 43 L40 47 L35 43 Z" fill="#fff8dc" strokeWidth="1.6" />
          <path d="M17 34 L25 38 M63 34 L55 38 M40 6 L40 11" stroke={rim} strokeWidth="2.4" />
        </g>
      )}

      {archetype === 'ranged_burst' && (
        <g stroke="#0c0805" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
          {/* Blazing directional energy lance + concentric muzzle rings */}
          <ellipse cx="22" cy="40" rx="7" ry="17" fill="none" stroke={rim} strokeWidth="2.6" />
          <ellipse cx="22" cy="40" rx="3.5" ry="9" fill={primary} stroke="#0c0805" strokeWidth="1.6" />
          <path
            d="M22 33 L51 31 L48 23 L71 40 L48 57 L51 49 L22 47 Z"
            fill={`url(#blade-${uid})`}
          />
          <path d="M26 40 L60 40" stroke="#ffffff" strokeWidth="2.4" />
        </g>
      )}

      {archetype === 'stance_aura' && (
        <g stroke="#0c0805" strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round">
          {/* Counter-spiral parry twin blades + central eye */}
          <path
            d="M40 12 A28 28 0 0 1 67 43 L58 41 A19 19 0 0 0 40 21 Z"
            fill={`url(#blade-${uid})`}
          />
          <path
            d="M40 68 A28 28 0 0 1 13 37 L22 39 A19 19 0 0 0 40 59 Z"
            fill={`url(#core-${uid})`}
          />
          <polygon points="40,25 53,40 40,55 27,40" fill={`url(#blade-${uid})`} />
          <circle cx="40" cy="40" r="5.5" fill="#0c0805" stroke={rim} strokeWidth="1.8" />
        </g>
      )}

      {archetype === 'guard_barrier' && (
        <g stroke="#0c0805" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
          {/* Ornate kite-buckler shield with vertical steel ridge */}
          <path
            d="M40 11 L62 20 V39 C62 54, 51 64, 40 69 C29 64, 18 54, 18 39 V20 Z"
            fill={`url(#core-${uid})`}
          />
          <path
            d="M40 18 L55 24 V38 C55 49, 47 57, 40 61 C33 57, 25 49, 25 38 V24 Z"
            fill={`url(#blade-${uid})`}
            strokeWidth="1.7"
          />
          <path d="M40 18 V61 M26 35 H54" stroke="#0c0805" strokeWidth="2.2" />
          <circle cx="40" cy="35" r="5" fill="#fffbeb" stroke="#0c0805" strokeWidth="1.8" />
        </g>
      )}

      {archetype === 'support_pulse' && (
        <g stroke="#0c0805" strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
          {/* Radiant ascending lotus / resonance cross & rising chevrons */}
          <path
            d="M40 12 L47 32 L67 40 L47 48 L40 68 L33 48 L13 40 L33 32 Z"
            fill={`url(#blade-${uid})`}
          />
          <circle cx="40" cy="40" r="8" fill={`url(#core-${uid})`} />
          <path d="M22 22 L27 27 M58 22 L53 27 M22 58 L27 53 M58 58 L53 53" stroke={rim} strokeWidth="2.4" />
        </g>
      )}

      {archetype === 'debuff_hex' && (
        <g stroke="#0c0805" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
          {/* Fractured hex seal + downward curse fangs */}
          <polygon points="40,12 63,25 63,55 40,68 17,55 17,25" fill={`url(#core-${uid})`} />
          <polygon points="40,21 55,30 55,50 40,59 25,50 25,30" fill="#180d0b" stroke={rim} strokeWidth="1.6" />
          <path d="M29 31 L51 49 M51 31 L29 49" stroke="#fff8dc" strokeWidth="3.2" />
          <circle cx="40" cy="40" r="4.5" fill={primary} stroke="#0c0805" strokeWidth="1.6" />
        </g>
      )}

      {archetype === 'ultimate_overdrive' && (
        <g stroke="#0c0805" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
          {/* Prismatic Crown Nova Starburst */}
          <polygon
            points="40,6 47,25 67,16 56,34 74,40 56,46 67,64 47,55 40,74 33,55 13,64 24,46 6,40 24,34 13,16 33,25"
            fill={`url(#core-${uid})`}
          />
          <polygon
            points="40,19 46,34 61,40 46,46 40,61 34,46 19,40 34,34"
            fill="#fffbeb"
            strokeWidth="1.8"
          />
          <circle cx="40" cy="40" r="6.5" fill="#dc2626" stroke="#0c0805" strokeWidth="2" />
        </g>
      )}
    </svg>
  );
}

export default SkillCardIcon;
