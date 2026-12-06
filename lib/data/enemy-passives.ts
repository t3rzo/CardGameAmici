/** Passive e intenzioni cicliche telegrafate per tutti i nemici e boss. */

export type EnemyPassiveKind =
  | 'surge-cycle'
  | 'crit-odd'
  | 'reflect-even'
  | 'polar-shell'
  | 'low-hp-fury'
  | 'divine-regen'
  | 'magma-burn';

export interface EnemyPassiveDef {
  id: string;
  nome: string;
  kind: EnemyPassiveKind;
  desc: string;
  /** Ogni quanti turni si attiva (se ciclica). */
  cycle?: number;
  /** Frazione decimale di effetto (es. 0.25 = 25%). */
  value: number;
}

export interface EnemyIntent {
  label: string;
  detail: string;
  tone: 'normal' | 'warning' | 'guard' | 'heal';
}

export const ENEMY_PASSIVES: Readonly<Record<string, readonly EnemyPassiveDef[]>> = {
  'Mario Postongino': [
    { id: 'mario-charge', nome: 'Carica Contadina', kind: 'surge-cycle', cycle: 3, value: 0.25, desc: 'Ogni 3° attacco nemico infligge +25% danni.' },
  ],
  'Matteo Iazzetta': [
    { id: 'matteo-crit', nome: 'Scatto Rapido', kind: 'crit-odd', cycle: 2, value: 0.2, desc: 'Nei turni dispari ottiene +20% probabilità di critico.' },
  ],
  'Cesarini Shadow': [
    { id: 'shadow-reflect', nome: 'Ombra Reattiva', kind: 'reflect-even', cycle: 2, value: 0.12, desc: 'Nei turni pari riflette il 12% del danno subito.' },
  ],
  'Bruno il Pinguino': [
    { id: 'bruno-shell', nome: 'Guscio Polare', kind: 'polar-shell', value: 0.15, desc: 'Finché resta sopra il 50% HP, subisce −15% danni.' },
  ],
  'Stepan il Guerriero': [
    { id: 'stepan-fury', nome: 'Furia del Guerriero', kind: 'low-hp-fury', value: 0.2, desc: 'Sotto il 50% HP infligge +20% danni.' },
  ],
  'Umberto il Dio': [
    { id: 'umberto-regen', nome: 'Aura Divina', kind: 'divine-regen', cycle: 3, value: 0.06, desc: 'Ogni 3° turno recupera il 6% degli HP massimi.' },
  ],
  'Stepan Il Parthenopeo': [
    { id: 'parthenopeo-wave', nome: 'Onda del Golfo', kind: 'surge-cycle', cycle: 3, value: 0.3, desc: 'Ogni 3° attacco infligge +30% danni.' },
    { id: 'parthenopeo-pride', nome: 'Orgoglio Partenopeo', kind: 'polar-shell', value: 0.12, desc: 'Sopra il 50% HP riduce i danni subiti del 12%.' },
  ],
  'Pinguino (Posa Akainu)': [
    { id: 'akainu-magma', nome: 'Pugno di Magma', kind: 'magma-burn', cycle: 2, value: 0.04, desc: 'Ogni 2° attacco brucia il 4% degli HP massimi del giocatore.' },
    { id: 'akainu-throne', nome: 'Trono Inamovibile', kind: 'polar-shell', value: 0.14, desc: 'Sopra il 50% HP riduce i danni subiti del 14%.' },
  ],
};

export function enemyPassivesFor(enemyName: string): readonly EnemyPassiveDef[] {
  return ENEMY_PASSIVES[enemyName] ?? [];
}

/** Intenzione ciclica telegrafata prima del turno nemico (per scouting e HUD). */
export function enemyIntentForTurn(enemyName: string, nextEnemyTurn: number, enemyHp: number, enemyMaxHp: number): EnemyIntent {
  const passives = enemyPassivesFor(enemyName);
  const turn = Math.max(1, nextEnemyTurn);
  for (const passive of passives) {
    if (passive.kind === 'surge-cycle' && passive.cycle && turn % passive.cycle === 0) {
      return {
        label: `${passive.nome} pronta`,
        detail: `Prossimo attacco potenziato (+${Math.round(passive.value * 100)}% danni).`,
        tone: 'warning',
      };
    }
    if (passive.kind === 'magma-burn' && passive.cycle && turn % passive.cycle === 0) {
      return {
        label: `${passive.nome} pronta`,
        detail: `Prossimo colpo infligge ustione (${Math.round(passive.value * 100)}% HP max).`,
        tone: 'warning',
      };
    }
    if (passive.kind === 'divine-regen' && passive.cycle && turn % passive.cycle === 0) {
      return {
        label: `${passive.nome} in arrivo`,
        detail: `Si curerà del ${Math.round(passive.value * 100)}% HP max.`,
        tone: 'heal',
      };
    }
    if (passive.kind === 'low-hp-fury' && enemyHp <= enemyMaxHp * 0.5) {
      return {
        label: `${passive.nome} attiva`,
        detail: `Attacchi potenziati del +${Math.round(passive.value * 100)}%.`,
        tone: 'warning',
      };
    }
    if (passive.kind === 'reflect-even' && turn % 2 === 0) {
      return {
        label: `${passive.nome} attiva`,
        detail: `Riflette il ${Math.round(passive.value * 100)}% del prossimo danno ricevuto.`,
        tone: 'guard',
      };
    }
    if (passive.kind === 'crit-odd' && turn % 2 === 1) {
      return {
        label: `${passive.nome} attiva`,
        detail: `+${Math.round(passive.value * 100)}% probabilità di critico sul prossimo attacco.`,
        tone: 'warning',
      };
    }
  }
  return {
    label: 'Attacco diretto',
    detail: 'Colpo standard sul prossimo turno nemico.',
    tone: 'normal',
  };
}
