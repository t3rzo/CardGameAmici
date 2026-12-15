import type { PassiveDescription } from './data/passives';
import type { RosterPassive, RosterRule } from './data/roster-passives';

export type PassiveDensity = 'standard' | 'compact' | 'dense';

export type PassiveTone =
  | 'ember'
  | 'gold'
  | 'emerald'
  | 'aqua'
  | 'azure'
  | 'amethyst'
  | 'rose';

export interface PassiveVisualMeta {
  tone: PassiveTone;
  category: string;
}

export type PassiveTokenKind = 'plain' | 'num' | 'stat' | 'key';

export interface PassiveToken {
  text: string;
  kind: PassiveTokenKind;
}

/** Adaptive density tiers so 1-2 passives breathe while 3-4 and 5+ scale smoothly. */
export function passiveDensity(count: number): PassiveDensity {
  if (count >= 5) return 'dense';
  if (count >= 3) return 'compact';
  return 'standard';
}

const SIGNATURE_META: Readonly<Record<string, PassiveVisualMeta>> = {
  'il-terzo': { tone: 'ember', category: 'Impatto' },
  fondatore: { tone: 'azure', category: 'Sopravvivenza' },
  'super-saiyan-3': { tone: 'gold', category: 'Trasformazione' },
  'leggera-brezza-amichevole': { tone: 'emerald', category: 'Recupero' },
  'compiti-da-svolgere': { tone: 'gold', category: 'Crescita' },
  rimpatriata: { tone: 'emerald', category: 'Recupero' },
  'combinazione-inaspettata': { tone: 'rose', category: 'Rischio' },
  'popolano-di-casoria': { tone: 'gold', category: 'Ritmo ATK' },
  'rinforzi-canini': { tone: 'rose', category: 'Assalto' },
  fortuna: { tone: 'aqua', category: 'Statistica' },
  'volonta-ludopatica': { tone: 'emerald', category: 'Crescita' },
  'scommettitore-nato': { tone: 'azure', category: 'Dado' },
  'sindrome-giocatore': { tone: 'amethyst', category: 'Dominio' },
  'ultima-puntata': { tone: 'gold', category: 'Jolly' },
  'pasta-e-piselli': { tone: 'gold', category: 'Preparazione' },
  'ira-del-murcia': { tone: 'ember', category: 'Trasformazione' },
};

const ROSTER_RULE_META: Readonly<Record<RosterRule['kind'], PassiveVisualMeta>> = {
  strike: { tone: 'ember', category: 'Impatto' },
  growth: { tone: 'gold', category: 'Crescita' },
  heal: { tone: 'emerald', category: 'Recupero' },
  drain: { tone: 'aqua', category: 'Drenaggio' },
  ward: { tone: 'azure', category: 'Protezione' },
  reflect: { tone: 'amethyst', category: 'Contrattacco' },
  cooking: { tone: 'gold', category: 'Preparazione' },
  rage: { tone: 'ember', category: 'Trasformazione' },
};

function isRosterPassive(passive: PassiveDescription): passive is RosterPassive {
  return 'rule' in passive && typeof (passive as RosterPassive).rule?.kind === 'string';
}

/** Maps each passive to a high-contrast semantic accent tone and concise Italian role label. */
export function passiveVisualMeta(passive: PassiveDescription): PassiveVisualMeta {
  if (Object.hasOwn(SIGNATURE_META, passive.id)) {
    return SIGNATURE_META[passive.id];
  }
  if (isRosterPassive(passive)) {
    return ROSTER_RULE_META[passive.rule.kind];
  }
  if (passive.kind === 'transformation') return { tone: 'gold', category: 'Trasformazione' };
  if (passive.kind === 'stat') return { tone: 'aqua', category: 'Statistica' };
  const sample = `${passive.name} ${passive.effect}`;
  if (/riflett/i.test(sample)) return { tone: 'amethyst', category: 'Contrattacco' };
  if (/riduce|protez|difesa|DEF\b/i.test(sample)) return { tone: 'azure', category: 'Protezione' };
  if (/recupera|cura|REGEN/i.test(sample)) return { tone: 'emerald', category: 'Recupero' };
  if (/caric|cumul/i.test(sample)) return { tone: 'gold', category: 'Crescita' };
  return { tone: 'ember', category: 'Impatto' };
}

const S = '(?<![A-Za-zÀ-ÖØ-öø-ÿ0-9_])';
const E = '(?![A-Za-zÀ-ÖØ-öø-ÿ0-9_])';

const NUM_PARTS = [
  // Stat + signed/threshold value, e.g. "ATK +30%", "DEF −5%", "Fortuna ≥60%", "attacco +66%", "ATK avversario −10%"
  `${S}(?:ATK\\/DEF|ATK|ATT|DEF|DIF|SPD|VEL|CRIT|HP|Ki|Fortuna|attacco|difesa|velocità)(?:\\s+avversario)?\\s*[+\\-−≥≤]\\s*\\d+(?:[.,]\\d+)?%?`,
  // Caps with explicit amounts, e.g. "massimo 15 HP", "massimo 3 cariche", "fino al 10%"
  `${S}(?:massimo|fino\\s+a(?:l)?)\\s+\\d+(?:[.,]\\d+)?(?:%|\\s*(?:HP|caric(?:a|he)|turn[oi]))?${E}`,
  // Number + gameplay unit, e.g. "1 HP", "15 HP", "5 secondi", "450 ms", "3 cariche"
  `${S}\\d+(?:[.,]\\d+)?\\s*(?:HP|turn[oi]|second[oi]|ms|caric(?:a|he)|colp[oi]|rull[oi])${E}`,
  // Spelled-out gameplay counts + units, e.g. "tre attacchi normali", "Ogni terzo attacco", "due suoi turni", "tre turni nemici", "primi tre attacchi"
  `${S}(?:ogni\\s+(?:terzo|secondo|quarto|\\d+)|primi\\s+(?:due|tre|\\d+)|un[ao]?|due|tre|quattro|cinque)\\s+(?:attacc(?:o|hi)(?:\\s+normal[ie]|\\s+nemici)?|suoi\\s+turn[oi]|turn[oi](?:\\s+nemici|\\s+del\\s+nemico|\\s+successivi)?|colp[oi](?:\\s+jackpot)?|azion[ei]|dad[oi]\\s+negativi|caric(?:a|he))${E}`,
  // Percentages, ratios, odds, multipliers, slot range, e.g. "+50%", "33%", "0/2", "1 su 6", "0–9", "x2", "0,49 ×"
  `(?:[+\\-−≥≤]?\\d+(?:[.,]\\d+)?%|${S}\\d+\\/\\d+${E}|${S}\\d+\\s+su\\s+\\d+${E}|${S}0[–-]9${E}|${S}[×x]\\s*\\d+(?:[.,]\\d+)?${E}|${S}\\d+(?:[.,]\\d+)?\\s*[×x](?![A-Za-zÀ-ÖØ-öø-ÿ0-9_]))`,
  // Dice face callouts "1:", "2:", ..., "6:"
  `${S}[1-6]:`,
];

const STAT_PARTS = [
  `${S}(?:HP\\s+massimi|ATK\\/DEF|colp[oi]\\s+critic[oi]|critic[oi]|HP|ATK|ATT|DEF|DIF|SPD|VEL|CRIT|REGEN|Fortuna|Scudo|Ki|Febbre)${E}`,
];

const KEY_PARTS = [
  `${S}(?:una\\s+sola\\s+volta\\s+per\\s+scontro|una\\s+volta\\s+per\\s+(?:scontro|turno)|strettamente\\s+sotto|senza\\s+limite|senza\\s+accumulo|colpo\\s+letale|danni\\s+letali|doppio\\s+KO|sconfitta\\s+irrecuperabile|fine\\s+(?:dello\\s+)?scontro|inizio\\s+del\\s+turno(?:\\s+successivo)?|jackpot\\s+speciale|jackpot|dominio|sanguinamento|Rapidità|autodanno|confusione|Risveglio|Testa|Croce|tris|coppia)${E}`,
];

const PASSIVE_TOKEN_RE = new RegExp(
  `(${NUM_PARTS.join('|')})|(${STAT_PARTS.join('|')})|(${KEY_PARTS.join('|')})`,
  'gi',
);

/**
 * Pure, safe tokenizer for passive rules and synergy descriptions.
 * Never mutates text content; concatenating all returned tokens reproduces the exact input.
 */
export function tokenizePassiveText(text: string): PassiveToken[] {
  if (!text) return [];
  const tokens: PassiveToken[] = [];
  let cursor = 0;
  PASSIVE_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = PASSIVE_TOKEN_RE.exec(text)) !== null) {
    const start = match.index;
    const raw = match[0];
    if (!raw) {
      PASSIVE_TOKEN_RE.lastIndex += 1;
      continue;
    }
    if (start > cursor) {
      tokens.push({ text: text.slice(cursor, start), kind: 'plain' });
    }
    const kind: PassiveTokenKind = match[1] ? 'num' : match[2] ? 'stat' : 'key';
    tokens.push({ text: raw, kind });
    cursor = start + raw.length;
  }

  if (cursor < text.length) {
    tokens.push({ text: text.slice(cursor), kind: 'plain' });
  }
  return tokens;
}
