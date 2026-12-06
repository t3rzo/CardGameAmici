'use client';

import type { ReactNode } from 'react';

export function Glyph({ name, size = 22 }: { name: string; size?: number }) {
  const shapes: Record<string, ReactNode> = {
    star: <><path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z" /><path d="M12 6v12M6 12h12" /></>,
    gem: <><path d="m6 4-4 6 10 11 10-11-4-6ZM2 10h20M6 4l6 17 6-17M6 4h12" /></>,
    home: <><path d="m3 10 9-7 9 7v11H3Z" /><path d="M9 21v-8h6v8" /></>,
    cards: <><rect x="6" y="3" width="14" height="18" rx="2" /><path d="M3 6v14M10 9l3-3 3 3-3 4Z" /></>,
    sword: <><path d="m5 19 12-12 4-4-1 6L8 21M3 16l5 5M7 14l4 4" /></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    bolt: <path d="m14 2-9 12h7l-2 8 9-12h-7Z" />,
    save: <><path d="M5 4h11l3 3v13H5Z" /><path d="M8 4v5h7V4M8 20v-6h8v6" /></>,
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name] ?? shapes.star}</svg>;
}

export function RollingNumber({ value }: { value: number }) {
  const text = new Intl.NumberFormat('it-IT').format(value);
  return <span className="rs-number" aria-label={text}>
    <span aria-hidden="true">{text.split('').map((digit, index) => /\d/.test(digit)
      ? <span className="rs-digit" key={index}><span className="rs-digit-reel" style={{ transform: `translateY(-${Number(digit) * 10}%)` }}>{'0123456789'.split('').map((d) => <span key={d}>{d}</span>)}</span></span>
      : <span key={index}>{digit}</span>)}</span>
  </span>;
}
