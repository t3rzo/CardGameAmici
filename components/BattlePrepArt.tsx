'use client';

import type { EquipSlot } from '@/lib/data/equipment';
import type { TonicId } from '@/lib/game/tonics';
import type { Rarity } from '@/lib/rarity';
import { RARITY_COLORS } from '@/lib/rarity';

function rarityTint(rarity?: Rarity): string {
  return rarity ? RARITY_COLORS[rarity] : '#7e8ba8';
}

export function EquipmentIllustration({
  slot,
  itemName,
  rarity,
  size = 52,
}: {
  slot: EquipSlot;
  itemName?: string | null;
  rarity?: Rarity;
  size?: number;
}) {
  const glow = rarityTint(rarity);
  const equipped = Boolean(itemName);

  if (slot === 'weapon') {
    const isAxe = itemName?.includes('Ascia') || itemName?.includes('Kanabo');
    const isRifle = itemName?.includes('Fucile');
    const isGlitch = itemName?.includes('Glitch') || itemName?.includes('Vesuvio');
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={`wp-bg-${rarity ?? 'none'}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={glow} stopOpacity={equipped ? 0.34 : 0.08} />
            <stop offset="100%" stopColor={glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="wp-steel" x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f6fbff" />
            <stop offset="55%" stopColor={equipped ? glow : '#8391ad'} />
            <stop offset="100%" stopColor="#1e2845" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#wp-bg-${rarity ?? 'none'})`} />
        {isRifle ? (
          <g stroke="#e6eefc" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 38 L48 20 L54 24 L26 42 L20 50 L14 48 L18 40 Z" fill="url(#wp-steel)" />
            <path d="M28 31 L34 38" stroke="#f1c66c" strokeWidth="2.4" />
          </g>
        ) : isAxe ? (
          <g stroke="#eef4ff" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M18 50 L46 14" stroke="#c89a56" strokeWidth="4" strokeLinecap="round" />
            <path d="M34 14 C46 12, 54 20, 50 32 C42 29, 36 24, 34 14 Z" fill="url(#wp-steel)" />
            <circle cx="40" cy="21" r="2.5" fill={glow} />
          </g>
        ) : (
          <g stroke={isGlitch ? '#5cf2ff' : '#eef5ff'} strokeWidth="1.5" strokeLinejoin="round">
            <path d="M48 12 L52 16 L26 42 L20 38 Z" fill="url(#wp-steel)" />
            <path d="M17 35 L29 47" stroke="#f1c66c" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M14 50 L22 42" stroke="#9e6d3b" strokeWidth="4" strokeLinecap="round" />
            <circle cx="23" cy="41" r="2.2" fill={glow} />
          </g>
        )}
      </svg>
    );
  }

  if (slot === 'armor') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={`ar-bg-${rarity ?? 'none'}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={glow} stopOpacity={equipped ? 0.34 : 0.08} />
            <stop offset="100%" stopColor={glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ar-plate" x1="16" y1="12" x2="48" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e8f3ff" />
            <stop offset="50%" stopColor={equipped ? glow : '#6f7e9c'} />
            <stop offset="100%" stopColor="#16203a" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="28" fill={`url(#ar-bg-${rarity ?? 'none'})`} />
        <path
          d="M32 10 L50 18 V32 C50 43.5 41.5 51.5 32 55 C22.5 51.5 14 43.5 14 32 V18 L32 10 Z"
          fill="url(#ar-plate)"
          stroke={equipped ? '#fff5dc' : '#7a88a8'}
          strokeWidth="1.6"
        />
        <path d="M32 16 V49 M20 26 H44" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="32" cy="26" r="3.4" fill={equipped ? '#f1c66c' : '#556280'} />
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`ac-bg-${rarity ?? 'none'}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={glow} stopOpacity={equipped ? 0.36 : 0.08} />
          <stop offset="100%" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill={`url(#ac-bg-${rarity ?? 'none'})`} />
      <circle cx="32" cy="36" r="14" stroke={equipped ? '#f1c66c' : '#7382a3'} strokeWidth="4.5" />
      <circle cx="32" cy="36" r="14" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" />
      <polygon
        points="32,12 40,21 32,27 24,21"
        fill={equipped ? glow : '#5a6887'}
        stroke="#ffffff"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function TonicIllustration({ tonicId, size = 44 }: { tonicId: TonicId; size?: number }) {
  const palette: Record<TonicId, { liquid: string; glow: string; accent: string }> = {
    none: { liquid: '#394563', glow: '#536285', accent: '#93a2c4' },
    vitale: { liquid: '#38d399', glow: '#5ee39a', accent: '#c9ffe6' },
    furia: { liquid: '#ff5c6a', glow: '#ff9066', accent: '#ffe1b5' },
    bastione: { liquid: '#5cf2ff', glow: '#6ba8ff', accent: '#dffbff' },
  };
  const { liquid, glow, accent } = palette[tonicId];

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="27" r="17" fill={glow} fillOpacity={tonicId === 'none' ? 0.08 : 0.22} />
      <rect x="20" y="7" width="8" height="4" rx="1.5" fill="#c79553" />
      <path
        d="M19 11 H29 V16 L36 27 C37.5 29.5 36.5 37 30 39 H18 C11.5 37 10.5 29.5 12 27 L19 16 V11 Z"
        fill="rgba(12, 18, 36, 0.72)"
        stroke="rgba(255, 255, 255, 0.55)"
        strokeWidth="1.5"
      />
      {tonicId !== 'none' && (
        <path
          d="M14.2 28.5 L33.8 28.5 C34.5 32.5 32.5 36.2 29 37.3 H19 C15.5 36.2 13.5 32.5 14.2 28.5 Z"
          fill={liquid}
          fillOpacity="0.92"
        />
      )}
      <circle cx="21" cy="32" r="1.6" fill={accent} />
      <circle cx="27" cy="33.5" r="1.1" fill={accent} />
    </svg>
  );
}
