/**
 * Kit di combattimento completo a 4 Carte Abilità + 1 Carta Ultima per tutte le 25 carte del catalogo:
 * - attack_a   (godotMoveSlot: 'attack_1') — Attacco rapido / multi-colpo / rottura Equilibrio / starter Catena
 * - attack_b   (godotMoveSlot: 'attack_2') — Attacco pesante / debuff / Sanguinamento / Ustione / Rottura Difesa / finisher
 * - tactical_a (godotMoveSlot: 'stance')   — Stance / Contrattacco / Provocazione / Guardia / Barriera
 * - tactical_b (godotMoveSlot: 'support')  — Supporto / Buff / Cura / Purificazione / Carica Sfere / Firma unica
 * - ultimate   (godotMoveSlot: 'ultimate') — Carta Dorata Ultima (sbloccata a 5 Sfere Ultima)
 *
 * Mantiene piena retrocompatibilità con `signature`, `ultimate`, `CHARACTER_SKILL_KITS`,
 * `characterSkillKit` e `getCharacterSkillKit`.
 */

import { getCardElement, type ElementId } from './elements';

export type SkillVfxKind =
  | 'slash'
  | 'fire'
  | 'lightning'
  | 'shatter'
  | 'shield'
  | 'drain'
  | 'flurry'
  | 'burst';

export type SkillCardSlot =
  | 'attack_a'
  | 'attack_b'
  | 'tactical_a'
  | 'tactical_b'
  | 'ultimate';

export type SkillCardCategory =
  | 'attack'
  | 'stance'
  | 'defense'
  | 'support'
  | 'signature'
  | 'ultimate';

export type SkillAnimationArchetype =
  | 'strike_light'
  | 'strike_heavy'
  | 'multi_slash'
  | 'ranged_burst'
  | 'stance_aura'
  | 'guard_barrier'
  | 'support_pulse'
  | 'debuff_hex'
  | 'ultimate_overdrive';

export type GodotMoveSlot =
  | 'attack_1'
  | 'attack_2'
  | 'stance'
  | 'support'
  | 'ultimate';

export type SkillRank = 1 | 2 | 3;

export interface SkillRankSpec {
  damageMult: number;
  postureBreak: number;
  shieldPctMaxHp?: number;
  healPctMaxHp?: number;
  atkBuffPct?: number;
  atkBuffTurns?: number;
  defBuffPct?: number;
  defBuffTurns?: number;
  counterPct?: number;
  counterTurns?: number;
  tauntTurns?: number;
  dot?: { kind: 'bleed' | 'burn'; pctMaxHp: number; turns: number };
  armorBreak?: { ratio: number; turns: number };
  stun?: boolean;
  cleanse?: boolean;
  ultOrbGain?: number;
  cardRankUp?: number;
  hits?: number;
  guaranteedCrit?: boolean;
  lifestealPct?: number;
  summary: string;
}

export interface SkillCardDefinition {
  id: string;
  slot: SkillCardSlot;
  name: string;
  shortLabel: string;
  category: SkillCardCategory;
  animationArchetype: SkillAnimationArchetype;
  godotMoveSlot: GodotMoveSlot;
  artPath: string;
  vfx: SkillVfxKind;
  accentColor: string;
  ranks: Readonly<Record<SkillRank, SkillRankSpec>>;
}

export interface CharacterActiveMove {
  id: string;
  name: string;
  /** Etichetta breve per il pulsante tattile dentro la mappa (nessuna descrizione in scontro). */
  shortLabel: string;
  /** Regola completa letta in Collezione, Evocazione e Preparazione (mai mostrata in combattimento). */
  description: string;
  icon: string;
  vfx: SkillVfxKind;
  accentColor: string;
  /** Turni di ricarica (solo per Skill Firma; 0 per Ultima). */
  cooldown: number;
  /** Costo in Energia (0 per Skill Firma; 100 per Ultima). */
  energyCost: number;
  /** Energia generata all'attivazione (solo per Skill Firma). */
  energyGain?: number;
  /** Moltiplicatore totale sull'attacco base (0 se puramente difensiva/supporto). */
  damageMultiplier: number;
  /** Numero di colpi consecutivi (es. 2 o 3 per raffica). */
  hits?: number;
  guaranteedCrit?: boolean;
  armorBreak?: { ratio: number; turns: number };
  dot?: { kind: 'bleed' | 'burn'; pctMaxHp: number; turns: number };
  stun?: boolean;
  shieldPctMaxHp?: number;
  lifestealPct?: number;
  healPctMaxHp?: number;
  atkBuff?: { ratio: number; turns: number };
}

export interface CharacterSkillKit {
  slug: string;
  element: ElementId;
  /** Le 4 carte abilità del mazzo personale (attack_a, attack_b, tactical_a, tactical_b). */
  cards: readonly [
    SkillCardDefinition,
    SkillCardDefinition,
    SkillCardDefinition,
    SkillCardDefinition,
  ];
  /** La carta dorata Ultima (sbloccata a 5 Sfere Ultima). */
  ultimateCard: SkillCardDefinition;
  /** Tutte e 5 le carte del kit in ordine canonico. */
  allCards: readonly [
    SkillCardDefinition,
    SkillCardDefinition,
    SkillCardDefinition,
    SkillCardDefinition,
    SkillCardDefinition,
  ];
  /** Retrocompatibilità con il motore 4-mosse legacy e test esistenti. */
  signature: CharacterActiveMove;
  ultimate: CharacterActiveMove;
}

export const SLOT_TO_GODOT_MOVE: Readonly<Record<SkillCardSlot, GodotMoveSlot>> = {
  attack_a: 'attack_1',
  attack_b: 'attack_2',
  tactical_a: 'stance',
  tactical_b: 'support',
  ultimate: 'ultimate',
};

export function slugifyCharacterName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function skillCardArtPath(slug: string, slot: SkillCardSlot): string {
  return `/assets/skill-cards/${slug}/${slot}.webp`;
}

interface CardInput {
  slot: SkillCardSlot;
  name: string;
  shortLabel: string;
  category: SkillCardCategory;
  animationArchetype: SkillAnimationArchetype;
  vfx: SkillVfxKind;
  accentColor: string;
  ranks: Readonly<Record<SkillRank, SkillRankSpec>>;
}

function makeCard(slug: string, input: CardInput): SkillCardDefinition {
  return {
    id: `${slug}__${input.slot}`,
    slot: input.slot,
    name: input.name,
    shortLabel: input.shortLabel,
    category: input.category,
    animationArchetype: input.animationArchetype,
    godotMoveSlot: SLOT_TO_GODOT_MOVE[input.slot],
    artPath: skillCardArtPath(slug, input.slot),
    vfx: input.vfx,
    accentColor: input.accentColor,
    ranks: input.ranks,
  };
}

interface RawKitSpec {
  signature: CharacterActiveMove;
  ultimate: CharacterActiveMove;
  attack_a: Omit<CardInput, 'slot'>;
  attack_b: Omit<CardInput, 'slot'>;
  tactical_a: Omit<CardInput, 'slot'>;
  tactical_b: Omit<CardInput, 'slot'>;
  ultimateRanks: Readonly<Record<SkillRank, SkillRankSpec>>;
}

function buildKit(cardName: string, raw: RawKitSpec): CharacterSkillKit {
  const slug = slugifyCharacterName(cardName);
  const element = getCardElement(cardName);
  const attackA = makeCard(slug, { ...raw.attack_a, slot: 'attack_a' });
  const attackB = makeCard(slug, { ...raw.attack_b, slot: 'attack_b' });
  const tacticalA = makeCard(slug, { ...raw.tactical_a, slot: 'tactical_a' });
  const tacticalB = makeCard(slug, { ...raw.tactical_b, slot: 'tactical_b' });
  const ultimateCard = makeCard(slug, {
    slot: 'ultimate',
    name: raw.ultimate.name,
    shortLabel: raw.ultimate.shortLabel,
    category: 'ultimate',
    animationArchetype: 'ultimate_overdrive',
    vfx: raw.ultimate.vfx,
    accentColor: raw.ultimate.accentColor,
    ranks: raw.ultimateRanks,
  });

  return {
    slug,
    element,
    cards: [attackA, attackB, tacticalA, tacticalB],
    ultimateCard,
    allCards: [attackA, attackB, tacticalA, tacticalB, ultimateCard],
    signature: raw.signature,
    ultimate: raw.ultimate,
  };
}

const RAW_KITS: Readonly<Record<string, RawKitSpec>> = {
  'Michele Castaldo': {
    signature: {
      id: 'michele-sig',
      name: 'Onda del Terzo',
      shortLabel: 'Onda 3°',
      description: 'Colpo concentrato ×1.45 che spezza la difesa nemica (−30% DIF per 2 turni). Ricarica: 3 turni.',
      icon: '⚡',
      vfx: 'shatter',
      accentColor: '#f5b841',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      armorBreak: { ratio: 0.3, turns: 2 },
    },
    ultimate: {
      id: 'michele-ult',
      name: 'Furia Super Saiyan 3',
      shortLabel: 'Furia SS3',
      description: 'Raffica in 3 colpi (×2.35 totali) con critico garantito e +25% ATT per 2 turni.',
      icon: '💥',
      vfx: 'burst',
      accentColor: '#ffd452',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.35,
      hits: 3,
      guaranteedCrit: true,
      atkBuff: { ratio: 0.25, turns: 2 },
    },
    attack_a: {
      name: 'Raffica Lampo',
      shortLabel: 'Lampo',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#f5b841',
      ranks: {
        1: { damageMult: 1.05, postureBreak: 16, hits: 2, summary: '2 colpi rapidi ×1.05 · 16 Rottura.' },
        2: { damageMult: 1.45, postureBreak: 26, hits: 3, summary: '3 colpi rapidi ×1.45 · 26 Rottura.' },
        3: { damageMult: 2.0, postureBreak: 40, hits: 3, guaranteedCrit: true, summary: '3 colpi ×2.00 Crit garantito · 40 Rottura.' },
      },
    },
    attack_b: {
      name: 'Onda del Terzo',
      shortLabel: 'Onda 3°',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'shatter',
      accentColor: '#eab308',
      ranks: {
        1: { damageMult: 1.25, postureBreak: 18, armorBreak: { ratio: 0.22, turns: 2 }, summary: 'Onda ×1.25 · −22% DIF nemica (2t).' },
        2: { damageMult: 1.65, postureBreak: 28, armorBreak: { ratio: 0.3, turns: 2 }, summary: 'Onda ×1.65 · −30% DIF nemica (2t).' },
        3: { damageMult: 2.25, postureBreak: 42, armorBreak: { ratio: 0.4, turns: 3 }, summary: 'Onda ×2.25 · −40% DIF nemica (3t).' },
      },
    },
    tactical_a: {
      name: 'Postura Elettrica',
      shortLabel: 'Postura',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'lightning',
      accentColor: '#8b5cf6',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.14, counterPct: 0.7, counterTurns: 1, summary: 'Scudo 14% HP + Contrattacco ×0.70 (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.22, counterPct: 1.0, counterTurns: 2, summary: 'Scudo 22% HP + Contrattacco ×1.00 (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.32, counterPct: 1.35, counterTurns: 2, defBuffPct: 0.25, defBuffTurns: 2, summary: 'Scudo 32% HP + Contrattacco ×1.35 +25% DIF.' },
      },
    },
    tactical_b: {
      name: 'Carica Aura SS3',
      shortLabel: 'Aura SS3',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'lightning',
      accentColor: '#ffd452',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.2, atkBuffTurns: 2, ultOrbGain: 1, summary: '+20% ATT (2t) · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.3, atkBuffTurns: 2, ultOrbGain: 1, cardRankUp: 1, summary: '+30% ATT (2t) · +1 Sfera · Rango+1 a 1 carta.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.42, atkBuffTurns: 3, ultOrbGain: 2, cardRankUp: 1, cleanse: true, summary: 'Purifica · +42% ATT · +2 Sfere · Rango+1.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.45, postureBreak: 48, hits: 3, guaranteedCrit: true, atkBuffPct: 0.25, atkBuffTurns: 2, summary: '3 colpi ×2.45 Crit garantito · +25% ATT (2t).' },
      2: { damageMult: 2.85, postureBreak: 56, hits: 3, guaranteedCrit: true, atkBuffPct: 0.32, atkBuffTurns: 2, summary: '3 colpi ×2.85 Crit garantito · +32% ATT (2t).' },
      3: { damageMult: 3.3, postureBreak: 65, hits: 3, guaranteedCrit: true, atkBuffPct: 0.4, atkBuffTurns: 3, summary: '3 colpi ×3.30 Crit garantito · +40% ATT (3t).' },
    },
  },

  'Marco Manna': {
    signature: {
      id: 'marco-sig',
      name: 'Mestolata Bollente',
      shortLabel: 'Mestolata',
      description: 'Colpo ×1.40 che infligge Ustione (6% HP max per 2 turni) e recupera 12% HP.',
      icon: '🔥',
      vfx: 'fire',
      accentColor: '#f97316',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.4,
      dot: { kind: 'burn', pctMaxHp: 0.06, turns: 2 },
      healPctMaxHp: 0.12,
    },
    ultimate: {
      id: 'marco-ult',
      name: 'Pentola del Murcia',
      shortLabel: 'Murcia MAX',
      description: 'Impatto devastante ×2.40 che frantuma la difesa (−35% DIF per 2 turni) e stordisce il bersaglio.',
      icon: '🍲',
      vfx: 'burst',
      accentColor: '#ef4444',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.4,
      armorBreak: { ratio: 0.35, turns: 2 },
      stun: true,
    },
    attack_a: {
      name: 'Schianto di Padella',
      shortLabel: 'Padella',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'fire',
      accentColor: '#f97316',
      ranks: {
        1: { damageMult: 1.1, postureBreak: 18, summary: 'Colpo rapido ×1.10 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.5, postureBreak: 28, dot: { kind: 'burn', pctMaxHp: 0.05, turns: 2 }, summary: 'Colpo ×1.50 · Ustione 5% (2t) · 28 Rottura.' },
        3: { damageMult: 2.05, postureBreak: 42, dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 }, summary: 'Colpo ×2.05 · Ustione 8% (2t) · 42 Rottura.' },
      },
    },
    attack_b: {
      name: 'Mestolata Bollente',
      shortLabel: 'Mestolata',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'fire',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 1.25, postureBreak: 20, dot: { kind: 'burn', pctMaxHp: 0.05, turns: 2 }, healPctMaxHp: 0.08, summary: 'Colpo ×1.25 · Ustione 5% · Cura 8% HP.' },
        2: { damageMult: 1.68, postureBreak: 30, dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 }, healPctMaxHp: 0.14, summary: 'Colpo ×1.68 · Ustione 7% · Cura 14% HP.' },
        3: { damageMult: 2.25, postureBreak: 44, dot: { kind: 'burn', pctMaxHp: 0.09, turns: 3 }, healPctMaxHp: 0.2, summary: 'Colpo ×2.25 · Ustione 9% (3t) · Cura 20% HP.' },
      },
    },
    tactical_a: {
      name: 'Guardia del Cuoco',
      shortLabel: 'Guardia',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#ea580c',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.18, defBuffPct: 0.2, defBuffTurns: 2, summary: 'Scudo 18% HP · +20% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.28, defBuffPct: 0.3, defBuffTurns: 2, tauntTurns: 1, summary: 'Scudo 28% HP · +30% DIF · Provocazione (1t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.38, defBuffPct: 0.4, defBuffTurns: 2, counterPct: 1.1, counterTurns: 2, summary: 'Scudo 38% HP · +40% DIF · Contrattacco ×1.10.' },
      },
    },
    tactical_b: {
      name: 'Soffritto Rigenerante',
      shortLabel: 'Soffritto',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'fire',
      accentColor: '#fb923c',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.18, cleanse: true, summary: 'Purifica debuff · Cura 18% HP.' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.28, cleanse: true, atkBuffPct: 0.22, atkBuffTurns: 2, summary: 'Purifica · Cura 28% HP · +22% ATT (2t).' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.38, cleanse: true, atkBuffPct: 0.35, atkBuffTurns: 3, ultOrbGain: 1, summary: 'Purifica · Cura 38% HP · +35% ATT · +1 Sfera.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.5, postureBreak: 52, armorBreak: { ratio: 0.35, turns: 2 }, stun: true, summary: 'Impatto ×2.50 · −35% DIF (2t) · Stordisce.' },
      2: { damageMult: 2.9, postureBreak: 60, armorBreak: { ratio: 0.42, turns: 2 }, stun: true, summary: 'Impatto ×2.90 · −42% DIF (2t) · Stordisce.' },
      3: { damageMult: 3.35, postureBreak: 68, armorBreak: { ratio: 0.5, turns: 3 }, stun: true, summary: 'Impatto ×3.35 · −50% DIF (3t) · Stordisce.' },
    },
  },

  'Antonio Marino': {
    signature: {
      id: 'antonio-sig',
      name: 'Morso di Casoria',
      shortLabel: 'Morso',
      description: 'Doppio colpo rapido ×1.35 che provoca Sanguinamento (7% HP max per 2 turni).',
      icon: '🩸',
      vfx: 'flurry',
      accentColor: '#dc2626',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.35,
      hits: 2,
      dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 },
    },
    ultimate: {
      id: 'antonio-ult',
      name: 'Assalto del Branco',
      shortLabel: 'Branco',
      description: 'Raffica feroce in 3 colpi (×2.25) con Sanguinamento potenziato (8% HP max per 3 turni) e 35% rubavita.',
      icon: '🐺',
      vfx: 'drain',
      accentColor: '#b91c1c',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.25,
      hits: 3,
      dot: { kind: 'bleed', pctMaxHp: 0.08, turns: 3 },
      lifestealPct: 0.35,
    },
    attack_a: {
      name: 'Artiglio Feroce',
      shortLabel: 'Artiglio',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 1.08, postureBreak: 16, hits: 2, summary: '2 tagli rapidi ×1.08 · 16 Rottura.' },
        2: { damageMult: 1.48, postureBreak: 26, hits: 2, lifestealPct: 0.2, summary: '2 tagli ×1.48 · 20% Rubavita · 26 Rottura.' },
        3: { damageMult: 2.05, postureBreak: 40, hits: 3, lifestealPct: 0.3, summary: '3 tagli ×2.05 · 30% Rubavita · 40 Rottura.' },
      },
    },
    attack_b: {
      name: 'Morso di Casoria',
      shortLabel: 'Morso',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'drain',
      accentColor: '#b91c1c',
      ranks: {
        1: { damageMult: 1.22, postureBreak: 18, hits: 2, dot: { kind: 'bleed', pctMaxHp: 0.06, turns: 2 }, summary: '2 colpi ×1.22 · Sanguinamento 6% (2t).' },
        2: { damageMult: 1.65, postureBreak: 28, hits: 2, dot: { kind: 'bleed', pctMaxHp: 0.08, turns: 2 }, summary: '2 colpi ×1.65 · Sanguinamento 8% (2t).' },
        3: { damageMult: 2.22, postureBreak: 42, hits: 3, dot: { kind: 'bleed', pctMaxHp: 0.1, turns: 3 }, summary: '3 colpi ×2.22 · Sanguinamento 10% (3t).' },
      },
    },
    tactical_a: {
      name: 'Istinto da Predatore',
      shortLabel: 'Istinto',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'slash',
      accentColor: '#ef4444',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.8, counterTurns: 1, shieldPctMaxHp: 0.12, summary: 'Contrattacco ×0.80 (1t) · Scudo 12% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.1, counterTurns: 2, shieldPctMaxHp: 0.2, summary: 'Contrattacco ×1.10 (2t) · Scudo 20% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.45, counterTurns: 2, shieldPctMaxHp: 0.28, atkBuffPct: 0.25, atkBuffTurns: 2, summary: 'Contrattacco ×1.45 · Scudo 28% · +25% ATT.' },
      },
    },
    tactical_b: {
      name: 'Ululato del Branco',
      shortLabel: 'Ululato',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#f87171',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, ultOrbGain: 1, summary: '+22% ATT (2t) · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, ultOrbGain: 1, healPctMaxHp: 0.15, summary: '+32% ATT (2t) · Cura 15% HP · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.45, atkBuffTurns: 3, ultOrbGain: 2, healPctMaxHp: 0.22, summary: '+45% ATT (3t) · Cura 22% HP · +2 Sfere.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.38, postureBreak: 48, hits: 3, dot: { kind: 'bleed', pctMaxHp: 0.08, turns: 3 }, lifestealPct: 0.35, summary: '3 colpi ×2.38 · Sanguinamento 8% · 35% Rubavita.' },
      2: { damageMult: 2.78, postureBreak: 56, hits: 3, dot: { kind: 'bleed', pctMaxHp: 0.1, turns: 3 }, lifestealPct: 0.42, summary: '3 colpi ×2.78 · Sanguinamento 10% · 42% Rubavita.' },
      3: { damageMult: 3.25, postureBreak: 66, hits: 4, dot: { kind: 'bleed', pctMaxHp: 0.12, turns: 3 }, lifestealPct: 0.5, summary: '4 colpi ×3.25 · Sanguinamento 12% · 50% Rubavita.' },
    },
  },

  'Ugo e Cesarini': {
    signature: {
      id: 'ugo-cesarini-sig',
      name: 'Rullata Jackpot',
      shortLabel: 'Rullata',
      description: 'Colpo ×1.50 con critico garantito e scudo tattico pari al 18% degli HP massimi.',
      icon: '🎰',
      vfx: 'lightning',
      accentColor: '#22c55e',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.5,
      guaranteedCrit: true,
      shieldPctMaxHp: 0.18,
    },
    ultimate: {
      id: 'ugo-cesarini-ult',
      name: 'All-In Febbre Pura',
      shortLabel: 'FEVER MAX',
      description: 'Scarica da 3 colpi (×2.55) con critico garantito, cura 22% HP e +20% ATT per 2 turni.',
      icon: '🃏',
      vfx: 'burst',
      accentColor: '#10b981',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.55,
      hits: 3,
      guaranteedCrit: true,
      healPctMaxHp: 0.22,
      atkBuff: { ratio: 0.2, turns: 2 },
    },
    attack_a: {
      name: 'Doppia Puntata',
      shortLabel: 'Puntata',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'lightning',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 1.08, postureBreak: 16, hits: 2, summary: '2 colpi ×1.08 · 16 Rottura Equilibrio.' },
        2: { damageMult: 1.5, postureBreak: 26, hits: 2, guaranteedCrit: true, summary: '2 colpi ×1.50 Crit garantito · 26 Rottura.' },
        3: { damageMult: 2.1, postureBreak: 40, hits: 3, guaranteedCrit: true, summary: '3 colpi ×2.10 Crit garantito · 40 Rottura.' },
      },
    },
    attack_b: {
      name: 'Rullata Jackpot',
      shortLabel: 'Rullata',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'lightning',
      accentColor: '#22c55e',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 20, guaranteedCrit: true, shieldPctMaxHp: 0.12, summary: 'Crit ×1.28 · Scudo 12% HP.' },
        2: { damageMult: 1.72, postureBreak: 30, guaranteedCrit: true, shieldPctMaxHp: 0.2, summary: 'Crit ×1.72 · Scudo 20% HP.' },
        3: { damageMult: 2.3, postureBreak: 44, guaranteedCrit: true, shieldPctMaxHp: 0.28, summary: 'Crit ×2.30 · Scudo 28% HP.' },
      },
    },
    tactical_a: {
      name: 'Barriera del Casinò',
      shortLabel: 'Casinò',
      category: 'stance',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.18, counterPct: 0.75, counterTurns: 1, summary: 'Scudo 18% HP · Contrattacco ×0.75 (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.28, counterPct: 1.05, counterTurns: 2, summary: 'Scudo 28% HP · Contrattacco ×1.05 (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.38, counterPct: 1.4, counterTurns: 2, healPctMaxHp: 0.15, summary: 'Scudo 38% · Contrattacco ×1.40 · Cura 15%.' },
      },
    },
    tactical_b: {
      name: 'Rilancio Febbre',
      shortLabel: 'Rilancio',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#a855f7',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, cardRankUp: 1, ultOrbGain: 1, summary: 'Rango+1 a 1 carta in mano · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, cardRankUp: 1, ultOrbGain: 1, atkBuffPct: 0.25, atkBuffTurns: 2, summary: 'Rango+1 · +1 Sfera · +25% ATT (2t).' },
        3: { damageMult: 0, postureBreak: 0, cardRankUp: 2, ultOrbGain: 2, atkBuffPct: 0.35, atkBuffTurns: 3, summary: 'Rango+1 a 2 carte · +2 Sfere · +35% ATT.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.6, postureBreak: 52, hits: 3, guaranteedCrit: true, healPctMaxHp: 0.22, atkBuffPct: 0.22, atkBuffTurns: 2, summary: '3 colpi ×2.60 Crit · Cura 22% · +22% ATT.' },
      2: { damageMult: 3.0, postureBreak: 60, hits: 3, guaranteedCrit: true, healPctMaxHp: 0.28, atkBuffPct: 0.3, atkBuffTurns: 2, summary: '3 colpi ×3.00 Crit · Cura 28% · +30% ATT.' },
      3: { damageMult: 3.45, postureBreak: 70, hits: 3, guaranteedCrit: true, healPctMaxHp: 0.35, atkBuffPct: 0.38, atkBuffTurns: 3, summary: '3 colpi ×3.45 Crit · Cura 35% · +38% ATT.' },
    },
  },

  'Michele e Bruno': {
    signature: {
      id: 'michele-bruno-sig',
      name: 'Brezza Protettiva',
      shortLabel: 'Brezza',
      description: 'Attacco ×1.20 che crea uno scudo del 24% HP max e cura del 14% HP.',
      icon: '🛡️',
      vfx: 'shield',
      accentColor: '#38bdf8',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.2,
      shieldPctMaxHp: 0.24,
      healPctMaxHp: 0.14,
    },
    ultimate: {
      id: 'michele-bruno-ult',
      name: 'Compiti Consegnati',
      shortLabel: '10 e Lode',
      description: 'Impatto ×2.15 con scudo del 30% HP max, cura del 20% HP e stordimento del nemico.',
      icon: '❄️',
      vfx: 'shield',
      accentColor: '#0ea5e9',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.15,
      shieldPctMaxHp: 0.3,
      healPctMaxHp: 0.2,
      stun: true,
    },
    attack_a: {
      name: 'Folata di Classe',
      shortLabel: 'Folata',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'slash',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 1.05, postureBreak: 16, summary: 'Colpo agile ×1.05 · 16 Rottura Equilibrio.' },
        2: { damageMult: 1.45, postureBreak: 26, shieldPctMaxHp: 0.1, summary: 'Colpo ×1.45 · Scudo 10% HP · 26 Rottura.' },
        3: { damageMult: 1.98, postureBreak: 38, shieldPctMaxHp: 0.18, summary: 'Colpo ×1.98 · Scudo 18% HP · 38 Rottura.' },
      },
    },
    attack_b: {
      name: 'Brezza Protettiva',
      shortLabel: 'Brezza',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'shield',
      accentColor: '#38bdf8',
      ranks: {
        1: { damageMult: 1.15, postureBreak: 18, shieldPctMaxHp: 0.18, healPctMaxHp: 0.1, summary: 'Onda ×1.15 · Scudo 18% HP · Cura 10%.' },
        2: { damageMult: 1.55, postureBreak: 28, shieldPctMaxHp: 0.26, healPctMaxHp: 0.16, summary: 'Onda ×1.55 · Scudo 26% HP · Cura 16%.' },
        3: { damageMult: 2.08, postureBreak: 40, shieldPctMaxHp: 0.35, healPctMaxHp: 0.24, summary: 'Onda ×2.08 · Scudo 35% HP · Cura 24%.' },
      },
    },
    tactical_a: {
      name: 'Banco Fortificato',
      shortLabel: 'Banco',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#0ea5e9',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.22, defBuffPct: 0.22, defBuffTurns: 2, summary: 'Scudo 22% HP · +22% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.32, defBuffPct: 0.32, defBuffTurns: 2, tauntTurns: 2, summary: 'Scudo 32% HP · +32% DIF · Provocazione (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.44, defBuffPct: 0.45, defBuffTurns: 3, tauntTurns: 2, summary: 'Scudo 44% HP · +45% DIF (3t) · Provocazione.' },
      },
    },
    tactical_b: {
      name: 'Ripasso Curativo',
      shortLabel: 'Ripasso',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'shield',
      accentColor: '#34d399',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.2, cleanse: true, summary: 'Purifica debuff · Cura 20% HP.' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.3, cleanse: true, ultOrbGain: 1, summary: 'Purifica · Cura 30% HP · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.42, cleanse: true, ultOrbGain: 1, defBuffPct: 0.3, defBuffTurns: 2, summary: 'Purifica · Cura 42% · +1 Sfera · +30% DIF.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.25, postureBreak: 48, shieldPctMaxHp: 0.3, healPctMaxHp: 0.2, stun: true, summary: 'Impatto ×2.25 · Scudo 30% · Cura 20% · Stordisce.' },
      2: { damageMult: 2.65, postureBreak: 56, shieldPctMaxHp: 0.38, healPctMaxHp: 0.26, stun: true, summary: 'Impatto ×2.65 · Scudo 38% · Cura 26% · Stordisce.' },
      3: { damageMult: 3.1, postureBreak: 66, shieldPctMaxHp: 0.45, healPctMaxHp: 0.34, stun: true, summary: 'Impatto ×3.10 · Scudo 45% · Cura 34% · Stordisce.' },
    },
  },

  'Stepan e Cesarini': {
    signature: {
      id: 'stepan-cesarini-sig',
      name: 'Fendente Confuso',
      shortLabel: 'Fendente',
      description: 'Doppio taglio ×1.55 che spacca l’armatura (−35% DIF per 2 turni).',
      icon: '⚔️',
      vfx: 'slash',
      accentColor: '#a855f7',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.55,
      hits: 2,
      armorBreak: { ratio: 0.35, turns: 2 },
    },
    ultimate: {
      id: 'stepan-cesarini-ult',
      name: 'Rimpatriata Caotica',
      shortLabel: 'Caos MAX',
      description: 'Attacco ×2.45 con 40% rubavita e Sanguinamento (7% HP max per 2 turni).',
      icon: '🌀',
      vfx: 'drain',
      accentColor: '#9333ea',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.45,
      lifestealPct: 0.4,
      dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 },
    },
    attack_a: {
      name: 'Finta Improvvisa',
      shortLabel: 'Finta',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'slash',
      accentColor: '#a855f7',
      ranks: {
        1: { damageMult: 1.08, postureBreak: 17, hits: 2, summary: '2 fendenti ×1.08 · 17 Rottura Equilibrio.' },
        2: { damageMult: 1.5, postureBreak: 27, hits: 2, lifestealPct: 0.2, summary: '2 fendenti ×1.50 · 20% Rubavita · 27 Rottura.' },
        3: { damageMult: 2.08, postureBreak: 42, hits: 3, lifestealPct: 0.3, summary: '3 fendenti ×2.08 · 30% Rubavita · 42 Rottura.' },
      },
    },
    attack_b: {
      name: 'Fendente Confuso',
      shortLabel: 'Fendente',
      category: 'attack',
      animationArchetype: 'debuff_hex',
      vfx: 'shatter',
      accentColor: '#9333ea',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 20, hits: 2, armorBreak: { ratio: 0.25, turns: 2 }, summary: '2 colpi ×1.28 · −25% DIF nemica (2t).' },
        2: { damageMult: 1.72, postureBreak: 32, hits: 2, armorBreak: { ratio: 0.35, turns: 2 }, summary: '2 colpi ×1.72 · −35% DIF nemica (2t).' },
        3: { damageMult: 2.3, postureBreak: 46, hits: 2, armorBreak: { ratio: 0.45, turns: 3 }, summary: '2 colpi ×2.30 · −45% DIF nemica (3t).' },
      },
    },
    tactical_a: {
      name: 'Parata Inaspettata',
      shortLabel: 'Parata',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'slash',
      accentColor: '#c084fc',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.75, counterTurns: 1, shieldPctMaxHp: 0.14, summary: 'Contrattacco ×0.75 (1t) · Scudo 14% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.05, counterTurns: 2, shieldPctMaxHp: 0.22, summary: 'Contrattacco ×1.05 (2t) · Scudo 22% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.4, counterTurns: 2, shieldPctMaxHp: 0.3, summary: 'Contrattacco ×1.40 (2t) · Scudo 30% HP.' },
      },
    },
    tactical_b: {
      name: 'Intesa Assurda',
      shortLabel: 'Intesa',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'drain',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.2, atkBuffTurns: 2, cardRankUp: 1, summary: '+20% ATT (2t) · Rango+1 a 1 carta.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.3, atkBuffTurns: 2, cardRankUp: 1, ultOrbGain: 1, summary: '+30% ATT · Rango+1 · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.42, atkBuffTurns: 3, cardRankUp: 2, ultOrbGain: 1, summary: '+42% ATT · Rango+1 a 2 carte · +1 Sfera.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.5, postureBreak: 50, lifestealPct: 0.4, dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 }, summary: 'Colpo ×2.50 · 40% Rubavita · Sanguinamento 7%.' },
      2: { damageMult: 2.92, postureBreak: 58, lifestealPct: 0.48, dot: { kind: 'bleed', pctMaxHp: 0.09, turns: 2 }, summary: 'Colpo ×2.92 · 48% Rubavita · Sanguinamento 9%.' },
      3: { damageMult: 3.38, postureBreak: 68, lifestealPct: 0.55, dot: { kind: 'bleed', pctMaxHp: 0.11, turns: 3 }, summary: 'Colpo ×3.38 · 55% Rubavita · Sanguinamento 11%.' },
    },
  },

  'Bruno Silvati': {
    signature: {
      id: 'bruno-sig',
      name: 'Muro Polare',
      shortLabel: 'Muro',
      description: 'Colpo glaciale ×1.15 che alza uno scudo del 32% HP max e stordisce il nemico.',
      icon: '🧊',
      vfx: 'shield',
      accentColor: '#60a5fa',
      cooldown: 4,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.15,
      shieldPctMaxHp: 0.32,
      stun: true,
    },
    ultimate: {
      id: 'bruno-ult',
      name: 'Calma Eterna del Pinguino',
      shortLabel: 'Calma MAX',
      description: 'Onda gelida ×2.20 con scudo del 40% HP max, cura 25% HP e rottura difesa (−30% DIF per 2 turni).',
      icon: '🐧',
      vfx: 'shield',
      accentColor: '#3b82f6',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.2,
      shieldPctMaxHp: 0.4,
      healPctMaxHp: 0.25,
      armorBreak: { ratio: 0.3, turns: 2 },
    },
    attack_a: {
      name: 'Spinta Glaciale',
      shortLabel: 'Ghiaccio',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'shield',
      accentColor: '#60a5fa',
      ranks: {
        1: { damageMult: 1.0, postureBreak: 18, shieldPctMaxHp: 0.1, summary: 'Colpo ×1.00 · Scudo 10% HP · 18 Rottura.' },
        2: { damageMult: 1.38, postureBreak: 28, shieldPctMaxHp: 0.16, summary: 'Colpo ×1.38 · Scudo 16% HP · 28 Rottura.' },
        3: { damageMult: 1.88, postureBreak: 42, shieldPctMaxHp: 0.24, summary: 'Colpo ×1.88 · Scudo 24% HP · 42 Rottura.' },
      },
    },
    attack_b: {
      name: 'Muro Polare',
      shortLabel: 'Muro',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'shatter',
      accentColor: '#3b82f6',
      ranks: {
        1: { damageMult: 1.15, postureBreak: 22, shieldPctMaxHp: 0.22, summary: 'Impatto ×1.15 · Scudo 22% HP · 22 Rottura.' },
        2: { damageMult: 1.55, postureBreak: 34, shieldPctMaxHp: 0.3, stun: true, summary: 'Impatto ×1.55 · Scudo 30% · Stordisce.' },
        3: { damageMult: 2.1, postureBreak: 48, shieldPctMaxHp: 0.4, stun: true, summary: 'Impatto ×2.10 · Scudo 40% · Stordisce.' },
      },
    },
    tactical_a: {
      name: 'Immobilità del Custode',
      shortLabel: 'Custode',
      category: 'stance',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.24, tauntTurns: 1, counterPct: 0.75, counterTurns: 1, summary: 'Scudo 24% · Provoca · Contrattacco ×0.75.' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.36, tauntTurns: 2, counterPct: 1.1, counterTurns: 2, defBuffPct: 0.25, defBuffTurns: 2, summary: 'Scudo 36% · Provoca · Contrattacco ×1.10 · +25% DIF.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.48, tauntTurns: 2, counterPct: 1.45, counterTurns: 2, defBuffPct: 0.4, defBuffTurns: 3, summary: 'Scudo 48% · Contrattacco ×1.45 · +40% DIF.' },
      },
    },
    tactical_b: {
      name: 'Indifferenza Suprema',
      shortLabel: 'Calma',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'shield',
      accentColor: '#38bdf8',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, cleanse: true, healPctMaxHp: 0.18, defBuffPct: 0.2, defBuffTurns: 2, summary: 'Purifica · Cura 18% HP · +20% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, cleanse: true, healPctMaxHp: 0.28, defBuffPct: 0.3, defBuffTurns: 2, ultOrbGain: 1, summary: 'Purifica · Cura 28% HP · +30% DIF · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, cleanse: true, healPctMaxHp: 0.4, defBuffPct: 0.42, defBuffTurns: 3, ultOrbGain: 2, summary: 'Purifica · Cura 40% HP · +42% DIF · +2 Sfere.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.3, postureBreak: 52, shieldPctMaxHp: 0.4, healPctMaxHp: 0.25, armorBreak: { ratio: 0.3, turns: 2 }, summary: 'Onda ×2.30 · Scudo 40% · Cura 25% · −30% DIF.' },
      2: { damageMult: 2.7, postureBreak: 60, shieldPctMaxHp: 0.48, healPctMaxHp: 0.32, armorBreak: { ratio: 0.38, turns: 2 }, summary: 'Onda ×2.70 · Scudo 48% · Cura 32% · −38% DIF.' },
      3: { damageMult: 3.15, postureBreak: 70, shieldPctMaxHp: 0.55, healPctMaxHp: 0.4, armorBreak: { ratio: 0.45, turns: 3 }, summary: 'Onda ×3.15 · Scudo 55% · Cura 40% · −45% DIF.' },
    },
  },

  'Umberto Cesarini': {
    signature: {
      id: 'umberto-sig',
      name: 'Electric Wind God Fist',
      shortLabel: 'EWGF',
      description: 'Montante fulmineo ×1.55 che stordisce il bersaglio e garantisce un critico.',
      icon: '⚡',
      vfx: 'lightning',
      accentColor: '#fbbf24',
      cooldown: 4,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.55,
      guaranteedCrit: true,
      stun: true,
    },
    ultimate: {
      id: 'umberto-ult',
      name: 'Giudizio del Tekken God',
      shortLabel: 'Tekken God',
      description: 'Combo divina in 3 colpi (×2.60) con critico garantito e rottura difesa (−40% DIF per 2 turni).',
      icon: '👑',
      vfx: 'lightning',
      accentColor: '#f59e0b',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.6,
      hits: 3,
      guaranteedCrit: true,
      armorBreak: { ratio: 0.4, turns: 2 },
    },
    attack_a: {
      name: 'Jab Frame-Perfect',
      shortLabel: 'Frame Jab',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'lightning',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 1.12, postureBreak: 20, hits: 2, summary: '2 colpi ×1.12 · 20 Rottura Equilibrio.' },
        2: { damageMult: 1.55, postureBreak: 32, hits: 3, summary: '3 colpi ×1.55 · 32 Rottura Equilibrio.' },
        3: { damageMult: 2.15, postureBreak: 48, hits: 3, guaranteedCrit: true, summary: '3 colpi ×2.15 Crit · 48 Rottura.' },
      },
    },
    attack_b: {
      name: 'Electric Wind God Fist',
      shortLabel: 'EWGF',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'lightning',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 1.32, postureBreak: 24, guaranteedCrit: true, summary: 'Montante Crit ×1.32 · 24 Rottura.' },
        2: { damageMult: 1.78, postureBreak: 36, guaranteedCrit: true, stun: true, summary: 'Montante Crit ×1.78 · Stordisce · 36 Rottura.' },
        3: { damageMult: 2.38, postureBreak: 52, guaranteedCrit: true, stun: true, armorBreak: { ratio: 0.35, turns: 2 }, summary: 'Montante Crit ×2.38 · Stordisce · −35% DIF.' },
      },
    },
    tactical_a: {
      name: 'Low Parry Divino',
      shortLabel: 'Low Parry',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'lightning',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.85, counterTurns: 1, shieldPctMaxHp: 0.14, summary: 'Contrattacco ×0.85 (1t) · Scudo 14% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.2, counterTurns: 2, shieldPctMaxHp: 0.22, summary: 'Contrattacco ×1.20 (2t) · Scudo 22% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.6, counterTurns: 2, shieldPctMaxHp: 0.3, atkBuffPct: 0.25, atkBuffTurns: 2, summary: 'Contrattacco ×1.60 · Scudo 30% · +25% ATT.' },
      },
    },
    tactical_b: {
      name: 'Soffio del Conflitto',
      shortLabel: 'Conflitto',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.24, atkBuffTurns: 2, ultOrbGain: 1, summary: '+24% ATT (2t) · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.34, atkBuffTurns: 2, ultOrbGain: 1, cardRankUp: 1, summary: '+34% ATT · +1 Sfera · Rango+1 a 1 carta.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.46, atkBuffTurns: 3, ultOrbGain: 2, cardRankUp: 1, summary: '+46% ATT (3t) · +2 Sfere · Rango+1.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.65, postureBreak: 56, hits: 3, guaranteedCrit: true, armorBreak: { ratio: 0.4, turns: 2 }, summary: '3 colpi ×2.65 Crit · −40% DIF (2t).' },
      2: { damageMult: 3.08, postureBreak: 64, hits: 3, guaranteedCrit: true, armorBreak: { ratio: 0.48, turns: 2 }, summary: '3 colpi ×3.08 Crit · −48% DIF (2t).' },
      3: { damageMult: 3.55, postureBreak: 74, hits: 3, guaranteedCrit: true, armorBreak: { ratio: 0.55, turns: 3 }, summary: '3 colpi ×3.55 Crit · −55% DIF (3t).' },
    },
  },

  'Stepan Maksyimiv': {
    signature: {
      id: 'stepan-sig',
      name: 'Carica di Kiev',
      shortLabel: 'Carica',
      description: 'Colpo ×1.45 che potenzia +25% ATT per 2 turni e applica Sanguinamento (6% HP max).',
      icon: '🗡️',
      vfx: 'slash',
      accentColor: '#38bdf8',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      atkBuff: { ratio: 0.25, turns: 2 },
      dot: { kind: 'bleed', pctMaxHp: 0.06, turns: 2 },
    },
    ultimate: {
      id: 'stepan-ult',
      name: 'Tempesta Partenopea',
      shortLabel: 'Tempesta',
      description: 'Raffica in 3 colpi (×2.50) che frantuma la difesa (−35% DIF per 2 turni) e stordisce.',
      icon: '🌩️',
      vfx: 'flurry',
      accentColor: '#0284c7',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.5,
      hits: 3,
      armorBreak: { ratio: 0.35, turns: 2 },
      stun: true,
    },
    attack_a: {
      name: 'Slancio del Guerriero',
      shortLabel: 'Slancio',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'slash',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 1.1, postureBreak: 18, summary: 'Colpo ×1.10 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.52, postureBreak: 28, hits: 2, summary: '2 colpi ×1.52 · 28 Rottura Equilibrio.' },
        3: { damageMult: 2.1, postureBreak: 44, hits: 3, summary: '3 colpi ×2.10 · 44 Rottura Equilibrio.' },
      },
    },
    attack_b: {
      name: 'Carica di Kiev',
      shortLabel: 'Carica',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'slash',
      accentColor: '#38bdf8',
      ranks: {
        1: { damageMult: 1.26, postureBreak: 20, dot: { kind: 'bleed', pctMaxHp: 0.05, turns: 2 }, atkBuffPct: 0.16, atkBuffTurns: 2, summary: 'Carica ×1.26 · Sanguin. 5% · +16% ATT.' },
        2: { damageMult: 1.7, postureBreak: 32, dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 }, atkBuffPct: 0.25, atkBuffTurns: 2, summary: 'Carica ×1.70 · Sanguin. 7% · +25% ATT.' },
        3: { damageMult: 2.28, postureBreak: 46, dot: { kind: 'bleed', pctMaxHp: 0.1, turns: 3 }, atkBuffPct: 0.35, atkBuffTurns: 3, summary: 'Carica ×2.28 · Sanguin. 10% · +35% ATT.' },
      },
    },
    tactical_a: {
      name: 'Guardia d’Acciaio',
      shortLabel: 'Acciaio',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#0284c7',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.18, defBuffPct: 0.2, defBuffTurns: 2, summary: 'Scudo 18% HP · +20% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.28, defBuffPct: 0.3, defBuffTurns: 2, counterPct: 0.95, counterTurns: 2, summary: 'Scudo 28% · +30% DIF · Contrattacco ×0.95.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.38, defBuffPct: 0.4, defBuffTurns: 3, counterPct: 1.35, counterTurns: 2, summary: 'Scudo 38% · +40% DIF · Contrattacco ×1.35.' },
      },
    },
    tactical_b: {
      name: 'Grido di Guerra',
      shortLabel: 'Grido',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#f97316',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, cleanse: true, summary: 'Purifica debuff · +22% ATT (2t).' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, cleanse: true, ultOrbGain: 1, summary: 'Purifica · +32% ATT (2t) · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.44, atkBuffTurns: 3, cleanse: true, ultOrbGain: 2, summary: 'Purifica · +44% ATT (3t) · +2 Sfere.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.55, postureBreak: 54, hits: 3, armorBreak: { ratio: 0.35, turns: 2 }, stun: true, summary: '3 colpi ×2.55 · −35% DIF (2t) · Stordisce.' },
      2: { damageMult: 2.98, postureBreak: 62, hits: 3, armorBreak: { ratio: 0.42, turns: 2 }, stun: true, summary: '3 colpi ×2.98 · −42% DIF (2t) · Stordisce.' },
      3: { damageMult: 3.45, postureBreak: 72, hits: 3, armorBreak: { ratio: 0.5, turns: 3 }, stun: true, summary: '3 colpi ×3.45 · −50% DIF (3t) · Stordisce.' },
    },
  },

  'Ugo Verola': {
    signature: {
      id: 'ugo-verola-sig',
      name: 'Sessione di Farm',
      shortLabel: 'Farm',
      description: 'Colpo rapido ×1.35 con 35% rubavita e +20% ATT per 2 turni.',
      icon: '💎',
      vfx: 'drain',
      accentColor: '#14b8a6',
      cooldown: 3,
      energyCost: 0,
      energyGain: 20,
      damageMultiplier: 1.35,
      lifestealPct: 0.35,
      atkBuff: { ratio: 0.2, turns: 2 },
    },
    ultimate: {
      id: 'ugo-verola-ult',
      name: 'Rank 1 Anime Eternal',
      shortLabel: 'Rank #1',
      description: 'Raffica in 3 colpi (×2.45) con 35% rubavita e scudo del 22% HP max.',
      icon: '🏆',
      vfx: 'burst',
      accentColor: '#0d9488',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.45,
      hits: 3,
      lifestealPct: 0.35,
      shieldPctMaxHp: 0.22,
    },
    attack_a: {
      name: 'Click Autofarm',
      shortLabel: 'Autofarm',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#14b8a6',
      ranks: {
        1: { damageMult: 1.05, postureBreak: 16, hits: 2, lifestealPct: 0.18, summary: '2 colpi ×1.05 · 18% Rubavita · 16 Rottura.' },
        2: { damageMult: 1.46, postureBreak: 26, hits: 3, lifestealPct: 0.26, summary: '3 colpi ×1.46 · 26% Rubavita · 26 Rottura.' },
        3: { damageMult: 2.02, postureBreak: 40, hits: 3, lifestealPct: 0.35, summary: '3 colpi ×2.02 · 35% Rubavita · 40 Rottura.' },
      },
    },
    attack_b: {
      name: 'Sessione di Farm',
      shortLabel: 'Farm',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'drain',
      accentColor: '#0d9488',
      ranks: {
        1: { damageMult: 1.24, postureBreak: 18, lifestealPct: 0.28, atkBuffPct: 0.15, atkBuffTurns: 2, summary: 'Colpo ×1.24 · 28% Rubavita · +15% ATT.' },
        2: { damageMult: 1.66, postureBreak: 30, lifestealPct: 0.36, atkBuffPct: 0.24, atkBuffTurns: 2, summary: 'Colpo ×1.66 · 36% Rubavita · +24% ATT.' },
        3: { damageMult: 2.22, postureBreak: 44, lifestealPct: 0.45, atkBuffPct: 0.34, atkBuffTurns: 3, summary: 'Colpo ×2.22 · 45% Rubavita · +34% ATT.' },
      },
    },
    tactical_a: {
      name: 'Scudo AFK Notturno',
      shortLabel: 'AFK',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.2, defBuffPct: 0.2, defBuffTurns: 2, summary: 'Scudo 20% HP · +20% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.3, defBuffPct: 0.3, defBuffTurns: 2, healPctMaxHp: 0.12, summary: 'Scudo 30% HP · +30% DIF · Cura 12%.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.42, defBuffPct: 0.42, defBuffTurns: 3, healPctMaxHp: 0.2, summary: 'Scudo 42% HP · +42% DIF · Cura 20%.' },
      },
    },
    tactical_b: {
      name: 'Scala Classifica',
      shortLabel: 'Grind+',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'drain',
      accentColor: '#2dd4bf',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, ultOrbGain: 1, cardRankUp: 1, summary: '+1 Sfera Ultima · Rango+1 a 1 carta.' },
        2: { damageMult: 0, postureBreak: 0, ultOrbGain: 2, cardRankUp: 1, summary: '+2 Sfere Ultima · Rango+1 a 1 carta.' },
        3: { damageMult: 0, postureBreak: 0, ultOrbGain: 2, cardRankUp: 2, cleanse: true, summary: 'Purifica · +2 Sfere · Rango+1 a 2 carte.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.5, postureBreak: 50, hits: 3, lifestealPct: 0.35, shieldPctMaxHp: 0.22, summary: '3 colpi ×2.50 · 35% Rubavita · Scudo 22%.' },
      2: { damageMult: 2.92, postureBreak: 58, hits: 3, lifestealPct: 0.42, shieldPctMaxHp: 0.3, summary: '3 colpi ×2.92 · 42% Rubavita · Scudo 30%.' },
      3: { damageMult: 3.38, postureBreak: 68, hits: 4, lifestealPct: 0.5, shieldPctMaxHp: 0.38, summary: '4 colpi ×3.38 · 50% Rubavita · Scudo 38%.' },
    },
  },

  'Il Trio Tarallo': {
    signature: {
      id: 'trio-tarallo-sig',
      name: 'Triplo Assalto',
      shortLabel: 'Triplo',
      description: '3 colpi sincronizzati (×1.60) che spezzano la difesa (−30% DIF per 2 turni).',
      icon: '✨',
      vfx: 'flurry',
      accentColor: '#f43f5e',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.6,
      hits: 3,
      armorBreak: { ratio: 0.3, turns: 2 },
    },
    ultimate: {
      id: 'trio-tarallo-ult',
      name: 'Allineamento Astrale',
      shortLabel: 'Astrale',
      description: 'Scarica cosmica in 3 colpi (×2.70) con critico garantito, cura 20% HP e stordimento.',
      icon: '🌌',
      vfx: 'burst',
      accentColor: '#e11d48',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.7,
      hits: 3,
      guaranteedCrit: true,
      healPctMaxHp: 0.2,
      stun: true,
    },
    attack_a: {
      name: 'Raffica del Tarallo',
      shortLabel: 'Tarallo',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 1.15, postureBreak: 20, hits: 3, summary: '3 colpi astrali ×1.15 · 20 Rottura.' },
        2: { damageMult: 1.6, postureBreak: 32, hits: 3, summary: '3 colpi astrali ×1.60 · 32 Rottura.' },
        3: { damageMult: 2.22, postureBreak: 48, hits: 3, guaranteedCrit: true, summary: '3 colpi ×2.22 Crit · 48 Rottura.' },
      },
    },
    attack_b: {
      name: 'Triplo Assalto',
      shortLabel: 'Triplo',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'shatter',
      accentColor: '#f43f5e',
      ranks: {
        1: { damageMult: 1.32, postureBreak: 22, hits: 3, armorBreak: { ratio: 0.26, turns: 2 }, summary: '3 colpi ×1.32 · −26% DIF (2t).' },
        2: { damageMult: 1.8, postureBreak: 34, hits: 3, armorBreak: { ratio: 0.35, turns: 2 }, summary: '3 colpi ×1.80 · −35% DIF (2t).' },
        3: { damageMult: 2.42, postureBreak: 50, hits: 3, armorBreak: { ratio: 0.45, turns: 3 }, summary: '3 colpi ×2.42 · −45% DIF (3t).' },
      },
    },
    tactical_a: {
      name: 'Triade d’Ossidiana',
      shortLabel: 'Triade',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'shield',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.2, counterPct: 0.85, counterTurns: 1, summary: 'Scudo 20% HP · Contrattacco ×0.85 (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.3, counterPct: 1.15, counterTurns: 2, summary: 'Scudo 30% HP · Contrattacco ×1.15 (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.42, counterPct: 1.5, counterTurns: 2, defBuffPct: 0.3, defBuffTurns: 2, summary: 'Scudo 42% · Contrattacco ×1.50 · +30% DIF.' },
      },
    },
    tactical_b: {
      name: 'Cazzeggio Supremo',
      shortLabel: 'Supremo',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#e11d48',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, ultOrbGain: 1, summary: '+22% ATT (2t) · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, ultOrbGain: 1, cardRankUp: 1, healPctMaxHp: 0.14, summary: '+32% ATT · Cura 14% · Rango+1 · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.45, atkBuffTurns: 3, ultOrbGain: 2, cardRankUp: 2, cleanse: true, summary: 'Purifica · +45% ATT · +2 Sfere · Rango+1 ×2.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.75, postureBreak: 58, hits: 3, guaranteedCrit: true, healPctMaxHp: 0.22, stun: true, summary: '3 colpi ×2.75 Crit · Cura 22% · Stordisce.' },
      2: { damageMult: 3.18, postureBreak: 66, hits: 3, guaranteedCrit: true, healPctMaxHp: 0.28, stun: true, summary: '3 colpi ×3.18 Crit · Cura 28% · Stordisce.' },
      3: { damageMult: 3.65, postureBreak: 76, hits: 3, guaranteedCrit: true, healPctMaxHp: 0.35, stun: true, summary: '3 colpi ×3.65 Crit · Cura 35% · Stordisce.' },
    },
  },

  'Michele e Cesarini': {
    signature: {
      id: 'michele-cesarini-sig',
      name: 'Kernel Breach',
      shortLabel: 'Breach',
      description: 'Attacco cyber ×1.45 che stordisce il bersaglio e abbatte la difesa (−35% DIF per 2 turni).',
      icon: '💾',
      vfx: 'lightning',
      accentColor: '#06b6d4',
      cooldown: 4,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      stun: true,
      armorBreak: { ratio: 0.35, turns: 2 },
    },
    ultimate: {
      id: 'michele-cesarini-ult',
      name: 'SYSTEM OVERRIDE',
      shortLabel: 'OVERRIDE',
      description: 'Glitch letale in 3 colpi (×2.65) con critico garantito, Ustione di rete (8% HP max per 2 turni) e scudo 20% HP.',
      icon: '⚡',
      vfx: 'lightning',
      accentColor: '#22d3ee',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.65,
      hits: 3,
      guaranteedCrit: true,
      dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 },
      shieldPctMaxHp: 0.2,
    },
    attack_a: {
      name: 'Packet Slice',
      shortLabel: 'Packet',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'lightning',
      accentColor: '#22d3ee',
      ranks: {
        1: { damageMult: 1.12, postureBreak: 18, hits: 2, summary: '2 impulsi ×1.12 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.56, postureBreak: 30, hits: 3, dot: { kind: 'burn', pctMaxHp: 0.05, turns: 2 }, summary: '3 impulsi ×1.56 · Ustione 5% · 30 Rottura.' },
        3: { damageMult: 2.18, postureBreak: 46, hits: 3, dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 }, summary: '3 impulsi ×2.18 · Ustione 8% · 46 Rottura.' },
      },
    },
    attack_b: {
      name: 'Kernel Breach',
      shortLabel: 'Breach',
      category: 'attack',
      animationArchetype: 'debuff_hex',
      vfx: 'lightning',
      accentColor: '#06b6d4',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 22, armorBreak: { ratio: 0.28, turns: 2 }, summary: 'Glitch ×1.28 · −28% DIF (2t) · 22 Rottura.' },
        2: { damageMult: 1.74, postureBreak: 34, armorBreak: { ratio: 0.36, turns: 2 }, stun: true, summary: 'Glitch ×1.74 · −36% DIF · Stordisce.' },
        3: { damageMult: 2.34, postureBreak: 50, armorBreak: { ratio: 0.46, turns: 3 }, stun: true, summary: 'Glitch ×2.34 · −46% DIF (3t) · Stordisce.' },
      },
    },
    tactical_a: {
      name: 'Firewall Neurale',
      shortLabel: 'Firewall',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.22, cleanse: true, summary: 'Purifica debuff · Scudo 22% HP.' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.32, cleanse: true, counterPct: 1.0, counterTurns: 2, summary: 'Purifica · Scudo 32% · Contrattacco ×1.00.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.44, cleanse: true, counterPct: 1.4, counterTurns: 2, summary: 'Purifica · Scudo 44% · Contrattacco ×1.40.' },
      },
    },
    tactical_b: {
      name: 'Overclock Glitch',
      shortLabel: 'Overclock',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'lightning',
      accentColor: '#22d3ee',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, cardRankUp: 1, ultOrbGain: 1, summary: 'Rango+1 a 1 carta · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, cardRankUp: 1, ultOrbGain: 2, atkBuffPct: 0.26, atkBuffTurns: 2, summary: 'Rango+1 · +2 Sfere · +26% ATT (2t).' },
        3: { damageMult: 0, postureBreak: 0, cardRankUp: 2, ultOrbGain: 2, atkBuffPct: 0.4, atkBuffTurns: 3, summary: 'Rango+1 ×2 · +2 Sfere · +40% ATT (3t).' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.7, postureBreak: 56, hits: 3, guaranteedCrit: true, dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 }, shieldPctMaxHp: 0.22, summary: '3 colpi ×2.70 Crit · Ustione 8% · Scudo 22%.' },
      2: { damageMult: 3.12, postureBreak: 64, hits: 3, guaranteedCrit: true, dot: { kind: 'burn', pctMaxHp: 0.1, turns: 2 }, shieldPctMaxHp: 0.3, summary: '3 colpi ×3.12 Crit · Ustione 10% · Scudo 30%.' },
      3: { damageMult: 3.6, postureBreak: 74, hits: 3, guaranteedCrit: true, dot: { kind: 'burn', pctMaxHp: 0.12, turns: 3 }, shieldPctMaxHp: 0.38, summary: '3 colpi ×3.60 Crit · Ustione 12% · Scudo 38%.' },
    },
  },

  'Antonio e Bruno (VARIANT)': {
    signature: {
      id: 'antonio-bruno-var-sig',
      name: 'Brezza Variante',
      shortLabel: 'Brezza V.',
      description: 'Colpo ×1.40 che alza uno scudo del 26% HP max e infligge Sanguinamento (6% HP max per 2 turni).',
      icon: '🌬️',
      vfx: 'shield',
      accentColor: '#38bdf8',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.4,
      shieldPctMaxHp: 0.26,
      dot: { kind: 'bleed', pctMaxHp: 0.06, turns: 2 },
    },
    ultimate: {
      id: 'antonio-bruno-var-ult',
      name: 'Urgano Variante',
      shortLabel: 'Uragano',
      description: 'Doppio impatto ×2.45 con scudo del 30% HP max e 35% rubavita.',
      icon: '🌪️',
      vfx: 'burst',
      accentColor: '#0284c7',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.45,
      hits: 2,
      shieldPctMaxHp: 0.3,
      lifestealPct: 0.35,
    },
    attack_a: {
      name: 'Taglio di Vento',
      shortLabel: 'Vento',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'slash',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 1.08, postureBreak: 17, hits: 2, summary: '2 fendenti ×1.08 · 17 Rottura Equilibrio.' },
        2: { damageMult: 1.5, postureBreak: 28, hits: 2, shieldPctMaxHp: 0.14, summary: '2 fendenti ×1.50 · Scudo 14% · 28 Rottura.' },
        3: { damageMult: 2.08, postureBreak: 42, hits: 3, shieldPctMaxHp: 0.22, summary: '3 fendenti ×2.08 · Scudo 22% · 42 Rottura.' },
      },
    },
    attack_b: {
      name: 'Brezza Variante',
      shortLabel: 'Brezza V.',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'shield',
      accentColor: '#38bdf8',
      ranks: {
        1: { damageMult: 1.24, postureBreak: 20, shieldPctMaxHp: 0.2, dot: { kind: 'bleed', pctMaxHp: 0.05, turns: 2 }, summary: 'Onda ×1.24 · Scudo 20% · Sanguin. 5%.' },
        2: { damageMult: 1.66, postureBreak: 32, shieldPctMaxHp: 0.28, dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 }, summary: 'Onda ×1.66 · Scudo 28% · Sanguin. 7%.' },
        3: { damageMult: 2.24, postureBreak: 46, shieldPctMaxHp: 0.38, dot: { kind: 'bleed', pctMaxHp: 0.09, turns: 3 }, summary: 'Onda ×2.24 · Scudo 38% · Sanguin. 9%.' },
      },
    },
    tactical_a: {
      name: 'Vortice Difensivo',
      shortLabel: 'Vortice',
      category: 'stance',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#0284c7',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.22, counterPct: 0.8, counterTurns: 1, summary: 'Scudo 22% HP · Contrattacco ×0.80 (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.34, counterPct: 1.15, counterTurns: 2, summary: 'Scudo 34% HP · Contrattacco ×1.15 (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.45, counterPct: 1.5, counterTurns: 2, defBuffPct: 0.32, defBuffTurns: 2, summary: 'Scudo 45% · Contrattacco ×1.50 · +32% DIF.' },
      },
    },
    tactical_b: {
      name: 'Corrente Rigenerante',
      shortLabel: 'Corrente',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'drain',
      accentColor: '#34d399',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.2, cleanse: true, summary: 'Purifica · Cura 20% HP.' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.3, cleanse: true, ultOrbGain: 1, summary: 'Purifica · Cura 30% HP · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.42, cleanse: true, ultOrbGain: 2, atkBuffPct: 0.28, atkBuffTurns: 2, summary: 'Purifica · Cura 42% · +2 Sfere · +28% ATT.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.52, postureBreak: 52, hits: 2, shieldPctMaxHp: 0.3, lifestealPct: 0.35, summary: '2 impatti ×2.52 · Scudo 30% · 35% Rubavita.' },
      2: { damageMult: 2.94, postureBreak: 60, hits: 2, shieldPctMaxHp: 0.38, lifestealPct: 0.42, summary: '2 impatti ×2.94 · Scudo 38% · 42% Rubavita.' },
      3: { damageMult: 3.4, postureBreak: 70, hits: 3, shieldPctMaxHp: 0.46, lifestealPct: 0.5, summary: '3 impatti ×3.40 · Scudo 46% · 50% Rubavita.' },
    },
  },

  'Antonio e Cesarini': {
    signature: {
      id: 'antonio-cesarini-sig',
      name: 'Ordine di Destra',
      shortLabel: 'Ordine',
      description: 'Colpo secco ×1.50 che spezza la difesa (−35% DIF per 2 turni) e +20% ATT per 2 turni.',
      icon: '⚔️',
      vfx: 'shatter',
      accentColor: '#f59e0b',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.5,
      armorBreak: { ratio: 0.35, turns: 2 },
      atkBuff: { ratio: 0.2, turns: 2 },
    },
    ultimate: {
      id: 'antonio-cesarini-ult',
      name: 'Decreto Finale',
      shortLabel: 'Decreto',
      description: 'Impatto ×2.55 con critico garantito e stordimento del bersaglio.',
      icon: '⚖️',
      vfx: 'burst',
      accentColor: '#d97706',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.55,
      guaranteedCrit: true,
      stun: true,
    },
    attack_a: {
      name: 'Colpo Disciplinato',
      shortLabel: 'Disciplina',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'slash',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 1.1, postureBreak: 18, summary: 'Colpo netto ×1.10 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.52, postureBreak: 30, summary: 'Colpo netto ×1.52 · 30 Rottura Equilibrio.' },
        3: { damageMult: 2.12, postureBreak: 46, guaranteedCrit: true, summary: 'Colpo ×2.12 Crit garantito · 46 Rottura.' },
      },
    },
    attack_b: {
      name: 'Ordine di Destra',
      shortLabel: 'Ordine',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'shatter',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 20, armorBreak: { ratio: 0.25, turns: 2 }, atkBuffPct: 0.15, atkBuffTurns: 2, summary: 'Colpo ×1.28 · −25% DIF · +15% ATT.' },
        2: { damageMult: 1.72, postureBreak: 32, armorBreak: { ratio: 0.35, turns: 2 }, atkBuffPct: 0.24, atkBuffTurns: 2, summary: 'Colpo ×1.72 · −35% DIF · +24% ATT.' },
        3: { damageMult: 2.32, postureBreak: 48, armorBreak: { ratio: 0.45, turns: 3 }, atkBuffPct: 0.35, atkBuffTurns: 3, summary: 'Colpo ×2.32 · −45% DIF · +35% ATT.' },
      },
    },
    tactical_a: {
      name: 'Scudo d’Ordinanza',
      shortLabel: 'Ordinanza',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#059669',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.2, defBuffPct: 0.22, defBuffTurns: 2, summary: 'Scudo 20% HP · +22% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.3, defBuffPct: 0.32, defBuffTurns: 2, tauntTurns: 1, summary: 'Scudo 30% · +32% DIF · Provoca (1t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.42, defBuffPct: 0.44, defBuffTurns: 3, counterPct: 1.25, counterTurns: 2, summary: 'Scudo 42% · +44% DIF · Contrattacco ×1.25.' },
      },
    },
    tactical_b: {
      name: 'Editto Tattico',
      shortLabel: 'Editto',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#d97706',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.2, atkBuffTurns: 2, defBuffPct: 0.18, defBuffTurns: 2, summary: '+20% ATT & +18% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.3, atkBuffTurns: 2, defBuffPct: 0.26, defBuffTurns: 2, ultOrbGain: 1, summary: '+30% ATT · +26% DIF · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.42, atkBuffTurns: 3, defBuffPct: 0.36, defBuffTurns: 3, ultOrbGain: 2, cleanse: true, summary: 'Purifica · +42% ATT · +36% DIF · +2 Sfere.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.6, postureBreak: 54, guaranteedCrit: true, stun: true, summary: 'Impatto ×2.60 Crit garantito · Stordisce.' },
      2: { damageMult: 3.02, postureBreak: 62, guaranteedCrit: true, stun: true, summary: 'Impatto ×3.02 Crit garantito · Stordisce.' },
      3: { damageMult: 3.5, postureBreak: 72, guaranteedCrit: true, stun: true, armorBreak: { ratio: 0.35, turns: 2 }, summary: 'Impatto ×3.50 Crit · Stordisce · −35% DIF.' },
    },
  },

  'Antonio e Bruno': {
    signature: {
      id: 'antonio-bruno-sig',
      name: 'Folata Doppia',
      shortLabel: 'Folata',
      description: 'Doppio colpo ×1.35 con scudo del 22% HP max e cura 10% HP.',
      icon: '💨',
      vfx: 'shield',
      accentColor: '#60a5fa',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.35,
      hits: 2,
      shieldPctMaxHp: 0.22,
      healPctMaxHp: 0.1,
    },
    ultimate: {
      id: 'antonio-bruno-ult',
      name: 'Tempesta Gelida',
      shortLabel: 'Gelo MAX',
      description: 'Attacco ×2.30 con scudo del 32% HP max e Sanguinamento (7% HP max per 2 turni).',
      icon: '❄️',
      vfx: 'shield',
      accentColor: '#2563eb',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.3,
      shieldPctMaxHp: 0.32,
      dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 },
    },
    attack_a: {
      name: 'Soffio Tagliente',
      shortLabel: 'Soffio',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'slash',
      accentColor: '#60a5fa',
      ranks: {
        1: { damageMult: 1.04, postureBreak: 16, hits: 2, summary: '2 colpi ×1.04 · 16 Rottura Equilibrio.' },
        2: { damageMult: 1.44, postureBreak: 26, hits: 2, shieldPctMaxHp: 0.12, summary: '2 colpi ×1.44 · Scudo 12% · 26 Rottura.' },
        3: { damageMult: 1.98, postureBreak: 40, hits: 3, shieldPctMaxHp: 0.2, summary: '3 colpi ×1.98 · Scudo 20% · 40 Rottura.' },
      },
    },
    attack_b: {
      name: 'Folata Doppia',
      shortLabel: 'Folata',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'shield',
      accentColor: '#38bdf8',
      ranks: {
        1: { damageMult: 1.18, postureBreak: 18, hits: 2, shieldPctMaxHp: 0.18, healPctMaxHp: 0.08, summary: '2 colpi ×1.18 · Scudo 18% · Cura 8%.' },
        2: { damageMult: 1.6, postureBreak: 28, hits: 2, shieldPctMaxHp: 0.26, healPctMaxHp: 0.14, summary: '2 colpi ×1.60 · Scudo 26% · Cura 14%.' },
        3: { damageMult: 2.15, postureBreak: 42, hits: 2, shieldPctMaxHp: 0.35, healPctMaxHp: 0.22, summary: '2 colpi ×2.15 · Scudo 35% · Cura 22%.' },
      },
    },
    tactical_a: {
      name: 'Barriera Brezza',
      shortLabel: 'Barriera',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.22, defBuffPct: 0.2, defBuffTurns: 2, summary: 'Scudo 22% HP · +20% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.32, defBuffPct: 0.3, defBuffTurns: 2, tauntTurns: 1, summary: 'Scudo 32% HP · +30% DIF · Provoca (1t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.44, defBuffPct: 0.42, defBuffTurns: 3, tauntTurns: 2, summary: 'Scudo 44% HP · +42% DIF (3t) · Provoca.' },
      },
    },
    tactical_b: {
      name: 'Respiro del Duo',
      shortLabel: 'Respiro',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'shield',
      accentColor: '#2563eb',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.18, cleanse: true, summary: 'Purifica debuff · Cura 18% HP.' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.28, cleanse: true, ultOrbGain: 1, summary: 'Purifica · Cura 28% HP · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.4, cleanse: true, ultOrbGain: 1, cardRankUp: 1, summary: 'Purifica · Cura 40% · +1 Sfera · Rango+1.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.38, postureBreak: 50, shieldPctMaxHp: 0.32, dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 }, summary: 'Onda ×2.38 · Scudo 32% · Sanguin. 7%.' },
      2: { damageMult: 2.78, postureBreak: 58, shieldPctMaxHp: 0.4, dot: { kind: 'bleed', pctMaxHp: 0.09, turns: 2 }, summary: 'Onda ×2.78 · Scudo 40% · Sanguin. 9%.' },
      3: { damageMult: 3.22, postureBreak: 68, shieldPctMaxHp: 0.48, dot: { kind: 'bleed', pctMaxHp: 0.11, turns: 3 }, summary: 'Onda ×3.22 · Scudo 48% · Sanguin. 11%.' },
    },
  },

  'Antonio e Stepan': {
    signature: {
      id: 'antonio-stepan-sig',
      name: 'Ita Fasc Comporta Bini',
      shortLabel: 'Alleanza',
      description: 'Doppio assalto ×1.50 che infligge Sanguinamento (7% HP max per 2 turni) e +20% ATT.',
      icon: '🔥',
      vfx: 'flurry',
      accentColor: '#fb7185',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.5,
      hits: 2,
      dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 },
      atkBuff: { ratio: 0.2, turns: 2 },
    },
    ultimate: {
      id: 'antonio-stepan-ult',
      name: 'Patto Indissolubile',
      shortLabel: 'Patto MAX',
      description: 'Raffica in 3 colpi (×2.60) che spezza la difesa (−35% DIF per 2 turni) e cura 20% HP.',
      icon: '⚔️',
      vfx: 'burst',
      accentColor: '#f43f5e',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.6,
      hits: 3,
      armorBreak: { ratio: 0.35, turns: 2 },
      healPctMaxHp: 0.2,
    },
    attack_a: {
      name: 'Assalto Coordinato',
      shortLabel: 'Assalto',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 1.12, postureBreak: 18, hits: 2, summary: '2 colpi ×1.12 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.56, postureBreak: 30, hits: 3, summary: '3 colpi ×1.56 · 30 Rottura Equilibrio.' },
        3: { damageMult: 2.16, postureBreak: 46, hits: 3, lifestealPct: 0.25, summary: '3 colpi ×2.16 · 25% Rubavita · 46 Rottura.' },
      },
    },
    attack_b: {
      name: 'Ita Fasc Comporta Bini',
      shortLabel: 'Alleanza',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'flurry',
      accentColor: '#fb7185',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 22, hits: 2, dot: { kind: 'bleed', pctMaxHp: 0.06, turns: 2 }, atkBuffPct: 0.16, atkBuffTurns: 2, summary: '2 colpi ×1.28 · Sanguin. 6% · +16% ATT.' },
        2: { damageMult: 1.74, postureBreak: 34, hits: 2, dot: { kind: 'bleed', pctMaxHp: 0.08, turns: 2 }, atkBuffPct: 0.25, atkBuffTurns: 2, summary: '2 colpi ×1.74 · Sanguin. 8% · +25% ATT.' },
        3: { damageMult: 2.34, postureBreak: 50, hits: 3, dot: { kind: 'bleed', pctMaxHp: 0.1, turns: 3 }, atkBuffPct: 0.36, atkBuffTurns: 3, summary: '3 colpi ×2.34 · Sanguin. 10% · +36% ATT.' },
      },
    },
    tactical_a: {
      name: 'Muro dei Fratelli',
      shortLabel: 'Fratelli',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'shield',
      accentColor: '#f43f5e',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.18, counterPct: 0.85, counterTurns: 1, summary: 'Scudo 18% HP · Contrattacco ×0.85 (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.28, counterPct: 1.18, counterTurns: 2, summary: 'Scudo 28% HP · Contrattacco ×1.18 (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.4, counterPct: 1.55, counterTurns: 2, summary: 'Scudo 40% HP · Contrattacco ×1.55 (2t).' },
      },
    },
    tactical_b: {
      name: 'Eco di Matteo',
      shortLabel: 'Eco',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#e11d48',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, healPctMaxHp: 0.12, summary: '+22% ATT (2t) · Cura 12% HP.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, healPctMaxHp: 0.2, ultOrbGain: 1, summary: '+32% ATT · Cura 20% · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.45, atkBuffTurns: 3, healPctMaxHp: 0.28, ultOrbGain: 2, cleanse: true, summary: 'Purifica · +45% ATT · Cura 28% · +2 Sfere.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.65, postureBreak: 56, hits: 3, armorBreak: { ratio: 0.35, turns: 2 }, healPctMaxHp: 0.2, summary: '3 colpi ×2.65 · −35% DIF (2t) · Cura 20%.' },
      2: { damageMult: 3.08, postureBreak: 64, hits: 3, armorBreak: { ratio: 0.42, turns: 2 }, healPctMaxHp: 0.28, summary: '3 colpi ×3.08 · −42% DIF (2t) · Cura 28%.' },
      3: { damageMult: 3.55, postureBreak: 74, hits: 3, armorBreak: { ratio: 0.5, turns: 3 }, healPctMaxHp: 0.35, summary: '3 colpi ×3.55 · −50% DIF (3t) · Cura 35%.' },
    },
  },

  'Marco e Antonio': {
    signature: {
      id: 'marco-antonio-sig',
      name: 'Gancio Rocky & Apollo',
      shortLabel: 'Gancio',
      description: 'Doppio gancio ×1.45 che stordisce il bersaglio.',
      icon: '🥊',
      vfx: 'flurry',
      accentColor: '#f97316',
      cooldown: 4,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      hits: 2,
      stun: true,
    },
    ultimate: {
      id: 'marco-antonio-ult',
      name: 'KO al Dodicesimo Round',
      shortLabel: 'KO Round',
      description: 'Combo pugilistica in 3 colpi (×2.55) con critico garantito e Ustione (7% HP max per 2 turni).',
      icon: '💥',
      vfx: 'fire',
      accentColor: '#ea580c',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.55,
      hits: 3,
      guaranteedCrit: true,
      dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 },
    },
    attack_a: {
      name: 'Uno-Due sul Ring',
      shortLabel: 'Uno-Due',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#f97316',
      ranks: {
        1: { damageMult: 1.1, postureBreak: 20, hits: 2, summary: '2 diretti ×1.10 · 20 Rottura Equilibrio.' },
        2: { damageMult: 1.54, postureBreak: 32, hits: 2, summary: '2 diretti ×1.54 · 32 Rottura Equilibrio.' },
        3: { damageMult: 2.12, postureBreak: 48, hits: 3, summary: '3 diretti ×2.12 · 48 Rottura Equilibrio.' },
      },
    },
    attack_b: {
      name: 'Gancio Rocky & Apollo',
      shortLabel: 'Gancio',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'fire',
      accentColor: '#ea580c',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 24, hits: 2, summary: '2 ganci ×1.28 · 24 Rottura Equilibrio.' },
        2: { damageMult: 1.72, postureBreak: 36, hits: 2, stun: true, summary: '2 ganci ×1.72 · Stordisce · 36 Rottura.' },
        3: { damageMult: 2.32, postureBreak: 52, hits: 2, stun: true, dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 }, summary: '2 ganci ×2.32 · Stordisce · Ustione 8%.' },
      },
    },
    tactical_a: {
      name: 'Guardia da Ring',
      shortLabel: 'Ring',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'shield',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.85, counterTurns: 1, shieldPctMaxHp: 0.16, summary: 'Contrattacco ×0.85 (1t) · Scudo 16% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.2, counterTurns: 2, shieldPctMaxHp: 0.26, summary: 'Contrattacco ×1.20 (2t) · Scudo 26% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.55, counterTurns: 2, shieldPctMaxHp: 0.36, summary: 'Contrattacco ×1.55 (2t) · Scudo 36% HP.' },
      },
    },
    tactical_b: {
      name: 'Campana del Round',
      shortLabel: 'Round+',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'fire',
      accentColor: '#fb923c',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.16, atkBuffPct: 0.2, atkBuffTurns: 2, summary: 'Cura 16% HP · +20% ATT (2t).' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.24, atkBuffPct: 0.3, atkBuffTurns: 2, ultOrbGain: 1, summary: 'Cura 24% · +30% ATT · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.34, atkBuffPct: 0.42, atkBuffTurns: 3, ultOrbGain: 2, cleanse: true, summary: 'Purifica · Cura 34% · +42% ATT · +2 Sfere.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.6, postureBreak: 54, hits: 3, guaranteedCrit: true, dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 }, summary: '3 colpi ×2.60 Crit · Ustione 7% (2t).' },
      2: { damageMult: 3.02, postureBreak: 62, hits: 3, guaranteedCrit: true, dot: { kind: 'burn', pctMaxHp: 0.09, turns: 2 }, summary: '3 colpi ×3.02 Crit · Ustione 9% (2t).' },
      3: { damageMult: 3.5, postureBreak: 72, hits: 3, guaranteedCrit: true, dot: { kind: 'burn', pctMaxHp: 0.12, turns: 3 }, summary: '3 colpi ×3.50 Crit · Ustione 12% (3t).' },
    },
  },

  'Marco e Cesarini': {
    signature: {
      id: 'marco-cesarini-sig',
      name: 'Colpo del Killer',
      shortLabel: 'Killer',
      description: 'Fendente ×1.55 con critico garantito e Sanguinamento (6% HP max per 2 turni).',
      icon: '🔪',
      vfx: 'slash',
      accentColor: '#dc2626',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.55,
      guaranteedCrit: true,
      dot: { kind: 'bleed', pctMaxHp: 0.06, turns: 2 },
    },
    ultimate: {
      id: 'marco-cesarini-ult',
      name: 'Esecuzione Silenziosa',
      shortLabel: 'Esecuzione',
      description: 'Colpo letale ×2.60 con critico garantito e rottura difesa (−40% DIF per 2 turni).',
      icon: '☠️',
      vfx: 'slash',
      accentColor: '#991b1b',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.6,
      guaranteedCrit: true,
      armorBreak: { ratio: 0.4, turns: 2 },
    },
    attack_a: {
      name: 'Lama nell’Ombra',
      shortLabel: 'Ombra',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'slash',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 1.12, postureBreak: 16, summary: 'Taglio rapido ×1.12 · 16 Rottura.' },
        2: { damageMult: 1.56, postureBreak: 28, guaranteedCrit: true, summary: 'Taglio Crit ×1.56 · 28 Rottura.' },
        3: { damageMult: 2.18, postureBreak: 44, guaranteedCrit: true, summary: 'Taglio Crit ×2.18 · 44 Rottura.' },
      },
    },
    attack_b: {
      name: 'Colpo del Killer',
      shortLabel: 'Killer',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'slash',
      accentColor: '#991b1b',
      ranks: {
        1: { damageMult: 1.3, postureBreak: 20, guaranteedCrit: true, dot: { kind: 'bleed', pctMaxHp: 0.05, turns: 2 }, summary: 'Crit ×1.30 · Sanguinamento 5% (2t).' },
        2: { damageMult: 1.76, postureBreak: 32, guaranteedCrit: true, dot: { kind: 'bleed', pctMaxHp: 0.07, turns: 2 }, summary: 'Crit ×1.76 · Sanguinamento 7% (2t).' },
        3: { damageMult: 2.38, postureBreak: 48, guaranteedCrit: true, dot: { kind: 'bleed', pctMaxHp: 0.1, turns: 3 }, summary: 'Crit ×2.38 · Sanguinamento 10% (3t).' },
      },
    },
    tactical_a: {
      name: 'Contromossa Fredda',
      shortLabel: 'Contro',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'slash',
      accentColor: '#ef4444',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.9, counterTurns: 1, shieldPctMaxHp: 0.12, summary: 'Contrattacco ×0.90 (1t) · Scudo 12% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.25, counterTurns: 2, shieldPctMaxHp: 0.2, summary: 'Contrattacco ×1.25 (2t) · Scudo 20% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.65, counterTurns: 2, shieldPctMaxHp: 0.28, summary: 'Contrattacco ×1.65 (2t) · Scudo 28% HP.' },
      },
    },
    tactical_b: {
      name: 'Marchio della Vittima',
      shortLabel: 'Marchio',
      category: 'signature',
      animationArchetype: 'debuff_hex',
      vfx: 'shatter',
      accentColor: '#b91c1c',
      ranks: {
        1: { damageMult: 0.65, postureBreak: 14, armorBreak: { ratio: 0.28, turns: 2 }, summary: 'Hex ×0.65 · −28% DIF nemica (2t).' },
        2: { damageMult: 0.95, postureBreak: 24, armorBreak: { ratio: 0.38, turns: 2 }, atkBuffPct: 0.22, atkBuffTurns: 2, summary: 'Hex ×0.95 · −38% DIF · +22% ATT.' },
        3: { damageMult: 1.35, postureBreak: 36, armorBreak: { ratio: 0.48, turns: 3 }, atkBuffPct: 0.35, atkBuffTurns: 3, ultOrbGain: 1, summary: 'Hex ×1.35 · −48% DIF · +35% ATT · +1 Sfera.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.65, postureBreak: 54, guaranteedCrit: true, armorBreak: { ratio: 0.4, turns: 2 }, summary: 'Colpo ×2.65 Crit garantito · −40% DIF (2t).' },
      2: { damageMult: 3.08, postureBreak: 62, guaranteedCrit: true, armorBreak: { ratio: 0.48, turns: 2 }, summary: 'Colpo ×3.08 Crit garantito · −48% DIF (2t).' },
      3: { damageMult: 3.55, postureBreak: 72, guaranteedCrit: true, armorBreak: { ratio: 0.55, turns: 3 }, summary: 'Colpo ×3.55 Crit garantito · −55% DIF (3t).' },
    },
  },

  'Marco e Stepan': {
    signature: {
      id: 'marco-stepan-sig',
      name: 'Onda Fusione',
      shortLabel: 'Fusione',
      description: 'Attacco ×1.45 con Ustione (6% HP max per 2 turni) e +25% ATT per 2 turni.',
      icon: '🌀',
      vfx: 'fire',
      accentColor: '#ec4899',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      dot: { kind: 'burn', pctMaxHp: 0.06, turns: 2 },
      atkBuff: { ratio: 0.25, turns: 2 },
    },
    ultimate: {
      id: 'marco-stepan-ult',
      name: 'Big Bang Fusione',
      shortLabel: 'Big Bang',
      description: 'Esplosione ×2.50 che spezza la difesa (−35% DIF per 2 turni) e infligge Ustione (8% HP max).',
      icon: '💥',
      vfx: 'burst',
      accentColor: '#db2777',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.5,
      armorBreak: { ratio: 0.35, turns: 2 },
      dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 },
    },
    attack_a: {
      name: 'Impulso Fusione',
      shortLabel: 'Impulso',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'fire',
      accentColor: '#f97316',
      ranks: {
        1: { damageMult: 1.1, postureBreak: 18, summary: 'Raggio ×1.10 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.52, postureBreak: 28, hits: 2, summary: '2 raggi ×1.52 · 28 Rottura Equilibrio.' },
        3: { damageMult: 2.12, postureBreak: 44, hits: 3, summary: '3 raggi ×2.12 · 44 Rottura Equilibrio.' },
      },
    },
    attack_b: {
      name: 'Onda Fusione',
      shortLabel: 'Fusione',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'fire',
      accentColor: '#dc2626',
      ranks: {
        1: { damageMult: 1.26, postureBreak: 20, dot: { kind: 'burn', pctMaxHp: 0.05, turns: 2 }, atkBuffPct: 0.16, atkBuffTurns: 2, summary: 'Onda ×1.26 · Ustione 5% · +16% ATT.' },
        2: { damageMult: 1.7, postureBreak: 32, dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 }, atkBuffPct: 0.26, atkBuffTurns: 2, summary: 'Onda ×1.70 · Ustione 7% · +26% ATT.' },
        3: { damageMult: 2.3, postureBreak: 46, dot: { kind: 'burn', pctMaxHp: 0.1, turns: 3 }, atkBuffPct: 0.36, atkBuffTurns: 3, summary: 'Onda ×2.30 · Ustione 10% · +36% ATT.' },
      },
    },
    tactical_a: {
      name: 'Aura Sincronizzata',
      shortLabel: 'Sincro',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'burst',
      accentColor: '#ea580c',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.16, counterPct: 0.8, counterTurns: 1, summary: 'Scudo 16% HP · Contrattacco ×0.80 (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.26, counterPct: 1.15, counterTurns: 2, summary: 'Scudo 26% HP · Contrattacco ×1.15 (2t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.36, counterPct: 1.5, counterTurns: 2, summary: 'Scudo 36% HP · Contrattacco ×1.50 (2t).' },
      },
    },
    tactical_b: {
      name: 'Danza della Fusione',
      shortLabel: 'Danza',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'fire',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, cardRankUp: 1, summary: '+22% ATT (2t) · Rango+1 a 1 carta.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, cardRankUp: 1, ultOrbGain: 1, summary: '+32% ATT · Rango+1 · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.44, atkBuffTurns: 3, cardRankUp: 2, ultOrbGain: 2, summary: '+44% ATT · Rango+1 ×2 · +2 Sfere Ultima.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.55, postureBreak: 54, armorBreak: { ratio: 0.35, turns: 2 }, dot: { kind: 'burn', pctMaxHp: 0.08, turns: 2 }, summary: 'Esplosione ×2.55 · −35% DIF · Ustione 8%.' },
      2: { damageMult: 2.98, postureBreak: 62, armorBreak: { ratio: 0.42, turns: 2 }, dot: { kind: 'burn', pctMaxHp: 0.1, turns: 2 }, summary: 'Esplosione ×2.98 · −42% DIF · Ustione 10%.' },
      3: { damageMult: 3.45, postureBreak: 72, armorBreak: { ratio: 0.5, turns: 3 }, dot: { kind: 'burn', pctMaxHp: 0.12, turns: 3 }, summary: 'Esplosione ×3.45 · −50% DIF · Ustione 12%.' },
    },
  },

  'Marco e Bruno': {
    signature: {
      id: 'marco-bruno-sig',
      name: 'Contrasto Termico',
      shortLabel: 'Contrasto',
      description: 'Attacco ×1.30 che unisce scudo 20% HP max e Ustione (6% HP max per 2 turni).',
      icon: '🔥',
      vfx: 'fire',
      accentColor: '#f59e0b',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.3,
      shieldPctMaxHp: 0.2,
      dot: { kind: 'burn', pctMaxHp: 0.06, turns: 2 },
    },
    ultimate: {
      id: 'marco-bruno-ult',
      name: 'Vapore Bollente',
      shortLabel: 'Vapore',
      description: 'Onda ×2.35 con scudo 28% HP max, Ustione (7% HP max) e stordimento.',
      icon: '♨️',
      vfx: 'burst',
      accentColor: '#ea580c',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.35,
      shieldPctMaxHp: 0.28,
      dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 },
      stun: true,
    },
    attack_a: {
      name: 'Getto di Vapore',
      shortLabel: 'Getto',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'fire',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 1.05, postureBreak: 17, summary: 'Getto ×1.05 · 17 Rottura Equilibrio.' },
        2: { damageMult: 1.46, postureBreak: 28, shieldPctMaxHp: 0.12, summary: 'Getto ×1.46 · Scudo 12% · 28 Rottura.' },
        3: { damageMult: 2.0, postureBreak: 42, shieldPctMaxHp: 0.2, dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 }, summary: 'Getto ×2.00 · Scudo 20% · Ustione 7%.' },
      },
    },
    attack_b: {
      name: 'Contrasto Termico',
      shortLabel: 'Contrasto',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'fire',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 1.2, postureBreak: 20, shieldPctMaxHp: 0.18, dot: { kind: 'burn', pctMaxHp: 0.05, turns: 2 }, summary: 'Colpo ×1.20 · Scudo 18% · Ustione 5%.' },
        2: { damageMult: 1.62, postureBreak: 30, shieldPctMaxHp: 0.26, dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 }, summary: 'Colpo ×1.62 · Scudo 26% · Ustione 7%.' },
        3: { damageMult: 2.18, postureBreak: 44, shieldPctMaxHp: 0.36, dot: { kind: 'burn', pctMaxHp: 0.09, turns: 3 }, summary: 'Colpo ×2.18 · Scudo 36% · Ustione 9%.' },
      },
    },
    tactical_a: {
      name: 'Guscio Termico',
      shortLabel: 'Guscio',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#38bdf8',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.22, defBuffPct: 0.22, defBuffTurns: 2, summary: 'Scudo 22% HP · +22% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.34, defBuffPct: 0.32, defBuffTurns: 2, tauntTurns: 1, summary: 'Scudo 34% · +32% DIF · Provoca (1t).' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.45, defBuffPct: 0.44, defBuffTurns: 3, counterPct: 1.25, counterTurns: 2, summary: 'Scudo 45% · +44% DIF · Contrattacco ×1.25.' },
      },
    },
    tactical_b: {
      name: 'Equilibrio Fuoco-Ghiaccio',
      shortLabel: 'Equilibrio',
      category: 'support',
      animationArchetype: 'support_pulse',
      vfx: 'shield',
      accentColor: '#14b8a6',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.18, cleanse: true, summary: 'Purifica · Cura 18% HP.' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.28, cleanse: true, defBuffPct: 0.24, defBuffTurns: 2, summary: 'Purifica · Cura 28% · +24% DIF (2t).' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.38, cleanse: true, defBuffPct: 0.34, defBuffTurns: 3, ultOrbGain: 1, summary: 'Purifica · Cura 38% · +34% DIF · +1 Sfera.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.42, postureBreak: 52, shieldPctMaxHp: 0.28, dot: { kind: 'burn', pctMaxHp: 0.07, turns: 2 }, stun: true, summary: 'Onda ×2.42 · Scudo 28% · Ustione 7% · Stordisce.' },
      2: { damageMult: 2.82, postureBreak: 60, shieldPctMaxHp: 0.36, dot: { kind: 'burn', pctMaxHp: 0.09, turns: 2 }, stun: true, summary: 'Onda ×2.82 · Scudo 36% · Ustione 9% · Stordisce.' },
      3: { damageMult: 3.28, postureBreak: 70, shieldPctMaxHp: 0.44, dot: { kind: 'burn', pctMaxHp: 0.11, turns: 3 }, stun: true, summary: 'Onda ×3.28 · Scudo 44% · Ustione 11% · Stordisce.' },
    },
  },

  'Michele e Antonio': {
    signature: {
      id: 'michele-antonio-sig',
      name: 'Carica che Gasa',
      shortLabel: 'Gasa!',
      description: 'Doppio colpo ×1.45 con +25% ATT per 2 turni.',
      icon: '⚡',
      vfx: 'flurry',
      accentColor: '#eab308',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      hits: 2,
      atkBuff: { ratio: 0.25, turns: 2 },
    },
    ultimate: {
      id: 'michele-antonio-ult',
      name: 'Overdrive Assoluto',
      shortLabel: 'Overdrive',
      description: 'Raffica in 3 colpi (×2.45) con 30% rubavita e rottura difesa (−30% DIF per 2 turni).',
      icon: '🔥',
      vfx: 'burst',
      accentColor: '#ca8a04',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.45,
      hits: 3,
      lifestealPct: 0.3,
      armorBreak: { ratio: 0.3, turns: 2 },
    },
    attack_a: {
      name: 'Scatto Gasato',
      shortLabel: 'Scatto',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#eab308',
      ranks: {
        1: { damageMult: 1.08, postureBreak: 17, hits: 2, summary: '2 colpi ×1.08 · 17 Rottura Equilibrio.' },
        2: { damageMult: 1.5, postureBreak: 28, hits: 3, summary: '3 colpi ×1.50 · 28 Rottura Equilibrio.' },
        3: { damageMult: 2.08, postureBreak: 42, hits: 3, lifestealPct: 0.25, summary: '3 colpi ×2.08 · 25% Rubavita · 42 Rottura.' },
      },
    },
    attack_b: {
      name: 'Carica che Gasa',
      shortLabel: 'Gasa!',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'flurry',
      accentColor: '#ca8a04',
      ranks: {
        1: { damageMult: 1.24, postureBreak: 20, hits: 2, atkBuffPct: 0.18, atkBuffTurns: 2, summary: '2 colpi ×1.24 · +18% ATT (2t).' },
        2: { damageMult: 1.68, postureBreak: 32, hits: 2, atkBuffPct: 0.28, atkBuffTurns: 2, summary: '2 colpi ×1.68 · +28% ATT (2t).' },
        3: { damageMult: 2.26, postureBreak: 46, hits: 3, atkBuffPct: 0.38, atkBuffTurns: 3, summary: '3 colpi ×2.26 · +38% ATT (3t).' },
      },
    },
    tactical_a: {
      name: 'Sguardo di Sfida',
      shortLabel: 'Sfida',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'lightning',
      accentColor: '#8b5cf6',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.8, counterTurns: 1, shieldPctMaxHp: 0.14, summary: 'Contrattacco ×0.80 (1t) · Scudo 14% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.15, counterTurns: 2, shieldPctMaxHp: 0.22, summary: 'Contrattacco ×1.15 (2t) · Scudo 22% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.5, counterTurns: 2, shieldPctMaxHp: 0.32, summary: 'Contrattacco ×1.50 (2t) · Scudo 32% HP.' },
      },
    },
    tactical_b: {
      name: 'Carica Hype',
      shortLabel: 'Hype',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, ultOrbGain: 1, atkBuffPct: 0.18, atkBuffTurns: 2, summary: '+1 Sfera Ultima · +18% ATT (2t).' },
        2: { damageMult: 0, postureBreak: 0, ultOrbGain: 2, atkBuffPct: 0.28, atkBuffTurns: 2, summary: '+2 Sfere Ultima · +28% ATT (2t).' },
        3: { damageMult: 0, postureBreak: 0, ultOrbGain: 2, atkBuffPct: 0.4, atkBuffTurns: 3, cardRankUp: 1, summary: '+2 Sfere · +40% ATT · Rango+1 a 1 carta.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.52, postureBreak: 52, hits: 3, lifestealPct: 0.3, armorBreak: { ratio: 0.3, turns: 2 }, summary: '3 colpi ×2.52 · 30% Rubavita · −30% DIF.' },
      2: { damageMult: 2.94, postureBreak: 60, hits: 3, lifestealPct: 0.38, armorBreak: { ratio: 0.38, turns: 2 }, summary: '3 colpi ×2.94 · 38% Rubavita · −38% DIF.' },
      3: { damageMult: 3.4, postureBreak: 70, hits: 3, lifestealPct: 0.46, armorBreak: { ratio: 0.46, turns: 3 }, summary: '3 colpi ×3.40 · 46% Rubavita · −46% DIF.' },
    },
  },

  'Michele e Marco': {
    signature: {
      id: 'michele-marco-sig',
      name: 'Grind Infinito',
      shortLabel: 'Grind',
      description: 'Colpo ×1.40 con 35% rubavita e +20 Energia extra.',
      icon: '⛏️',
      vfx: 'drain',
      accentColor: '#10b981',
      cooldown: 3,
      energyCost: 0,
      energyGain: 25,
      damageMultiplier: 1.4,
      lifestealPct: 0.35,
    },
    ultimate: {
      id: 'michele-marco-ult',
      name: 'Raccolto Scoppiato',
      shortLabel: 'Raccolto',
      description: 'Doppio colpo ×2.45 con 40% rubavita e +30% ATT per 2 turni.',
      icon: '🌟',
      vfx: 'drain',
      accentColor: '#059669',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.45,
      hits: 2,
      lifestealPct: 0.4,
      atkBuff: { ratio: 0.3, turns: 2 },
    },
    attack_a: {
      name: 'Colpo da Farmer',
      shortLabel: 'Farmer',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'drain',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 1.06, postureBreak: 16, lifestealPct: 0.18, summary: 'Colpo ×1.06 · 18% Rubavita · 16 Rottura.' },
        2: { damageMult: 1.48, postureBreak: 26, lifestealPct: 0.26, summary: 'Colpo ×1.48 · 26% Rubavita · 26 Rottura.' },
        3: { damageMult: 2.04, postureBreak: 40, lifestealPct: 0.36, summary: 'Colpo ×2.04 · 36% Rubavita · 40 Rottura.' },
      },
    },
    attack_b: {
      name: 'Grind Infinito',
      shortLabel: 'Grind',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'drain',
      accentColor: '#10b981',
      ranks: {
        1: { damageMult: 1.24, postureBreak: 18, lifestealPct: 0.3, ultOrbGain: 1, summary: 'Colpo ×1.24 · 30% Rubavita · +1 Sfera.' },
        2: { damageMult: 1.66, postureBreak: 30, lifestealPct: 0.38, ultOrbGain: 1, summary: 'Colpo ×1.66 · 38% Rubavita · +1 Sfera.' },
        3: { damageMult: 2.22, postureBreak: 44, lifestealPct: 0.48, ultOrbGain: 2, summary: 'Colpo ×2.22 · 48% Rubavita · +2 Sfere.' },
      },
    },
    tactical_a: {
      name: 'Rifugio del Grind',
      shortLabel: 'Rifugio',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#8b5cf6',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.18, healPctMaxHp: 0.12, summary: 'Scudo 18% HP · Cura 12% HP.' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.28, healPctMaxHp: 0.2, summary: 'Scudo 28% HP · Cura 20% HP.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.38, healPctMaxHp: 0.3, cleanse: true, summary: 'Purifica · Scudo 38% HP · Cura 30%.' },
      },
    },
    tactical_b: {
      name: 'Drop Leggendario',
      shortLabel: 'Drop',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, cardRankUp: 1, atkBuffPct: 0.18, atkBuffTurns: 2, summary: 'Rango+1 a 1 carta · +18% ATT (2t).' },
        2: { damageMult: 0, postureBreak: 0, cardRankUp: 1, atkBuffPct: 0.28, atkBuffTurns: 2, ultOrbGain: 1, summary: 'Rango+1 · +28% ATT · +1 Sfera Ultima.' },
        3: { damageMult: 0, postureBreak: 0, cardRankUp: 2, atkBuffPct: 0.4, atkBuffTurns: 3, ultOrbGain: 1, summary: 'Rango+1 ×2 · +40% ATT (3t) · +1 Sfera.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.52, postureBreak: 52, hits: 2, lifestealPct: 0.4, atkBuffPct: 0.3, atkBuffTurns: 2, summary: '2 colpi ×2.52 · 40% Rubavita · +30% ATT.' },
      2: { damageMult: 2.94, postureBreak: 60, hits: 2, lifestealPct: 0.48, atkBuffPct: 0.38, atkBuffTurns: 2, summary: '2 colpi ×2.94 · 48% Rubavita · +38% ATT.' },
      3: { damageMult: 3.4, postureBreak: 70, hits: 3, lifestealPct: 0.55, atkBuffPct: 0.46, atkBuffTurns: 3, summary: '3 colpi ×3.40 · 55% Rubavita · +46% ATT.' },
    },
  },

  'Michele e Stepan': {
    signature: {
      id: 'michele-stepan-sig',
      name: 'Pasta 11m55',
      shortLabel: '11m55',
      description: 'Onda spirituale ×1.50 che spezza la difesa (−35% DIF per 2 turni) e cura 15% HP.',
      icon: '🍝',
      vfx: 'shatter',
      accentColor: '#f59e0b',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.5,
      armorBreak: { ratio: 0.35, turns: 2 },
      healPctMaxHp: 0.15,
    },
    ultimate: {
      id: 'michele-stepan-ult',
      name: 'Crollo delle Mura dell’Anima',
      shortLabel: 'Mura Anima',
      description: 'Impatto leggendario ×2.65 che ignora la guarda con rottura difesa (−45% DIF), stordisce e cura 20% HP.',
      icon: '🏛️',
      vfx: 'burst',
      accentColor: '#d97706',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.65,
      armorBreak: { ratio: 0.45, turns: 2 },
      stun: true,
      healPctMaxHp: 0.2,
    },
    attack_a: {
      name: 'Distorsione 11m55',
      shortLabel: '11m55',
      category: 'attack',
      animationArchetype: 'ranged_burst',
      vfx: 'shatter',
      accentColor: '#8b5cf6',
      ranks: {
        1: { damageMult: 1.12, postureBreak: 20, summary: 'Onda distorta ×1.12 · 20 Rottura.' },
        2: { damageMult: 1.55, postureBreak: 32, hits: 2, summary: '2 onde ×1.55 · 32 Rottura Equilibrio.' },
        3: { damageMult: 2.15, postureBreak: 48, hits: 3, summary: '3 onde ×2.15 · 48 Rottura Equilibrio.' },
      },
    },
    attack_b: {
      name: 'Pasta e Piselli Astrali',
      shortLabel: 'Pasta',
      category: 'attack',
      animationArchetype: 'debuff_hex',
      vfx: 'shatter',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 22, armorBreak: { ratio: 0.28, turns: 2 }, healPctMaxHp: 0.1, summary: 'Onda ×1.28 · −28% DIF · Cura 10% HP.' },
        2: { damageMult: 1.74, postureBreak: 34, armorBreak: { ratio: 0.36, turns: 2 }, healPctMaxHp: 0.16, summary: 'Onda ×1.74 · −36% DIF · Cura 16% HP.' },
        3: { damageMult: 2.34, postureBreak: 50, armorBreak: { ratio: 0.46, turns: 3 }, healPctMaxHp: 0.24, summary: 'Onda ×2.34 · −46% DIF · Cura 24% HP.' },
      },
    },
    tactical_a: {
      name: 'Mura dei Cantini',
      shortLabel: 'Cantini',
      category: 'defense',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#d97706',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.2, defBuffPct: 0.22, defBuffTurns: 2, summary: 'Scudo 20% HP · +22% DIF (2t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.32, defBuffPct: 0.32, defBuffTurns: 2, counterPct: 1.0, counterTurns: 2, summary: 'Scudo 32% · +32% DIF · Contrattacco ×1.00.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.44, defBuffPct: 0.42, defBuffTurns: 3, counterPct: 1.4, counterTurns: 2, summary: 'Scudo 44% · +42% DIF · Contrattacco ×1.40.' },
      },
    },
    tactical_b: {
      name: 'Piegare la Realtà',
      shortLabel: 'Realtà',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#a855f7',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.18, ultOrbGain: 1, summary: 'Cura 18% HP · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.28, ultOrbGain: 1, cardRankUp: 1, cleanse: true, summary: 'Purifica · Cura 28% · +1 Sfera · Rango+1.' },
        3: { damageMult: 0, postureBreak: 0, healPctMaxHp: 0.38, ultOrbGain: 2, cardRankUp: 2, cleanse: true, summary: 'Purifica · Cura 38% · +2 Sfere · Rango+1 ×2.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.7, postureBreak: 58, armorBreak: { ratio: 0.45, turns: 2 }, stun: true, healPctMaxHp: 0.2, summary: 'Impatto ×2.70 · −45% DIF · Stordisce · Cura 20%.' },
      2: { damageMult: 3.12, postureBreak: 66, armorBreak: { ratio: 0.52, turns: 2 }, stun: true, healPctMaxHp: 0.28, summary: 'Impatto ×3.12 · −52% DIF · Stordisce · Cura 28%.' },
      3: { damageMult: 3.6, postureBreak: 76, armorBreak: { ratio: 0.6, turns: 3 }, stun: true, healPctMaxHp: 0.36, summary: 'Impatto ×3.60 · −60% DIF · Stordisce · Cura 36%.' },
    },
  },

  'Michele e Ugo': {
    signature: {
      id: 'michele-ugo-sig',
      name: 'Sig Spam Brawlhalla',
      shortLabel: 'Sig Spam',
      description: '3 colpi fulminei (×1.45) con critico garantito.',
      icon: '🎮',
      vfx: 'flurry',
      accentColor: '#8b5cf6',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      hits: 3,
      guaranteedCrit: true,
    },
    ultimate: {
      id: 'michele-ugo-ult',
      name: 'Zero-to-Death Combo',
      shortLabel: '0-to-Death',
      description: 'Raffica in 4 colpi (×2.55) che stordisce e applica rottura difesa (−30% DIF per 2 turni).',
      icon: '⚡',
      vfx: 'lightning',
      accentColor: '#7c3aed',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.55,
      hits: 4,
      stun: true,
      armorBreak: { ratio: 0.3, turns: 2 },
    },
    attack_a: {
      name: 'Light String Combo',
      shortLabel: 'String',
      category: 'attack',
      animationArchetype: 'multi_slash',
      vfx: 'flurry',
      accentColor: '#8b5cf6',
      ranks: {
        1: { damageMult: 1.08, postureBreak: 18, hits: 3, summary: '3 colpi ×1.08 · 18 Rottura Equilibrio.' },
        2: { damageMult: 1.5, postureBreak: 30, hits: 3, summary: '3 colpi ×1.50 · 30 Rottura Equilibrio.' },
        3: { damageMult: 2.1, postureBreak: 46, hits: 4, summary: '4 colpi ×2.10 · 46 Rottura Equilibrio.' },
      },
    },
    attack_b: {
      name: 'Sig Spam Brawlhalla',
      shortLabel: 'Sig Spam',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'lightning',
      accentColor: '#7c3aed',
      ranks: {
        1: { damageMult: 1.26, postureBreak: 20, hits: 3, guaranteedCrit: true, summary: '3 colpi ×1.26 Crit garantito · 20 Rottura.' },
        2: { damageMult: 1.7, postureBreak: 32, hits: 3, guaranteedCrit: true, summary: '3 colpi ×1.70 Crit garantito · 32 Rottura.' },
        3: { damageMult: 2.3, postureBreak: 48, hits: 4, guaranteedCrit: true, summary: '4 colpi ×2.30 Crit garantito · 48 Rottura.' },
      },
    },
    tactical_a: {
      name: 'Spot Dodge & Read',
      shortLabel: 'Dodge',
      category: 'stance',
      animationArchetype: 'stance_aura',
      vfx: 'lightning',
      accentColor: '#a78bfa',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, counterPct: 0.85, counterTurns: 1, shieldPctMaxHp: 0.14, summary: 'Contrattacco ×0.85 (1t) · Scudo 14% HP.' },
        2: { damageMult: 0, postureBreak: 0, counterPct: 1.2, counterTurns: 2, shieldPctMaxHp: 0.22, summary: 'Contrattacco ×1.20 (2t) · Scudo 22% HP.' },
        3: { damageMult: 0, postureBreak: 0, counterPct: 1.55, counterTurns: 2, shieldPctMaxHp: 0.3, summary: 'Contrattacco ×1.55 (2t) · Scudo 30% HP.' },
      },
    },
    tactical_b: {
      name: 'Salt Boost 1v1',
      shortLabel: 'Salt+',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#f59e0b',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, ultOrbGain: 1, summary: '+22% ATT (2t) · +1 Sfera Ultima.' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, ultOrbGain: 1, cardRankUp: 1, summary: '+32% ATT · +1 Sfera · Rango+1 a 1 carta.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.44, atkBuffTurns: 3, ultOrbGain: 2, cardRankUp: 1, summary: '+44% ATT (3t) · +2 Sfere · Rango+1.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.6, postureBreak: 56, hits: 4, stun: true, armorBreak: { ratio: 0.3, turns: 2 }, summary: '4 colpi ×2.60 · Stordisce · −30% DIF (2t).' },
      2: { damageMult: 3.02, postureBreak: 64, hits: 4, stun: true, armorBreak: { ratio: 0.38, turns: 2 }, summary: '4 colpi ×3.02 · Stordisce · −38% DIF (2t).' },
      3: { damageMult: 3.5, postureBreak: 74, hits: 4, stun: true, armorBreak: { ratio: 0.46, turns: 3 }, summary: '4 colpi ×3.50 · Stordisce · −46% DIF (3t).' },
    },
  },

  'Bruno e Stepan': {
    signature: {
      id: 'bruno-stepan-sig',
      name: 'Ferro e Sudore',
      shortLabel: 'Ferro',
      description: 'Colpo pesante ×1.45 che conferisce scudo 22% HP max e +25% ATT per 2 turni.',
      icon: '🏋️',
      vfx: 'shatter',
      accentColor: '#6366f1',
      cooldown: 3,
      energyCost: 0,
      energyGain: 15,
      damageMultiplier: 1.45,
      shieldPctMaxHp: 0.22,
      atkBuff: { ratio: 0.25, turns: 2 },
    },
    ultimate: {
      id: 'bruno-stepan-ult',
      name: 'Oltre Ogni Limite',
      shortLabel: 'No Limits',
      description: 'Impatto titanico ×2.60 con scudo 30% HP max, rottura difesa (−35% DIF) e +25% ATT per 2 turni.',
      icon: '⛓️',
      vfx: 'burst',
      accentColor: '#4f46e5',
      cooldown: 0,
      energyCost: 100,
      damageMultiplier: 2.6,
      shieldPctMaxHp: 0.3,
      armorBreak: { ratio: 0.35, turns: 2 },
      atkBuff: { ratio: 0.25, turns: 2 },
    },
    attack_a: {
      name: 'Pressa di Ghisa',
      shortLabel: 'Ghisa',
      category: 'attack',
      animationArchetype: 'strike_light',
      vfx: 'shatter',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 1.12, postureBreak: 20, shieldPctMaxHp: 0.1, summary: 'Colpo ×1.12 · Scudo 10% · 20 Rottura.' },
        2: { damageMult: 1.56, postureBreak: 32, shieldPctMaxHp: 0.18, summary: 'Colpo ×1.56 · Scudo 18% · 32 Rottura.' },
        3: { damageMult: 2.18, postureBreak: 48, shieldPctMaxHp: 0.26, summary: 'Colpo ×2.18 · Scudo 26% · 48 Rottura.' },
      },
    },
    attack_b: {
      name: 'Ferro e Sudore',
      shortLabel: 'Ferro',
      category: 'attack',
      animationArchetype: 'strike_heavy',
      vfx: 'shatter',
      accentColor: '#6366f1',
      ranks: {
        1: { damageMult: 1.28, postureBreak: 22, shieldPctMaxHp: 0.18, atkBuffPct: 0.18, atkBuffTurns: 2, summary: 'Impatto ×1.28 · Scudo 18% · +18% ATT.' },
        2: { damageMult: 1.74, postureBreak: 34, shieldPctMaxHp: 0.26, atkBuffPct: 0.28, atkBuffTurns: 2, summary: 'Impatto ×1.74 · Scudo 26% · +28% ATT.' },
        3: { damageMult: 2.34, postureBreak: 50, shieldPctMaxHp: 0.36, atkBuffPct: 0.38, atkBuffTurns: 3, summary: 'Impatto ×2.34 · Scudo 36% · +38% ATT.' },
      },
    },
    tactical_a: {
      name: 'Assetto da Sollevamento',
      shortLabel: 'Assetto',
      category: 'stance',
      animationArchetype: 'guard_barrier',
      vfx: 'shield',
      accentColor: '#4f46e5',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.24, defBuffPct: 0.22, defBuffTurns: 2, tauntTurns: 1, summary: 'Scudo 24% · +22% DIF · Provoca (1t).' },
        2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.36, defBuffPct: 0.34, defBuffTurns: 2, counterPct: 1.1, counterTurns: 2, summary: 'Scudo 36% · +34% DIF · Contrattacco ×1.10.' },
        3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.48, defBuffPct: 0.45, defBuffTurns: 3, counterPct: 1.5, counterTurns: 2, summary: 'Scudo 48% · +45% DIF · Contrattacco ×1.50.' },
      },
    },
    tactical_b: {
      name: 'Serie Massimale',
      shortLabel: 'Massimale',
      category: 'signature',
      animationArchetype: 'support_pulse',
      vfx: 'burst',
      accentColor: '#fbbf24',
      ranks: {
        1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.22, atkBuffTurns: 2, cleanse: true, summary: 'Purifica · +22% ATT (2t).' },
        2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.32, atkBuffTurns: 2, cleanse: true, ultOrbGain: 1, healPctMaxHp: 0.16, summary: 'Purifica · +32% ATT · Cura 16% · +1 Sfera.' },
        3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.45, atkBuffTurns: 3, cleanse: true, ultOrbGain: 2, cardRankUp: 1, healPctMaxHp: 0.24, summary: 'Purifica · +45% ATT · Cura 24% · +2 Sfere · Rango+1.' },
      },
    },
    ultimateRanks: {
      1: { damageMult: 2.65, postureBreak: 56, shieldPctMaxHp: 0.3, armorBreak: { ratio: 0.35, turns: 2 }, atkBuffPct: 0.25, atkBuffTurns: 2, summary: 'Impatto ×2.65 · Scudo 30% · −35% DIF · +25% ATT.' },
      2: { damageMult: 3.08, postureBreak: 64, shieldPctMaxHp: 0.38, armorBreak: { ratio: 0.42, turns: 2 }, atkBuffPct: 0.34, atkBuffTurns: 2, summary: 'Impatto ×3.08 · Scudo 38% · −42% DIF · +34% ATT.' },
      3: { damageMult: 3.55, postureBreak: 74, shieldPctMaxHp: 0.48, armorBreak: { ratio: 0.5, turns: 3 }, atkBuffPct: 0.44, atkBuffTurns: 3, summary: 'Impatto ×3.55 · Scudo 48% · −50% DIF · +44% ATT.' },
    },
  },
};

const BUILT_KITS: Record<string, CharacterSkillKit> = {};
for (const [name, raw] of Object.entries(RAW_KITS)) {
  BUILT_KITS[name] = buildKit(name, raw);
}

export const CHARACTER_SKILL_KITS: Readonly<Record<string, CharacterSkillKit>> = BUILT_KITS;

const FALLBACK_KIT: CharacterSkillKit = buildKit('default-fighter', {
  signature: {
    id: 'default-sig',
    name: 'Colpo Caricato',
    shortLabel: 'Caricato',
    description: 'Attacco concentrato ×1.45 che riduce la difesa nemica (−25% DIF per 2 turni). Ricarica: 3 turni.',
    icon: '⚡',
    vfx: 'slash',
    accentColor: '#f5b841',
    cooldown: 3,
    energyCost: 0,
    energyGain: 15,
    damageMultiplier: 1.45,
    armorBreak: { ratio: 0.25, turns: 2 },
  },
  ultimate: {
    id: 'default-ult',
    name: 'Impatto Supremo',
    shortLabel: 'Supremo',
    description: 'Colpo finale ×2.35 con critico garantito.',
    icon: '💥',
    vfx: 'burst',
    accentColor: '#ef4444',
    cooldown: 0,
    energyCost: 100,
    damageMultiplier: 2.35,
    guaranteedCrit: true,
  },
  attack_a: {
    name: 'Colpo Rapido',
    shortLabel: 'Rapido',
    category: 'attack',
    animationArchetype: 'strike_light',
    vfx: 'slash',
    accentColor: '#f5b841',
    ranks: {
      1: { damageMult: 1.05, postureBreak: 16, summary: 'Colpo rapido ×1.05 · 16 Rottura Equilibrio.' },
      2: { damageMult: 1.45, postureBreak: 26, summary: 'Colpo rapido ×1.45 · 26 Rottura Equilibrio.' },
      3: { damageMult: 2.0, postureBreak: 40, summary: 'Colpo rapido ×2.00 · 40 Rottura Equilibrio.' },
    },
  },
  attack_b: {
    name: 'Colpo Caricato',
    shortLabel: 'Caricato',
    category: 'attack',
    animationArchetype: 'strike_heavy',
    vfx: 'shatter',
    accentColor: '#ef4444',
    ranks: {
      1: { damageMult: 1.24, postureBreak: 20, armorBreak: { ratio: 0.2, turns: 2 }, summary: 'Impatto ×1.24 · −20% DIF (2t).' },
      2: { damageMult: 1.65, postureBreak: 30, armorBreak: { ratio: 0.3, turns: 2 }, summary: 'Impatto ×1.65 · −30% DIF (2t).' },
      3: { damageMult: 2.2, postureBreak: 44, armorBreak: { ratio: 0.4, turns: 3 }, summary: 'Impatto ×2.20 · −40% DIF (3t).' },
    },
  },
  tactical_a: {
    name: 'Guardia Salda',
    shortLabel: 'Guardia',
    category: 'defense',
    animationArchetype: 'guard_barrier',
    vfx: 'shield',
    accentColor: '#38bdf8',
    ranks: {
      1: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.18, defBuffPct: 0.2, defBuffTurns: 2, summary: 'Scudo 18% HP · +20% DIF (2t).' },
      2: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.28, defBuffPct: 0.3, defBuffTurns: 2, summary: 'Scudo 28% HP · +30% DIF (2t).' },
      3: { damageMult: 0, postureBreak: 0, shieldPctMaxHp: 0.4, defBuffPct: 0.4, defBuffTurns: 3, summary: 'Scudo 40% HP · +40% DIF (3t).' },
    },
  },
  tactical_b: {
    name: 'Slancio Tattico',
    shortLabel: 'Slancio',
    category: 'support',
    animationArchetype: 'support_pulse',
    vfx: 'burst',
    accentColor: '#fbbf24',
    ranks: {
      1: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.2, atkBuffTurns: 2, ultOrbGain: 1, summary: '+20% ATT (2t) · +1 Sfera Ultima.' },
      2: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.3, atkBuffTurns: 2, ultOrbGain: 1, healPctMaxHp: 0.16, summary: '+30% ATT · Cura 16% · +1 Sfera.' },
      3: { damageMult: 0, postureBreak: 0, atkBuffPct: 0.4, atkBuffTurns: 3, ultOrbGain: 2, cleanse: true, summary: 'Purifica · +40% ATT · +2 Sfere Ultima.' },
    },
  },
  ultimateRanks: {
    1: { damageMult: 2.4, postureBreak: 48, guaranteedCrit: true, summary: 'Colpo finale ×2.40 Crit garantito.' },
    2: { damageMult: 2.8, postureBreak: 56, guaranteedCrit: true, summary: 'Colpo finale ×2.80 Crit garantito.' },
    3: { damageMult: 3.25, postureBreak: 66, guaranteedCrit: true, summary: 'Colpo finale ×3.25 Crit garantito.' },
  },
});

export function characterSkillKit(cardName: string): CharacterSkillKit {
  return Object.hasOwn(CHARACTER_SKILL_KITS, cardName) ? CHARACTER_SKILL_KITS[cardName] : FALLBACK_KIT;
}

/** Alias canonico per il sistema Card-Combo Milestone 2. */
export const getCharacterSkillKit = characterSkillKit;

export function getSkillCardBySlot(cardName: string, slot: SkillCardSlot): SkillCardDefinition {
  const kit = characterSkillKit(cardName);
  if (slot === 'ultimate') return kit.ultimateCard;
  return kit.cards.find((c) => c.slot === slot) ?? kit.cards[0];
}
