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

export function fromRpg(s: RpgStats): Stats {
  return { attack: s.attacco, health: s.vita, defense: s.difesa, speed: s.velocità };
}

/** Inverse di `fromLegacy`/`fromRpg`: servono solo a scrivere il formato storico dei salvataggi finché non è collegato lo schema v1 (task 1.6). */
export function toLegacy(s: Stats): LegacyStats {
  return { forza: s.attack, velocità: s.speed, tecnica: s.defense, mentalità: s.health };
}

export function toRpg(s: Stats): RpgStats {
  return { attacco: s.attack, vita: s.health, difesa: s.defense, velocità: s.speed };
}

/** Statistiche di una carta dalle sue definizioni (nome e rarità). */
export function genStats(name: string, rarity: Rarity): Stats {
  return fromLegacy(genStatsLegacy(name, rarity));
}

/** Nomi con cui una statistica è comparsa nei dati salvati: forma storica, forma RPG, forma canonica e variante senza accento. */
const STAT_ALIASES: Record<keyof Stats, readonly string[]> = {
  attack: ['attack', 'attacco', 'forza'],
  health: ['health', 'vita', 'mentalita', 'mentalità'],
  defense: ['defense', 'difesa', 'tecnica'],
  speed: ['speed', 'velocita', 'velocità'],
};

/**
 * Legge statistiche da dati salvati in uno qualsiasi dei formati noti.
 * Le chiavi sono confrontate dopo la normalizzazione Unicode NFC, così una "à" scritta in forma
 * scomposta (frequente su macOS) non diventa una chiave diversa.
 * Se una statistica manca o non è un numero finito restituisce undefined: nessun valore inventato.
 */
export function parseStats(input: unknown): Stats | undefined {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return undefined;
  const byKey = new Map<string, unknown>();
  for (const [key, value] of Object.entries(input)) byKey.set(key.normalize('NFC'), value);

  const out: Partial<Stats> = {};
  for (const stat of STAT_KEYS) {
    const found = STAT_ALIASES[stat].map((alias) => byKey.get(alias.normalize('NFC'))).find((v) => v !== undefined);
    if (typeof found !== 'number' || !Number.isFinite(found)) return undefined;
    out[stat] = found;
  }
  return out as Stats;
}

export function sumStats(s: Stats): number {
  return s.attack + s.health + s.defense + s.speed;
}
