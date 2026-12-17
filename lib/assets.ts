import { publicMediaUrl } from './battle2d-cdn';

export const FALLBACK_IMAGE = '/placeholder.svg';

/** Carte con file audio reale presente in public/sounds/<Nome>.mp3. */
export const CARD_AUDIO_AVAILABLE: ReadonlySet<string> = new Set([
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

export function imageUrl(cardName: string): string {
  if (cardName === 'Michele Castaldo') return '/images/michele-original.png';
  if (cardName === 'Ugo e Cesarini') return '/images/ugo-cesarini-original.png';
  return `/images/${encodeURIComponent(cardName)}.png`;
}

export function hasCardSound(cardName: string): boolean {
  return CARD_AUDIO_AVAILABLE.has(cardName);
}

export function soundUrl(cardName: string): string {
  return publicMediaUrl(`/sounds/${encodeURIComponent(cardName)}.mp3`);
}
