/** Regole economiche pronte per backend autorevole: scambi 1-a-1 e aste con fasce di prezzo e tassa anti-inflazione. */
import type { Rarity } from '../rarity';
import type { CardMetaV1 } from '../save';

export const AUCTION_TAX_RATE = 0.1;

export interface PriceBand {
  min: number;
  max: number;
}

export const AUCTION_PRICE_BANDS: Readonly<Record<Rarity, PriceBand>> = {
  comune: { min: 20, max: 120 },
  'non-comune': { min: 40, max: 220 },
  raro: { min: 80, max: 450 },
  epico: { min: 160, max: 900 },
  esotico: { min: 250, max: 1400 },
  leggendario: { min: 400, max: 2200 },
  mitico: { min: 800, max: 4500 },
  segreto: { min: 1500, max: 9000 },
};

export function isTradableEntry(meta: CardMetaV1 | undefined): { tradable: boolean; reason?: string } {
  if (!meta || meta.copies < 1) return { tradable: false, reason: 'Carta non posseduta.' };
  if (meta.bound) return { tradable: false, reason: 'Carta vincolata all’account.' };
  if (meta.copies < 2) {
    return { tradable: false, reason: 'Serve almeno una copia extra (≥2 copie) per scambiare o mettere all’asta.' };
  }
  return { tradable: true };
}

export function validateAuctionListing(
  meta: CardMetaV1 | undefined,
  rarity: Rarity,
  startingBid: number,
): { ok: boolean; reason?: string; taxOnSale: number; sellerNet: number; band: PriceBand } {
  const band = AUCTION_PRICE_BANDS[rarity];
  const trade = isTradableEntry(meta);
  if (!trade.tradable) return { ok: false, reason: trade.reason, taxOnSale: 0, sellerNet: 0, band };
  if (!Number.isSafeInteger(startingBid) || startingBid < band.min || startingBid > band.max) {
    return {
      ok: false,
      reason: `Offerta iniziale fuori fascia per ${rarity}: consentito ${band.min}–${band.max} Fragment.`,
      taxOnSale: 0,
      sellerNet: 0,
      band,
    };
  }
  const taxOnSale = Math.ceil(startingBid * AUCTION_TAX_RATE);
  return { ok: true, taxOnSale, sellerNet: startingBid - taxOnSale, band };
}
