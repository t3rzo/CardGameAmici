export const RARITIES = [
  'comune',
  'non-comune',
  'raro',
  'epico',
  'leggendario',
  'esotico',
  'mitico',
  'segreto',
] as const;

export type Rarity = (typeof RARITIES)[number];

export const RARITY_COLORS: Record<Rarity, string> = {
  comune: '#7f8c8d',
  'non-comune': '#27ae60',
  raro: '#2980b9',
  epico: '#8e44ad',
  leggendario: '#f1c40f',
  esotico: '#ff512f',
  mitico: '#e74c3c',
  segreto: '#00f2ff',
};

/** Pesi relativi, non percentuali: la selezione normalizza sul totale. */
export const RARITY_WEIGHTS: Record<Rarity, number> = {
  comune: 50,
  'non-comune': 25,
  raro: 12,
  epico: 8,
  leggendario: 4,
  esotico: 2,
  mitico: 1,
  segreto: 0.5,
};

/** Intervallo [min, max] delle statistiche generate per ogni rarità. */
export const RARITY_RANGES: Record<Rarity, readonly [number, number]> = {
  comune: [27, 33],
  'non-comune': [35, 41],
  raro: [43, 49],
  epico: [51, 57],
  leggendario: [59, 65],
  esotico: [67, 73],
  mitico: [75, 81],
  segreto: [83, 89],
};

export function rarityRank(rarity: Rarity): number {
  return RARITIES.indexOf(rarity);
}
