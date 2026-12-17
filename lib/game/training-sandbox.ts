import { ROSTER_PASSIVES, type RosterPassive } from '../data/roster-passives';

export type TrainingDummyMode = 'stand' | 'attack';

export type TrainingDamagePreset =
  | 'normal'
  | '1hp'
  | '10pct'
  | '20pct'
  | '35pct'
  | '50pct'
  | '70pct'
  | 'lethal';

export interface TrainingSandboxConfig {
  dummyMode: TrainingDummyMode;
  damagePreset: TrainingDamagePreset;
  surviveAtOneHp: boolean;
  dummyTelegraph?: boolean;
}

export const DEFAULT_TRAINING_SANDBOX_CONFIG: TrainingSandboxConfig = {
  dummyMode: 'attack',
  damagePreset: 'normal',
  surviveAtOneHp: false,
  dummyTelegraph: false,
};

export interface TrainingDamageOption {
  id: TrainingDamagePreset;
  label: string;
  pct?: number;
}

export const TRAINING_DAMAGE_OPTIONS: readonly TrainingDamageOption[] = [
  { id: 'normal', label: 'Normale' },
  { id: '1hp', label: '1 HP' },
  { id: '10pct', label: '10% HP', pct: 0.1 },
  { id: '20pct', label: '20% HP', pct: 0.2 },
  { id: '35pct', label: '35% HP', pct: 0.35 },
  { id: '50pct', label: '50% HP', pct: 0.5 },
  { id: '70pct', label: '70% HP', pct: 0.7 },
  { id: 'lethal', label: 'Letale (KO)' },
];

export function isFixedTrainingDamage(preset: TrainingDamagePreset): boolean {
  return preset !== 'normal';
}

export function computeTrainingDummyDamage(
  preset: TrainingDamagePreset,
  ctx: { normalDamage: number; playerHp: number; playerMaxHp: number },
): number {
  const maxHp = Math.max(1, Math.floor(ctx.playerMaxHp));
  const curHp = Math.max(0, Math.floor(ctx.playerHp));
  switch (preset) {
    case 'normal':
      return Math.max(0, Math.floor(ctx.normalDamage));
    case '1hp':
      return 1;
    case '10pct':
      return Math.max(1, Math.floor(maxHp * 0.1));
    case '20pct':
      return Math.max(1, Math.floor(maxHp * 0.2));
    case '35pct':
      return Math.max(1, Math.floor(maxHp * 0.35));
    case '50pct':
      return Math.max(1, Math.floor(maxHp * 0.5));
    case '70pct':
      return Math.max(1, Math.floor(maxHp * 0.7));
    case 'lethal':
      return Math.max(curHp, maxHp) + 999;
  }
}

export interface TrainingActionButton {
  id: string;
  label: string;
  detail: string;
  tone: 'passive' | 'transform' | 'form' | 'danger';
}

function rosterPassiveHint(p: RosterPassive): { detail: string; tone: TrainingActionButton['tone'] } {
  switch (p.rule.kind) {
    case 'strike':
      return { detail: `Prepara e lancia +${Math.round(p.rule.bonus * 100)}% danni`, tone: 'passive' };
    case 'growth':
      return { detail: `Attiva carica ATK +${Math.round(p.rule.attack * 100)}%`, tone: 'passive' };
    case 'drain':
      return { detail: `Prepara e lancia assorbimento HP`, tone: 'passive' };
    case 'ward':
      return { detail: `Subisci colpo e attiva riduzione −${Math.round(p.rule.reduction * 100)}%`, tone: 'passive' };
    case 'reflect':
      return { detail: `Subisci colpo e attiva riflesso ${Math.round(p.rule.pct * 100)}%`, tone: 'passive' };
    case 'heal':
      return { detail: `Scendi sotto ${Math.round(p.rule.below * 100)}% HP e attiva cura`, tone: 'transform' };
    case 'cooking':
      return { detail: `Completa preparazione (+40% HP / Buff)`, tone: 'passive' };
    case 'rage':
      return { detail: `Lancia pentola → Fase Rage`, tone: 'transform' };
  }
}

export function characterSandboxActions(cardName: string): readonly TrainingActionButton[] {
  if (cardName === 'Michele Castaldo') {
    return [
      { id: 'michele-prime-third', label: 'Carica "Il Terzo" (2/3)', detail: 'Il prossimo attacco lancia il raggio', tone: 'passive' },
      { id: 'michele-fire-third', label: 'Prova "Il Terzo" subito', detail: 'Esegue subito l’attacco raggio +33%', tone: 'passive' },
      { id: 'michele-founder', label: 'Prova "Fondatore" (1 HP)', detail: 'Colpo letale → resiste a 1 HP → Risveglio', tone: 'transform' },
      { id: 'michele-transform', label: 'Prova Trasformazione (Risveglio)', detail: 'Avvia la sequenza completa Risveglio', tone: 'transform' },
      { id: 'michele-toggle-form', label: 'Cambia Forma: Base ↔ Risveglio', detail: 'Passa subito tra Base e Risveglio', tone: 'form' },
    ];
  }
  if (cardName === 'Marco Manna') {
    return [
      { id: 'marco-pasta-buff', label: 'Pasta e Piselli pronta', detail: 'Cura +40% HP · ATK +70% / DIF +40%', tone: 'passive' },
      { id: 'marco-ira', label: 'Prova "Ira del Murcia"', detail: 'Sequenza completa: pentola vuota → lancio → Rage', tone: 'transform' },
      { id: 'marco-toggle-form', label: 'Cambia Forma: Pasta ↔ Rage', detail: 'Passa subito tra Fase 1 (Pentola) e Fase 2 (Rage)', tone: 'form' },
    ];
  }
  if (cardName === 'Antonio Marino') {
    return [
      { id: 'antonio-popolano', label: 'Alterna "Popolano"', detail: 'Alterna bonus attacco +15% / +30%', tone: 'passive' },
      { id: 'antonio-canine-entry', label: 'Prova "Rinforzi Canini"', detail: 'Entrata animata del cane + Rapidità', tone: 'transform' },
      { id: 'antonio-canine-attack', label: 'Attacco Rinforzato (Cane)', detail: 'Attacco con cane + Sanguinamento 3 turni', tone: 'passive' },
      { id: 'antonio-toggle-canine', label: 'Attiva / Disattiva Cane', detail: 'Alterna subito lo stato Rinforzi Canini', tone: 'form' },
    ];
  }
  if (cardName === 'Ugo e Cesarini') {
    return [
      { id: 'ugo-open-domain', label: 'Prova Apertura Dominio', detail: 'Animazione Domain Expansion + arena dominio', tone: 'transform' },
      { id: 'ugo-slot-jackpot', label: 'Prova Slot: JACKPOT (7-7-7)', detail: 'Rulli 7-7-7 → celebrazione Jackpot + musica', tone: 'transform' },
      { id: 'ugo-slot-pair', label: 'Prova Slot: Coppia', detail: 'Rulli coppia → posa successo', tone: 'passive' },
      { id: 'ugo-slot-miss', label: 'Prova Slot: Mancato', detail: 'Rulli mancati → posa fallimento', tone: 'passive' },
      { id: 'ugo-ultima-heads', label: 'Ultima Puntata: Testa', detail: 'Moneta Testa → Jackpot immediato', tone: 'transform' },
      { id: 'ugo-ultima-tails', label: 'Ultima Puntata: Croce', detail: 'Moneta Croce → malus maledizione', tone: 'passive' },
      { id: 'ugo-luck-max', label: 'Fortuna 100% + Carica 2/2', detail: 'Porta subito Fortuna al 100% e carica piena', tone: 'form' },
      { id: 'ugo-death', label: 'Prova Scadenza Mortale (KO)', detail: 'Riproduce il KO di Ultima Puntata', tone: 'danger' },
    ];
  }
  if (cardName === 'Michele e Bruno') {
    return [
      { id: 'duo-complete-tasks', label: 'Completa "Compiti" (3/3)', detail: 'Attiva bonus permanente ATK/DIF +20%', tone: 'passive' },
      { id: 'duo-queue-breeze', label: 'Prova "Brezza Amichevole"', detail: 'Attiva la cura di recupero passiva', tone: 'passive' },
      { id: 'duo-next-partner', label: 'Attacca (alterna Michele / Bruno)', detail: 'Esegue l’attacco del compagno successivo', tone: 'form' },
    ];
  }
  if (cardName === 'Stepan e Cesarini') {
    return [
      { id: 'stepan-reset-combo', label: 'Reset "Combinazione" (0/3)', detail: 'Ricarica i 3 colpi +50% con confusione', tone: 'passive' },
      { id: 'stepan-rimpatriata', label: 'Prova "Rimpatriata"', detail: 'Subisci colpo e attiva cura +30% HP', tone: 'transform' },
    ];
  }
  const rosterKit = ROSTER_PASSIVES[cardName];
  if (rosterKit?.length) {
    return rosterKit.map((p, idx) => {
      const hint = rosterPassiveHint(p);
      return {
        id: `roster-passive:${idx}`,
        label: `Prova "${p.name}"`,
        detail: hint.detail,
        tone: hint.tone,
      };
    });
  }
  return [];
}
