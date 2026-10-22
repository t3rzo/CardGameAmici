export const FALLBACK_IMAGE = '/placeholder.svg';

export function imageUrl(cardName: string): string {
  return `/images/${encodeURIComponent(cardName)}.png`;
}

export function soundUrl(cardName: string): string {
  return `/sounds/${encodeURIComponent(cardName)}.mp3`;
}
