export interface Zone {
  id: string;
  nome: string;
  livelloMin: number;
  descrizione: string;
  enemyPool: readonly string[];
  ffRewardMultiplier: number;
}

export const ZONES: readonly Zone[] = [
  {
    id: 'foresta',
    nome: 'Foresta di Marzabot',
    livelloMin: 1,
    descrizione: 'Una foresta luminosa dove i semi parlano e le carte crescono.',
    enemyPool: ['Francesco Orciuoli', 'Matteo Iazzetta'],
    ffRewardMultiplier: 1.0,
  },
  {
    id: 'città',
    nome: 'Città di Napoli',
    livelloMin: 5,
    descrizione: 'Strade strette, caffè forti e mercenari senza scrupoli.',
    enemyPool: ['Matteo Iazzetta', 'Cesarini Shadow'],
    ffRewardMultiplier: 1.5,
  },
  {
    id: 'torre',
    nome: 'Torre del Cazzeggio',
    livelloMin: 8,
    descrizione: 'La cima della torre custodisce i segreti più antichi del gruppo.',
    enemyPool: ['Bruno Silvati', 'Umberto Cesarini'],
    ffRewardMultiplier: 2.0,
  },
];
