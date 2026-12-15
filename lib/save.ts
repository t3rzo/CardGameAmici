/**
 * Salvataggio canonico (schema v1, vedi docs/data-schema.md).
 * Modulo puro: niente localStorage, niente Date.now(), così è testabile in isolamento.
 */

export const SAVE_VERSION = 1;
export const WELCOME_BONUS = 100;
export const FIGHTER_NAME_COOLDOWN_MS = 5 * 60 * 1000;
export const FIGHTER_NAME_MIN_LEN = 2;
export const FIGHTER_NAME_MAX_LEN = 20;
export const THEMES = ['default', 'dark', 'light'] as const;
export type Theme = (typeof THEMES)[number];

export function sanitizeFighterName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, FIGHTER_NAME_MAX_LEN);
}

export interface CollectionEntryV1 {
  collectedAt: number;
  level: number;
  xp: number;
}

export interface CardMetaV1 {
  /** Copie accumulate da evocazioni duplicate (default implicito: 1). */
  copies: number;
  /** Grado cosmetico di Maestria/Prestigio (nessun bonus statistico PvP). */
  prestige?: number;
  /** Identificativo univoco di istanza per scambi/aste futuri. */
  instanceId?: string;
  /** True se la carta è vincolata all'account (es. starter/milestone) e non scambiabile. */
  bound?: boolean;
}

export interface EquipmentSlotsV1 {
  weapon?: string;
  armor?: string;
  accessory?: string;
}

export interface DailyProgress {
  wins: number;
  pulls: number;
  cards: number;
}

export interface PityCountersV1 {
  epicOrHigher: number;
  mythicOrHigher: number;
}

export interface DailyChallengeRecordV1 {
  completed: boolean;
  turns: number;
  score: number;
}

export interface GameSaveV1 {
  version: 1;
  updatedAt: number;
  player: { level: number; xp: number };
  currency: { fragments: number };
  collection: Record<string, CollectionEntryV1>;
  equipment: Record<string, EquipmentSlotsV1>;
  inventory: { potions: number; items: string[] };
  /** Premi giornalieri già riscossi; i flag preesistenti restano vincolanti. */
  dailyTasks: Record<string, Record<string, true>>;
  /** Opzionale per leggere senza migrazioni i salvataggi v1 preesistenti. */
  dailyProgress?: Record<string, DailyProgress>;
  /** Polvere di Risonanza ottenuta dai duplicati (opzionale per retrocompatibilità v1). */
  resonanceDust?: number;
  /** Metadati duplicati/prestigio/istanze per carta, separati da collection per retrocompatibilità v1. */
  cardMeta?: Record<string, CardMetaV1>;
  /** Contatori di pietà trasparenti (opzionale per retrocompatibilità v1). */
  pity?: PityCountersV1;
  /** Traguardi collezione già riscossi (opzionale per retrocompatibilità v1). */
  claimedMilestones?: string[];
  /** Esiti della Sfida del Giorno con seed deterministico. */
  dailyChallenge?: Record<string, DailyChallengeRecordV1>;
  /** Formazione salvata Squadra da 3. */
  squad?: string[];
  /** Nome combattente salvato nel profilo locale (modificabile ogni 5 minuti). */
  fighterName?: string;
  /** Timestamp (ms) dell'ultima modifica del nome combattente. */
  fighterNameChangedAt?: number;
  flags: { welcomeBonusGranted: boolean };
  settings: { theme: Theme };
}

export type ParseResult =
  | { status: 'missing'; save: GameSaveV1 }
  | { status: 'ok'; save: GameSaveV1; issues: string[] }
  | { status: 'corrupt'; save: GameSaveV1; raw: string; reason: string }
  | { status: 'unsupported'; raw: string; version: unknown };

const EQUIP_SLOTS = ['weapon', 'armor', 'accessory'] as const;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultSave(now: number): GameSaveV1 {
  return {
    version: SAVE_VERSION,
    updatedAt: now,
    player: { level: 1, xp: 0 },
    currency: { fragments: 0 },
    collection: {},
    equipment: {},
    inventory: { potions: 0, items: [] },
    dailyTasks: {},
    flags: { welcomeBonusGranted: false },
    settings: { theme: 'default' },
  };
}

/** Nuovo salvataggio con bonus di benvenuto: valuta e flag nella stessa scrittura, quindi non duplicabile. */
export function newGameSave(now: number): GameSaveV1 {
  const save = defaultSave(now);
  save.currency.fragments = WELCOME_BONUS;
  save.flags.welcomeBonusGranted = true;
  return save;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Campo intero >= min. Assente: default silenzioso. Presente ma non valido: default e segnalazione. */
function intField(obj: Record<string, unknown>, key: string, min: number, fallback: number, path: string, issues: string[]): number {
  const v = obj[key];
  if (v === undefined) return fallback;
  if (typeof v === 'number' && Number.isSafeInteger(v) && v >= min) return v;
  issues.push(`${path}.${key}: valore non valido, uso ${fallback}`);
  return fallback;
}

/** Sezione oggetto. Assente: vuota. Presente ma non oggetto: vuota e segnalazione. */
function section(parent: Record<string, unknown>, key: string, issues: string[]): Record<string, unknown> {
  const v = parent[key];
  if (v === undefined) return {};
  if (isRecord(v)) return v;
  issues.push(`${key}: non è un oggetto, uso i valori predefiniti`);
  return {};
}

function repairCollection(raw: Record<string, unknown>, now: number, issues: string[]): Record<string, CollectionEntryV1> {
  // fromEntries crea proprietà proprie: una chiave "__proto__" nel JSON non può alterare il prototipo.
  return Object.fromEntries(
    Object.entries(raw).map(([name, entry]): [string, CollectionEntryV1] => {
      const path = `collection["${name}"]`;
      if (!isRecord(entry)) {
        issues.push(`${path}: voce non valida, ripristinata (la carta resta posseduta)`);
        return [name, { collectedAt: now, level: 1, xp: 0 }];
      }
      const at = entry.collectedAt;
      let collectedAt = now;
      if (typeof at === 'number' && Number.isFinite(at)) collectedAt = at;
      else if (at !== undefined) issues.push(`${path}.collectedAt: valore non valido, uso la data attuale`);
      return [
        name,
        {
          collectedAt,
          level: intField(entry, 'level', 1, 1, path, issues),
          xp: intField(entry, 'xp', 0, 0, path, issues),
        },
      ];
    }),
  );
}

function repairEquipment(raw: Record<string, unknown>, issues: string[]): Record<string, EquipmentSlotsV1> {
  return Object.fromEntries(
    Object.entries(raw).map(([card, slots]): [string, EquipmentSlotsV1] => {
      if (!isRecord(slots)) {
        issues.push(`equipment["${card}"]: voce non valida, svuotata`);
        return [card, {}];
      }
      const out: EquipmentSlotsV1 = {};
      for (const slot of EQUIP_SLOTS) {
        const v = slots[slot];
        if (v === undefined) continue;
        if (typeof v === 'string' && v !== '') out[slot] = v;
        else issues.push(`equipment["${card}"].${slot}: valore non valido, slot svuotato`);
      }
      return [card, out];
    }),
  );
}

function repairDailyProgress(raw: Record<string, unknown>, issues: string[]): Record<string, DailyProgress> {
  return Object.fromEntries(Object.entries(raw).flatMap(([date, value]) => {
    if (!ISO_DATE.test(date) || !isRecord(value)) {
      issues.push(`dailyProgress["${date}"]: voce non valida, scartata`);
      return [];
    }
    return [[date, {
      wins: intField(value, 'wins', 0, 0, `dailyProgress.${date}`, issues),
      pulls: intField(value, 'pulls', 0, 0, `dailyProgress.${date}`, issues),
      cards: intField(value, 'cards', 0, 0, `dailyProgress.${date}`, issues),
    }]];
  }));
}

function repairDailyTasks(raw: Record<string, unknown>, issues: string[]): Record<string, Record<string, true>> {
  const out: Array<[string, Record<string, true>]> = [];
  for (const [date, tasks] of Object.entries(raw)) {
    if (!ISO_DATE.test(date) || !isRecord(tasks)) {
      issues.push(`dailyTasks["${date}"]: voce non valida, scartata`);
      continue;
    }
    out.push([date, Object.fromEntries(Object.entries(tasks).filter(([, done]) => done === true).map(([id]): [string, true] => [id, true]))]);
  }
  return Object.fromEntries(out);
}

function repairCardMeta(raw: Record<string, unknown>, issues: string[]): Record<string, CardMetaV1> {
  const out: Array<[string, CardMetaV1]> = [];
  for (const [name, entry] of Object.entries(raw)) {
    if (!name || !isRecord(entry)) {
      issues.push(`cardMeta["${name}"]: voce non valida, scartata`);
      continue;
    }
    const copies = intField(entry, 'copies', 1, 1, `cardMeta.${name}`, issues);
    let prestige: number | undefined;
    if (entry.prestige !== undefined) {
      const parsed = intField(entry, 'prestige', 0, 0, `cardMeta.${name}`, issues);
      prestige = Math.min(5, parsed);
      if (parsed > 5) issues.push(`cardMeta.${name}.prestige: limitato al massimo consentito (5)`);
    }
    const meta: CardMetaV1 = {
      copies,
      ...(prestige !== undefined ? { prestige } : {}),
      ...(typeof entry.instanceId === 'string' && entry.instanceId ? { instanceId: entry.instanceId } : {}),
      ...(typeof entry.bound === 'boolean' ? { bound: entry.bound } : {}),
    };
    out.push([name, meta]);
  }
  return Object.fromEntries(out);
}

function repairDailyChallenge(raw: Record<string, unknown>, issues: string[]): Record<string, DailyChallengeRecordV1> {
  const out: Array<[string, DailyChallengeRecordV1]> = [];
  for (const [date, entry] of Object.entries(raw)) {
    if (!ISO_DATE.test(date) || !isRecord(entry)) {
      issues.push(`dailyChallenge["${date}"]: voce non valida, scartata`);
      continue;
    }
    out.push([date, {
      completed: entry.completed === true,
      turns: intField(entry, 'turns', 0, 0, `dailyChallenge.${date}`, issues),
      score: intField(entry, 'score', 0, 0, `dailyChallenge.${date}`, issues),
    }]);
  }
  return Object.fromEntries(out);
}

function repair(input: Record<string, unknown>, now: number): { save: GameSaveV1; issues: string[] } {
  const issues: string[] = [];
  const player = section(input, 'player', issues);
  const currency = section(input, 'currency', issues);
  const inventory = section(input, 'inventory', issues);
  const flags = section(input, 'flags', issues);
  const settings = section(input, 'settings', issues);

  const collectionRaw = section(input, 'collection', issues);
  const equipmentRaw = section(input, 'equipment', issues);
  const tasksRaw = section(input, 'dailyTasks', issues);

  let items: string[] = [];
  if (Array.isArray(inventory.items)) {
    items = inventory.items.filter((i): i is string => typeof i === 'string');
    if (items.length !== inventory.items.length) issues.push('inventory.items: elementi non validi scartati');
  } else if (inventory.items !== undefined) {
    issues.push('inventory.items: non è un elenco, uso un elenco vuoto');
  }

  let welcomeBonusGranted = false;
  if (typeof flags.welcomeBonusGranted === 'boolean') welcomeBonusGranted = flags.welcomeBonusGranted;
  else if (flags.welcomeBonusGranted !== undefined) issues.push('flags.welcomeBonusGranted: valore non valido, uso false');

  let theme: Theme = 'default';
  if (THEMES.includes(settings.theme as Theme)) theme = settings.theme as Theme;
  else if (settings.theme !== undefined) issues.push('settings.theme: valore non valido, uso "default"');

  let updatedAt = now;
  if (typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt)) updatedAt = input.updatedAt;
  else if (input.updatedAt !== undefined) issues.push('updatedAt: valore non valido, uso la data attuale');

  const save: GameSaveV1 = {
    ...input, // campi sconosciuti di primo livello: conservati
    version: SAVE_VERSION,
    updatedAt,
    player: {
      level: intField(player, 'level', 1, 1, 'player', issues),
      xp: intField(player, 'xp', 0, 0, 'player', issues),
    },
    currency: { fragments: intField(currency, 'fragments', 0, 0, 'currency', issues) },
    collection: repairCollection(collectionRaw, now, issues),
    equipment: repairEquipment(equipmentRaw, issues),
    inventory: { potions: intField(inventory, 'potions', 0, 0, 'inventory', issues), items },
    dailyTasks: repairDailyTasks(tasksRaw, issues),
    ...(input.dailyProgress !== undefined ? { dailyProgress: repairDailyProgress(section(input, 'dailyProgress', issues), issues) } : {}),
    ...(input.resonanceDust !== undefined ? { resonanceDust: intField(input, 'resonanceDust', 0, 0, 'root', issues) } : {}),
    ...(input.cardMeta !== undefined ? { cardMeta: repairCardMeta(section(input, 'cardMeta', issues), issues) } : {}),
    ...(input.dailyChallenge !== undefined ? { dailyChallenge: repairDailyChallenge(section(input, 'dailyChallenge', issues), issues) } : {}),
    ...(input.pity !== undefined ? {
      pity: {
        epicOrHigher: intField(section(input, 'pity', issues), 'epicOrHigher', 0, 0, 'pity', issues),
        mythicOrHigher: intField(section(input, 'pity', issues), 'mythicOrHigher', 0, 0, 'pity', issues),
      },
    } : {}),
    ...(Array.isArray(input.claimedMilestones) ? { claimedMilestones: input.claimedMilestones.filter((m): m is string => typeof m === 'string') } : {}),
    ...(Array.isArray(input.squad) ? { squad: input.squad.filter((n): n is string => typeof n === 'string').slice(0, 3) } : {}),
    ...(typeof input.fighterName === 'string' && sanitizeFighterName(input.fighterName).length >= FIGHTER_NAME_MIN_LEN
      ? { fighterName: sanitizeFighterName(input.fighterName) }
      : {}),
    ...(typeof input.fighterNameChangedAt === 'number' && Number.isFinite(input.fighterNameChangedAt) && input.fighterNameChangedAt >= 0
      ? { fighterNameChangedAt: Math.floor(input.fighterNameChangedAt) }
      : {}),
    flags: { welcomeBonusGranted },
    settings: { theme },
  };
  return { save, issues };
}

export function parseSave(raw: string | null, now: number): ParseResult {
  if (raw === null) return { status: 'missing', save: defaultSave(now) };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'JSON non valido';
    return { status: 'corrupt', save: defaultSave(now), raw, reason: `JSON non valido: ${reason}` };
  }
  if (!isRecord(parsed)) {
    return { status: 'corrupt', save: defaultSave(now), raw, reason: 'il contenuto non è un oggetto' };
  }
  if (parsed.version !== SAVE_VERSION) {
    return { status: 'unsupported', raw, version: parsed.version };
  }
  const { save, issues } = repair(parsed, now);
  return { status: 'ok', save, issues };
}

export function serializeSave(save: GameSaveV1, now: number): string {
  return JSON.stringify({ ...save, updatedAt: now });
}
