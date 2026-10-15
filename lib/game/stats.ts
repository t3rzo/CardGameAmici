import { RARITY_RANGES, type Rarity } from '../rarity';

/** Formato storico delle statistiche (usato nei salvataggi esistenti). */
export interface LegacyStats {
  forza: number;
  velocità: number;
  tecnica: number;
  mentalità: number;
}

/** Significato di gioco: forza=attacco, mentalità=vita, tecnica=difesa. */
export interface RpgStats {
  attacco: number;
  vita: number;
  difesa: number;
  velocità: number;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

/** CRC32 senza segno, identico a crc32() di PHP, così le statistiche restano quelle di prima. */
export function crc32(input: string): number {
  let crc = 0xffffffff;
  for (const byte of new TextEncoder().encode(input)) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Statistiche deterministiche da nome e rarità (porting di genStats/genStatsLegacy di cards.php). */
export function genStatsLegacy(name: string, rarity: Rarity): LegacyStats {
  const seed = crc32(name) % 1000;
  const [min, max] = RARITY_RANGES[rarity];
  const span = max - min + 1;
  const pick = (divisor: number) => (Math.floor(seed / divisor) % span) + min;
  return { forza: pick(1), velocità: pick(11), tecnica: pick(7), mentalità: pick(3) };
}

export function legacyToRpg(s: Partial<LegacyStats>): RpgStats {
  return {
    attacco: s.forza ?? 50,
    vita: s.mentalità ?? 50,
    difesa: s.tecnica ?? 50,
    velocità: s.velocità ?? 50,
  };
}

export function sumStats(s: Partial<LegacyStats> | RpgStats): number {
  return (Object.values(s) as Array<number | undefined>).reduce<number>((total, v) => total + (v ?? 0), 0);
}
