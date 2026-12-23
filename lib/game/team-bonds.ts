/**
 * Sistema Sinergie Squadra a 3 Livelli: "Legami d'Amicizia"
 * Funziona in modo identico in PvE e Multiplayer PvP per squadre da 1 a 3 carte:
 * 1) Aura Capitano (Slot 1): determinata dal leader (firma iconica o Essenza base)
 * 2) Legami d'Amicizia (Coppie/Trii iconici del cast + Risonanza Mono-Essenza / Triangolo Perfetto)
 * 3) Attacco Legato (Tag-Assist dalla panchina potenziato quando titolare e riserva condividono un Legame)
 */

import { ELEMENT_META, getCardElement, type ElementId } from '../data/elements';

export type PersonaId =
  | 'marco'
  | 'michele'
  | 'antonio'
  | 'stepan'
  | 'ugo'
  | 'cesarini'
  | 'bruno';

export interface SquadBonusModifiers {
  atkPct: number;
  defPct: number;
  hpPct: number;
  postureBreakPct: number;
  critChanceBonus: number;
  startingUltOrbs: number;
  startingRank2Cards: number;
  assistDamagePct: number;
  assistPostureBonus: number;
  assistUltOrbBonus: number;
}

export interface LeaderAura {
  id: string;
  leaderName: string;
  element: ElementId;
  name: string;
  shortTag: string;
  summary: string;
  modifiers: Partial<SquadBonusModifiers>;
}

export interface FriendBondDefinition {
  id: string;
  name: string;
  kind: 'friend_pair' | 'friend_trio' | 'element_formation';
  requiredPersonas?: readonly PersonaId[];
  shortTag: string;
  summary: string;
  modifiers: Partial<SquadBonusModifiers>;
}

export interface ActiveSquadBond {
  id: string;
  name: string;
  kind: FriendBondDefinition['kind'];
  shortTag: string;
  summary: string;
  members: readonly string[];
  modifiers: Partial<SquadBonusModifiers>;
}

export interface SquadSynergySummary {
  squadNames: readonly string[];
  leaderAura: LeaderAura | null;
  activeBonds: readonly ActiveSquadBond[];
  totals: SquadBonusModifiers;
  linkedPairs: readonly (readonly [string, string])[];
}

export interface TagAssistBonus {
  activeName: string;
  benchName: string;
  isLinked: boolean;
  callout: 'ATTACCO LEGATO!' | 'ATTACCO ASSIST!';
  bondId: string | null;
  bondName: string | null;
  damageMultiplier: number;
  ultOrbGain: number;
  extraPostureBreak: number;
}

export const EMPTY_SQUAD_MODIFIERS: SquadBonusModifiers = {
  atkPct: 0,
  defPct: 0,
  hpPct: 0,
  postureBreakPct: 0,
  critChanceBonus: 0,
  startingUltOrbs: 0,
  startingRank2Cards: 0,
  assistDamagePct: 0,
  assistPostureBonus: 0,
  assistUltOrbBonus: 0,
};

const PERSONA_PATTERNS: ReadonlyArray<{ id: PersonaId; regex: RegExp }> = [
  { id: 'marco', regex: /\bmarco\b/i },
  { id: 'michele', regex: /\bmichele\b/i },
  { id: 'antonio', regex: /\bantonio\b/i },
  { id: 'stepan', regex: /\bstepan\b/i },
  { id: 'ugo', regex: /\bugo\b/i },
  { id: 'cesarini', regex: /\b(?:cesarini|umberto)\b/i },
  { id: 'bruno', regex: /\bbruno\b/i },
];

export function extractPersonas(cardName: string): readonly PersonaId[] {
  const normalized = cardName.trim();
  if (normalized.toLowerCase() === 'il trio tarallo') {
    return ['michele', 'antonio', 'marco'];
  }
  const found: PersonaId[] = [];
  for (const { id, regex } of PERSONA_PATTERNS) {
    if (regex.test(normalized)) found.push(id);
  }
  return found;
}

const SIGNATURE_LEADER_AURAS: Readonly<
  Record<string, Omit<LeaderAura, 'leaderName' | 'element'>>
> = {
  'Il Trio Tarallo': {
    id: 'leader-trio-tarallo',
    name: 'Allineamento del Tarallo',
    shortTag: '+10% ATT · +1 Sfera · +15% Rottura',
    summary: 'Squadra: +10% ATT, +15% Rottura Equilibrio e +1 Sfera Ultima iniziale.',
    modifiers: { atkPct: 0.1, postureBreakPct: 0.15, startingUltOrbs: 1 },
  },
  'Umberto Cesarini': {
    id: 'leader-tekken-god',
    name: 'Dominio Tekken God',
    shortTag: '+15% Rottura · +8% Crit',
    summary: 'Squadra: +15% Rottura Equilibrio e +8% probabilità di critico.',
    modifiers: { postureBreakPct: 0.15, critChanceBonus: 0.08 },
  },
  'Bruno Silvati': {
    id: 'leader-calma-pinguino',
    name: 'Calma del Custode',
    shortTag: '+12% DIF · 1 Carta ★2',
    summary: 'Squadra: +12% DIF e inizia lo scontro con 1 carta Rango ★2 in mano.',
    modifiers: { defPct: 0.12, startingRank2Cards: 1 },
  },
  'Michele Castaldo': {
    id: 'leader-scintilla-terzo',
    name: 'Scintilla del Terzo',
    shortTag: '+1 Sfera Ultima · +8% ATT',
    summary: 'Squadra: inizia con +1 Sfera Ultima e +8% ATT.',
    modifiers: { startingUltOrbs: 1, atkPct: 0.08 },
  },
  'Marco Manna': {
    id: 'leader-murcia',
    name: 'Focolare del Murcia',
    shortTag: '+12% ATT · +10% Rottura',
    summary: 'Squadra: +12% ATT e +10% Rottura Equilibrio.',
    modifiers: { atkPct: 0.12, postureBreakPct: 0.1 },
  },
  'Antonio Marino': {
    id: 'leader-branco',
    name: 'Richiamo del Branco',
    shortTag: '+10% ATT · +15% Assist',
    summary: 'Squadra: +10% ATT e +15% danni sugli Attacchi Assist.',
    modifiers: { atkPct: 0.1, assistDamagePct: 0.15 },
  },
  'Ugo e Cesarini': {
    id: 'leader-jackpot',
    name: 'Febbre del Jackpot',
    shortTag: '1 Carta ★2 · +10% Crit',
    summary: 'Squadra: inizia con 1 carta Rango ★2 e +10% probabilità di critico.',
    modifiers: { startingRank2Cards: 1, critChanceBonus: 0.1 },
  },
  'Michele e Cesarini': {
    id: 'leader-kernel-override',
    name: 'Override di Rete',
    shortTag: '+1 Sfera Ultima · +15% Rottura',
    summary: 'Squadra: inizia con +1 Sfera Ultima e +15% Rottura Equilibrio.',
    modifiers: { startingUltOrbs: 1, postureBreakPct: 0.15 },
  },
};

const ELEMENT_LEADER_AURAS: Readonly<
  Record<ElementId, Omit<LeaderAura, 'leaderName' | 'element'>>
> = {
  caos: {
    id: 'leader-caos',
    name: 'Aura Caos: Impatto Feroce',
    shortTag: '+10% ATT · +15% Rottura',
    summary: 'Squadra: +10% ATT e +15% danni all’Equilibrio avversario.',
    modifiers: { atkPct: 0.1, postureBreakPct: 0.15 },
  },
  brezza: {
    id: 'leader-brezza',
    name: 'Aura Brezza: Guardia Salda',
    shortTag: '+10% DIF · 1 Carta ★2',
    summary: 'Squadra: +10% DIF, +8% HP e inizia con 1 carta Rango ★2.',
    modifiers: { defPct: 0.1, hpPct: 0.08, startingRank2Cards: 1 },
  },
  estro: {
    id: 'leader-estro',
    name: 'Aura Estro: Lampo Creativo',
    shortTag: '+1 Sfera Ultima · +8% Crit',
    summary: 'Squadra: inizia con +1 Sfera Ultima e +8% probabilità di critico.',
    modifiers: { startingUltOrbs: 1, critChanceBonus: 0.08 },
  },
  assoluto: {
    id: 'leader-assoluto',
    name: 'Aura Assoluto: Anomalia',
    shortTag: '+10% ATT · +1 Sfera Ultima',
    summary: 'Squadra: +10% ATT, +10% Rottura Equilibrio e +1 Sfera Ultima iniziale.',
    modifiers: { atkPct: 0.1, postureBreakPct: 0.1, startingUltOrbs: 1 },
  },
};

export function getLeaderAura(leaderName: string): LeaderAura {
  const element = getCardElement(leaderName);
  const signature = Object.hasOwn(SIGNATURE_LEADER_AURAS, leaderName)
    ? SIGNATURE_LEADER_AURAS[leaderName]
    : ELEMENT_LEADER_AURAS[element];
  return {
    ...signature,
    leaderName,
    element,
  };
}

export const FRIEND_BONDS: readonly FriendBondDefinition[] = [
  {
    id: 'bond-marco-michele',
    name: 'Scoppiati & Murcia',
    kind: 'friend_pair',
    requiredPersonas: ['marco', 'michele'],
    shortTag: '+10% ATT · +10% Rottura',
    summary: 'Marco e Michele in squadra: +10% ATT e +10% Rottura Equilibrio.',
    modifiers: { atkPct: 0.1, postureBreakPct: 0.1 },
  },
  {
    id: 'bond-antonio-stepan',
    name: 'Ita Fasc Comporta Bini',
    kind: 'friend_pair',
    requiredPersonas: ['antonio', 'stepan'],
    shortTag: '+12% ATT · +15% Rottura',
    summary: 'Antonio e Stepan alleati: +12% ATT e +15% Rottura Equilibrio.',
    modifiers: { atkPct: 0.12, postureBreakPct: 0.15 },
  },
  {
    id: 'bond-ugo-cesarini',
    name: 'Febbre Jackpot',
    kind: 'friend_pair',
    requiredPersonas: ['ugo', 'cesarini'],
    shortTag: '+10% Crit · 1 Carta ★2',
    summary: 'Ugo e Cesarini insieme: +10% critico e 1 carta Rango ★2 all’avvio.',
    modifiers: { critChanceBonus: 0.1, startingRank2Cards: 1 },
  },
  {
    id: 'bond-michele-bruno',
    name: 'Brezza & Compiti',
    kind: 'friend_pair',
    requiredPersonas: ['michele', 'bruno'],
    shortTag: '+12% DIF · +10% HP',
    summary: 'Michele e Bruno in squadra: +12% DIF e +10% HP massimi.',
    modifiers: { defPct: 0.12, hpPct: 0.1 },
  },
  {
    id: 'bond-antonio-bruno',
    name: 'Vento di Casoria',
    kind: 'friend_pair',
    requiredPersonas: ['antonio', 'bruno'],
    shortTag: '+10% ATT · +10% DIF',
    summary: 'Antonio e Bruno insieme: +10% ATT e +10% DIF.',
    modifiers: { atkPct: 0.1, defPct: 0.1 },
  },
  {
    id: 'bond-marco-antonio',
    name: 'Rocky & Apollo',
    kind: 'friend_pair',
    requiredPersonas: ['marco', 'antonio'],
    shortTag: '+12% ATT · +15% Assist',
    summary: 'Marco e Antonio insieme: +12% ATT e +15% potenza Attacco Legato.',
    modifiers: { atkPct: 0.12, assistDamagePct: 0.15 },
  },
  {
    id: 'bond-michele-stepan',
    name: 'Casa 11m55',
    kind: 'friend_pair',
    requiredPersonas: ['michele', 'stepan'],
    shortTag: '+10% HP · +1 Sfera Ultima',
    summary: 'Michele e Stepan uniti: +10% HP e +1 Sfera Ultima iniziale.',
    modifiers: { hpPct: 0.1, startingUltOrbs: 1 },
  },
  {
    id: 'bond-bruno-stepan',
    name: 'Ferro e Sudore',
    kind: 'friend_pair',
    requiredPersonas: ['bruno', 'stepan'],
    shortTag: '+10% ATT · +10% DIF',
    summary: 'Bruno e Stepan insieme: +10% ATT e +10% DIF.',
    modifiers: { atkPct: 0.1, defPct: 0.1 },
  },
  {
    id: 'bond-michele-ugo',
    name: 'Rivali Brawlhalla',
    kind: 'friend_pair',
    requiredPersonas: ['michele', 'ugo'],
    shortTag: '+10% Crit · +10% Rottura',
    summary: 'Michele e Ugo in squadra: +10% critico e +10% Rottura Equilibrio.',
    modifiers: { critChanceBonus: 0.1, postureBreakPct: 0.1 },
  },
  {
    id: 'bond-trio-cazzeggio',
    name: 'Trio del Cazzeggio',
    kind: 'friend_trio',
    requiredPersonas: ['marco', 'michele', 'antonio'],
    shortTag: '+12% ATT · +10% HP · +1 Sfera',
    summary: 'Marco, Michele e Antonio in una squadra da 3: +12% ATT, +10% HP e +1 Sfera Ultima.',
    modifiers: { atkPct: 0.12, hpPct: 0.1, startingUltOrbs: 1 },
  },
];

/**
 * Verifica che i persona richiesti siano coperti da slot DISTINTI della squadra
 * (es. 1 sola carta duo non può auto-attivare un Legame di coppia).
 */
function findDistinctCoverage(
  squadSlots: readonly { name: string; personas: readonly PersonaId[] }[],
  required: readonly PersonaId[],
): string[] | null {
  if (squadSlots.length < required.length) return null;

  const chosenIndices: number[] = [];
  const used = new Set<number>();

  function backtrack(reqIdx: number): boolean {
    if (reqIdx === required.length) return true;
    const target = required[reqIdx];
    for (let i = 0; i < squadSlots.length; i += 1) {
      if (used.has(i)) continue;
      if (squadSlots[i].personas.includes(target)) {
        used.add(i);
        chosenIndices.push(i);
        if (backtrack(reqIdx + 1)) return true;
        chosenIndices.pop();
        used.delete(i);
      }
    }
    return false;
  }

  if (!backtrack(0)) return null;
  return chosenIndices.map((idx) => squadSlots[idx].name);
}

function addModifiers(target: SquadBonusModifiers, delta: Partial<SquadBonusModifiers>): void {
  if (delta.atkPct) target.atkPct += delta.atkPct;
  if (delta.defPct) target.defPct += delta.defPct;
  if (delta.hpPct) target.hpPct += delta.hpPct;
  if (delta.postureBreakPct) target.postureBreakPct += delta.postureBreakPct;
  if (delta.critChanceBonus) target.critChanceBonus += delta.critChanceBonus;
  if (delta.startingUltOrbs) target.startingUltOrbs += delta.startingUltOrbs;
  if (delta.startingRank2Cards) target.startingRank2Cards += delta.startingRank2Cards;
  if (delta.assistDamagePct) target.assistDamagePct += delta.assistDamagePct;
  if (delta.assistPostureBonus) target.assistPostureBonus += delta.assistPostureBonus;
  if (delta.assistUltOrbBonus) target.assistUltOrbBonus += delta.assistUltOrbBonus;
}

export function getTagAssistBonus(activeName: string, benchName: string): TagAssistBonus {
  const cleanActive = activeName.trim();
  const cleanBench = benchName.trim();
  if (!cleanActive || !cleanBench || cleanActive === cleanBench) {
    return {
      activeName: cleanActive,
      benchName: cleanBench,
      isLinked: false,
      callout: 'ATTACCO ASSIST!',
      bondId: null,
      bondName: null,
      damageMultiplier: 1,
      ultOrbGain: 0,
      extraPostureBreak: 0,
    };
  }

  const pairSlots = [
    { name: cleanActive, personas: extractPersonas(cleanActive) },
    { name: cleanBench, personas: extractPersonas(cleanBench) },
  ];

  for (const bond of FRIEND_BONDS) {
    if (bond.kind !== 'friend_pair' || !bond.requiredPersonas) continue;
    if (findDistinctCoverage(pairSlots, bond.requiredPersonas)) {
      return {
        activeName: cleanActive,
        benchName: cleanBench,
        isLinked: true,
        callout: 'ATTACCO LEGATO!',
        bondId: bond.id,
        bondName: bond.name,
        damageMultiplier: 1.25,
        ultOrbGain: 1,
        extraPostureBreak: 18,
      };
    }
  }

  // Condivisione diretta dello stesso amico tra carte diverse (es. Marco Manna + Marco e Bruno)
  const sharedPersona = pairSlots[0].personas.find((p) => pairSlots[1].personas.includes(p));
  if (sharedPersona) {
    return {
      activeName: cleanActive,
      benchName: cleanBench,
      isLinked: true,
      callout: 'ATTACCO LEGATO!',
      bondId: `bond-shared-${sharedPersona}`,
      bondName: 'Intesa di Squadra',
      damageMultiplier: 1.25,
      ultOrbGain: 1,
      extraPostureBreak: 18,
    };
  }

  return {
    activeName: cleanActive,
    benchName: cleanBench,
    isLinked: false,
    callout: 'ATTACCO ASSIST!',
    bondId: null,
    bondName: null,
    damageMultiplier: 1,
    ultOrbGain: 0,
    extraPostureBreak: 0,
  };
}

export function computeSquadSynergy(squadNames: readonly string[]): SquadSynergySummary {
  const cleaned = squadNames.map((n) => n.trim()).filter((n) => n.length > 0);
  if (cleaned.length === 0) {
    return {
      squadNames: [],
      leaderAura: null,
      activeBonds: [],
      totals: { ...EMPTY_SQUAD_MODIFIERS },
      linkedPairs: [],
    };
  }

  const totals: SquadBonusModifiers = { ...EMPTY_SQUAD_MODIFIERS };
  const leaderAura = getLeaderAura(cleaned[0]);
  addModifiers(totals, leaderAura.modifiers);

  const squadSlots = cleaned.map((name) => ({
    name,
    element: getCardElement(name),
    personas: extractPersonas(name),
  }));

  const activeBonds: ActiveSquadBond[] = [];

  // Layer 2a: Legami d'Amicizia nominali (coppie e trii iconici)
  for (const bond of FRIEND_BONDS) {
    if (!bond.requiredPersonas) continue;
    const members = findDistinctCoverage(squadSlots, bond.requiredPersonas);
    if (!members) continue;
    activeBonds.push({
      id: bond.id,
      name: bond.name,
      kind: bond.kind,
      shortTag: bond.shortTag,
      summary: bond.summary,
      members,
      modifiers: bond.modifiers,
    });
    addModifiers(totals, bond.modifiers);
  }

  // Layer 2b: Formazioni di Essenza su squadre da 3 carte
  if (squadSlots.length >= 3) {
    const elements = squadSlots.map((s) => s.element);
    const uniqueElements = new Set(elements);

    if (uniqueElements.size === 1) {
      const onlyEl = elements[0];
      const meta = ELEMENT_META[onlyEl];
      const monoBond: ActiveSquadBond = {
        id: `formation-mono-${onlyEl}`,
        name: `Mono-${meta.label}`,
        kind: 'element_formation',
        shortTag: '+12% ATT · +15% Rottura',
        summary: `3 carte ${meta.label}: +12% ATT squadra e +15% Rottura Equilibrio.`,
        members: cleaned,
        modifiers: { atkPct: 0.12, postureBreakPct: 0.15 },
      };
      activeBonds.push(monoBond);
      addModifiers(totals, monoBond.modifiers);
    } else if (
      uniqueElements.has('caos') &&
      uniqueElements.has('brezza') &&
      uniqueElements.has('estro')
    ) {
      const triBond: ActiveSquadBond = {
        id: 'formation-balanced-triangle',
        name: 'Triangolo Perfetto',
        kind: 'element_formation',
        shortTag: '+8% ATT/DIF · +1 Sfera',
        summary: 'Caos + Brezza + Estro in squadra: +8% ATT, +8% DIF e +1 Sfera Ultima iniziale.',
        members: cleaned,
        modifiers: { atkPct: 0.08, defPct: 0.08, startingUltOrbs: 1 },
      };
      activeBonds.push(triBond);
      addModifiers(totals, triBond.modifiers);
    } else if (uniqueElements.has('assoluto')) {
      const apexBond: ActiveSquadBond = {
        id: 'formation-apex-axis',
        name: 'Asse dell’Anomalia',
        kind: 'element_formation',
        shortTag: '+8% ATT · +10% Rottura',
        summary: 'Essenza Assoluto in formazione completa: +8% ATT e +10% Rottura Equilibrio.',
        members: cleaned,
        modifiers: { atkPct: 0.08, postureBreakPct: 0.1 },
      };
      activeBonds.push(apexBond);
      addModifiers(totals, apexBond.modifiers);
    }
  }

  // Layer 3: Coppie collegate per Attacco Legato (Tag-Assist)
  const linkedPairs: [string, string][] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    for (let j = i + 1; j < cleaned.length; j += 1) {
      const bonus = getTagAssistBonus(cleaned[i], cleaned[j]);
      if (bonus.isLinked) {
        linkedPairs.push([cleaned[i], cleaned[j]]);
      }
    }
  }

  // Limiti di sicurezza per evitare snowball eccessivi
  totals.startingUltOrbs = Math.min(3, totals.startingUltOrbs);
  totals.startingRank2Cards = Math.min(2, totals.startingRank2Cards);

  return {
    squadNames: cleaned,
    leaderAura,
    activeBonds,
    totals,
    linkedPairs,
  };
}
