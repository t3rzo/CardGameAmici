import { RARITY_RANGES, type Rarity } from '../rarity';

/** Formato storico delle statistiche (usato nei salvataggi esistenti). */
export interface LegacyStats {
  forza: number;
  velocità: number;
  tecnica: number;
  mentalità: number;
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
  const legacyRanges: Record<Rarity, readonly [number, number]> = {
    comune: [10, 30], 'non-comune': [25, 45], raro: [40, 60], epico: [55, 75],
    leggendario: [70, 90], esotico: [75, 95], mitico: [80, 100], segreto: [90, 100],
  };
  const [min, max] = legacyRanges[rarity];
  const span = max - min + 1;
  const pick = (divisor: number) => (Math.floor(seed / divisor) % span) + min;
  return { forza: pick(1), velocità: pick(11), tecnica: pick(7), mentalità: pick(3) };
}

/**
 * Statistiche canoniche: nomi ASCII, uniche usate dal codice nuovo.
 * Mappatura verificata sul codice: forza=attacco=attack, mentalità=vita=health, tecnica=difesa=defense, velocità=speed.
 */
export interface Stats {
  attack: number;
  health: number;
  defense: number;
  speed: number;
}

export const STAT_KEYS = ['attack', 'health', 'defense', 'speed'] as const satisfies ReadonlyArray<keyof Stats>;

export function fromLegacy(s: LegacyStats): Stats {
  return { attack: s.forza, health: s.mentalità, defense: s.tecnica, speed: s.velocità };
}

/** Statistiche di una carta dalle sue definizioni (nome e rarità). */
export function genStats(name: string, rarity: Rarity): Stats {
  const [min, max] = RARITY_RANGES[rarity];
  const middle = (min + max) / 2;
  const offsets = [-3, -1, 1, 3];
  // Un budget fisso evita carte della stessa rarità nettamente inferiori in tutto.
  // Il nome distribuisce le specializzazioni senza cambiare il totale.
  for (let i = offsets.length - 1; i > 0; i--) {
    const j = crc32(`${name}:${i}`) % (i + 1);
    [offsets[i], offsets[j]] = [offsets[j], offsets[i]];
  }
  return { attack: middle + offsets[0], health: middle + offsets[1], defense: middle + offsets[2], speed: middle + offsets[3] };
}

export function sumStats(s: Stats): number {
  return s.attack + s.health + s.defense + s.speed;
}
