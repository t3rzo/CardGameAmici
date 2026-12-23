/**
 * Sistema delle 4 Essenze originali di CardGameAmici:
 * - CAOS (#dc2626): furia, impatto, rottura equilibrio
 * - BREZZA (#10b981): calma, barriere, flusso disciplinato
 * - ESTRO (#f59e0b / #8b5cf6): genio creativo, combo imprevedibili, critici
 * - ASSOLUTO (#fbbf24 / ossidiana): anomalie Segrete ed Esotiche fuori dal triangolo
 *
 * Triangolo: CAOS > BREZZA > ESTRO > CAOS
 * - Vantaggio: +25% danni, +35% Rottura Equilibrio
 * - Svantaggio: -15% danni
 * - ASSOLUTO: +15% danni contro tutte le Essenze, subisce danno neutro da tutte
 */

export type ElementId = 'caos' | 'brezza' | 'estro' | 'assoluto';

export const ELEMENT_IDS: readonly ElementId[] = ['caos', 'brezza', 'estro', 'assoluto'] as const;

export interface ElementMeta {
  id: ElementId;
  label: string;
  subtitle: string;
  color: string;
  secondaryColor: string;
  glowColor: string;
  bgTint: string;
  beats: ElementId | null;
  weakTo: ElementId | null;
  description: string;
}

export const ELEMENT_META: Readonly<Record<ElementId, ElementMeta>> = {
  caos: {
    id: 'caos',
    label: 'CAOS',
    subtitle: 'Furia & Impatto',
    color: '#dc2626',
    secondaryColor: '#f97316',
    glowColor: 'rgba(220, 38, 38, 0.45)',
    bgTint: 'rgba(220, 38, 38, 0.14)',
    beats: 'brezza',
    weakTo: 'estro',
    description: 'Travolge la Brezza (+25% danni, +35% Rottura Equilibrio). Soffre l’Estro.',
  },
  brezza: {
    id: 'brezza',
    label: 'BREZZA',
    subtitle: 'Calma & Flusso',
    color: '#10b981',
    secondaryColor: '#38bdf8',
    glowColor: 'rgba(16, 185, 129, 0.45)',
    bgTint: 'rgba(16, 185, 129, 0.14)',
    beats: 'estro',
    weakTo: 'caos',
    description: 'Spegne l’Estro (+25% danni, +35% Rottura Equilibrio). Soffre il Caos.',
  },
  estro: {
    id: 'estro',
    label: 'ESTRO',
    subtitle: 'Genio & Combo',
    color: '#f59e0b',
    secondaryColor: '#8b5cf6',
    glowColor: 'rgba(245, 158, 11, 0.45)',
    bgTint: 'rgba(139, 92, 246, 0.14)',
    beats: 'caos',
    weakTo: 'brezza',
    description: 'Spezza il Caos (+25% danni, +35% Rottura Equilibrio). Soffre la Brezza.',
  },
  assoluto: {
    id: 'assoluto',
    label: 'ASSOLUTO',
    subtitle: 'Anomalia Suprema',
    color: '#fbbf24',
    secondaryColor: '#18181b',
    glowColor: 'rgba(251, 191, 36, 0.5)',
    bgTint: 'rgba(251, 191, 36, 0.16)',
    beats: null,
    weakTo: null,
    description: 'Anomalia fuori dal triangolo: +15% danni contro ogni Essenza e nessuna debolezza.',
  },
};

export type AdvantageTier = 'advantage' | 'disadvantage' | 'apex' | 'neutral';

export interface ElementAdvantageResult {
  tier: AdvantageTier;
  damageMult: number;
  postureBreakMult: number;
  label: string;
  isAdvantage: boolean;
  isDisadvantage: boolean;
}

export function getElementAdvantage(atk: ElementId, def: ElementId): ElementAdvantageResult {
  if (atk === 'assoluto') {
    return {
      tier: 'apex',
      damageMult: 1.15,
      postureBreakMult: 1.15,
      label: 'ASSOLUTO +15%',
      isAdvantage: true,
      isDisadvantage: false,
    };
  }
  if (def === 'assoluto' || atk === def) {
    return {
      tier: 'neutral',
      damageMult: 1,
      postureBreakMult: 1,
      label: 'NEUTRO',
      isAdvantage: false,
      isDisadvantage: false,
    };
  }
  if (ELEMENT_META[atk].beats === def) {
    return {
      tier: 'advantage',
      damageMult: 1.25,
      postureBreakMult: 1.35,
      label: 'VANTAGGIO +25%',
      isAdvantage: true,
      isDisadvantage: false,
    };
  }
  if (ELEMENT_META[atk].weakTo === def) {
    return {
      tier: 'disadvantage',
      damageMult: 0.85,
      postureBreakMult: 1,
      label: 'SVANTAGGIO −15%',
      isAdvantage: false,
      isDisadvantage: true,
    };
  }
  return {
    tier: 'neutral',
    damageMult: 1,
    postureBreakMult: 1,
    label: 'NEUTRO',
    isAdvantage: false,
    isDisadvantage: false,
  };
}

/** Mappa completa delle 25 carte del catalogo alle 4 Essenze Amici. */
export const CARD_ELEMENTS: Readonly<Record<string, ElementId>> = {
  // CAOS (8)
  'Antonio Marino': 'caos',
  'Marco Manna': 'caos',
  'Antonio e Stepan': 'caos',
  'Marco e Antonio': 'caos',
  'Marco e Cesarini': 'caos',
  'Marco e Stepan': 'caos',
  'Stepan Maksyimiv': 'caos',
  'Umberto Cesarini': 'caos',

  // BREZZA (7)
  'Bruno Silvati': 'brezza',
  'Antonio e Bruno': 'brezza',
  'Antonio e Bruno (VARIANT)': 'brezza',
  'Michele e Bruno': 'brezza',
  'Marco e Bruno': 'brezza',
  'Ugo Verola': 'brezza',
  'Antonio e Cesarini': 'brezza',

  // ESTRO (7)
  'Michele Castaldo': 'estro',
  'Ugo e Cesarini': 'estro',
  'Michele e Ugo': 'estro',
  'Michele e Marco': 'estro',
  'Michele e Antonio': 'estro',
  'Michele e Stepan': 'estro',
  'Stepan e Cesarini': 'estro',

  // ASSOLUTO (3 — Segrete & Esotica)
  'Il Trio Tarallo': 'assoluto',
  'Michele e Cesarini': 'assoluto',
  'Bruno e Stepan': 'assoluto',
};

/** Mappa completa dei nemici PvE e Boss Raid alle 4 Essenze Amici. */
export const ENEMY_ELEMENTS: Readonly<Record<string, ElementId>> = {
  'Mario Postongino': 'caos',
  'Matteo Iazzetta': 'estro',
  'Cesarini Shadow': 'estro',
  'Bruno il Pinguino': 'brezza',
  'Stepan il Guerriero': 'caos',
  'Umberto il Dio': 'assoluto',
  'Stepan Il Parthenopeo': 'caos',
  'Pinguino (Posa Akainu)': 'assoluto',
  'Avversario di prova': 'brezza',
};

const CARD_ELEMENTS_LOWER = new Map<string, ElementId>(
  Object.entries(CARD_ELEMENTS).map(([name, el]) => [name.toLowerCase(), el]),
);

const ENEMY_ELEMENTS_LOWER = new Map<string, ElementId>(
  Object.entries(ENEMY_ELEMENTS).map(([name, el]) => [name.toLowerCase(), el]),
);

export function getCardElement(name: string): ElementId {
  if (Object.hasOwn(CARD_ELEMENTS, name)) return CARD_ELEMENTS[name];
  const normalized = name.trim().toLowerCase();
  return CARD_ELEMENTS_LOWER.get(normalized) ?? 'estro';
}

export function getEnemyElement(idOrName: string): ElementId {
  if (Object.hasOwn(ENEMY_ELEMENTS, idOrName)) return ENEMY_ELEMENTS[idOrName];
  const normalized = idOrName.trim().toLowerCase();
  const enemyMatch = ENEMY_ELEMENTS_LOWER.get(normalized);
  if (enemyMatch) return enemyMatch;
  const cardMatch = CARD_ELEMENTS_LOWER.get(normalized);
  if (cardMatch) return cardMatch;
  return 'caos';
}
