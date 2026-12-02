export const FALLBACK_IMAGE = '/placeholder.svg';

export function imageUrl(cardName: string): string {
  if (cardName === 'Michele Castaldo') return '/images/michele-original.png';
  return `/images/${encodeURIComponent(cardName)}.png`;
}

const CARD_SOUNDS = new Set([
  'Antonio e Bruno (VARIANT)',
  'Antonio e Cesarini',
  'Antonio e Stepan',
  'Bruno e Stepan',
  'Bruno Silvati',
  'Il Trio Tarallo',
  'Marco e Antonio',
  'Marco e Cesarini',
  'Michele e Cesarini',
  'Michele e Marco',
  'Michele e Stepan',
  'Stepan Maksyimiv',
  'Ugo e Cesarini',
  'Ugo Verola',
  'Umberto Cesarini',
]);

export function hasCardSound(cardName: string): boolean {
  return CARD_SOUNDS.has(cardName);
}

export function soundUrl(cardName: string): string {
  return `/sounds/${encodeURIComponent(cardName)}.mp3`;
}
