export interface Zone {
  id: string;
  nome: string;
  livelloMin: number;
  descrizione: string;
  enemyPool: readonly string[];
  /** Nome canonico del boss di questa zona; escluso dalla selezione dei normali. */
  boss?: string;
  ffRewardMultiplier: number;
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
  },
  {
    id: 'città',
    nome: 'Città di Napoli',
    livelloMin: 5,
    descrizione: 'Strade strette, caffè forti e mercenari senza scrupoli.',
    enemyPool: ['Matteo Iazzetta', 'Cesarini Shadow'],
    boss: 'Cesarini Shadow',
    ffRewardMultiplier: 1.5,
  },
  {
    id: 'torre',
    nome: 'Torre del Cazzeggio',
    livelloMin: 8,
    descrizione: 'La cima della torre custodisce i segreti più antichi del gruppo.',
    enemyPool: ['Bruno il Pinguino', 'Umberto il Dio'],
    boss: 'Stepan il Guerriero',
    ffRewardMultiplier: 2.0,
  },
];
