import type { Rarity } from '../rarity';

export const BOSS_CHANCE = 0.05;

export interface ZoneRewards {
  bossXpBonus: number;
  bossFfBonus: number;
  equipmentChance: number;
  bossEquipmentChance: number;
  rarities: readonly { rarity: Rarity; weight: number }[];
}

export interface Zone {
  id: string;
  nome: string;
  livelloMin: number;
  descrizione: string;
  enemyPool: readonly string[];
  /** Nome canonico del boss di questa zona; escluso dalla selezione dei normali. */
  boss?: string;
  ffRewardMultiplier: number;
  rewards?: ZoneRewards;
}

export const ZONES: readonly Zone[] = [
  {
    id: 'foresta',
    nome: 'Foresta di Marzabot',
    livelloMin: 1,
    descrizione: 'Una foresta luminosa dove i semi parlano e le carte crescono.',
    enemyPool: ['Mario Postongino', 'Matteo Iazzetta'],
    boss: 'Matteo Iazzetta',
    ffRewardMultiplier: 1.0,
    rewards: { bossXpBonus: 25, bossFfBonus: 10, equipmentChance: .12, bossEquipmentChance: .30,
      rarities: [{ rarity: 'comune', weight: 60 }, { rarity: 'non-comune', weight: 25 }, { rarity: 'raro', weight: 15 }] },
  },
  {
    id: 'città',
    nome: 'Città di Napoli',
    livelloMin: 5,
    descrizione: 'Strade strette, caffè forti e mercenari senza scrupoli.',
    enemyPool: ['Matteo Iazzetta', 'Cesarini Shadow'],
    boss: 'Cesarini Shadow',
    ffRewardMultiplier: 1.5,
    rewards: { bossXpBonus: 60, bossFfBonus: 20, equipmentChance: .18, bossEquipmentChance: .45,
      rarities: [{ rarity: 'epico', weight: 70 }, { rarity: 'leggendario', weight: 30 }] },
  },
  {
    id: 'torre',
    nome: 'Torre del Cazzeggio',
    livelloMin: 8,
    descrizione: 'La cima della torre custodisce i segreti più antichi del gruppo.',
    enemyPool: ['Bruno il Pinguino', 'Umberto il Dio'],
    boss: 'Stepan il Guerriero',
    ffRewardMultiplier: 2.0,
    rewards: { bossXpBonus: 180, bossFfBonus: 60, equipmentChance: .25, bossEquipmentChance: .60,
      rarities: [{ rarity: 'mitico', weight: 90 }, { rarity: 'segreto', weight: 10 }] },
  },
  {
    id: 'lungomare',
    nome: 'Lungomare del Parthenopeo',
    livelloMin: 12,
    descrizione: 'Sul lungomare azzurro, veterani da 650–850 HP difendono Stepan Il Parthenopeo: 1.400 HP e ricompense potenziate.',
    enemyPool: ['Cesarini Shadow', 'Stepan il Guerriero'],
    boss: 'Stepan Il Parthenopeo',
    ffRewardMultiplier: 2.5,
    rewards: { bossXpBonus: 260, bossFfBonus: 95, equipmentChance: .30, bossEquipmentChance: .70,
      rarities: [{ rarity: 'mitico', weight: 80 }, { rarity: 'segreto', weight: 20 }] },
  },
  {
    id: 'trono',
    nome: 'Trono dell’Ammiraglio',
    livelloMin: 16,
    descrizione: 'Una sfida di resistenza: guardie da 1.000–1.200 HP e Pinguino (Posa Akainu), sul suo trono con 1.650 HP e bottino supremo.',
    enemyPool: ['Bruno il Pinguino', 'Umberto il Dio'],
    boss: 'Pinguino (Posa Akainu)',
    ffRewardMultiplier: 3.0,
    rewards: { bossXpBonus: 360, bossFfBonus: 140, equipmentChance: .35, bossEquipmentChance: .80,
      rarities: [{ rarity: 'mitico', weight: 65 }, { rarity: 'segreto', weight: 35 }] },
  },
];

/** Separata dalla progressione: nessun premio, boss o sblocco successivo. */
export const TRAINING_ZONE: Zone = {
  id: 'prova',
  nome: 'Combattimento di prova',
  livelloMin: 1,
  descrizione: 'Prova le tue carte contro un avversario da 100.000 HP. Nessuna ricompensa, nessuna perdita di XP e nessun progresso nelle giornaliere.',
  enemyPool: [],
  ffRewardMultiplier: 0,
};

export const BATTLE_ZONES: readonly Zone[] = [...ZONES, TRAINING_ZONE];
