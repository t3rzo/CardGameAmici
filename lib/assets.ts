export const FALLBACK_IMAGE = '/placeholder.svg';

export function imageUrl(cardName: string): string {
  if (cardName === 'Michele Castaldo') return '/images/michele-original.png';
  if (cardName === 'Ugo e Cesarini') return '/images/ugo-cesarini-original.png';
  return `/images/${encodeURIComponent(cardName)}.png`;
}

export function soundUrl(cardName: string): string {
  return `/sounds/${encodeURIComponent(cardName)}.mp3`;
}
