export interface DailyTask {
  id: string;
  nome: string;
  descrizione: string;
  rewardFf: number;
  icon: string;
  requires?: string;
  metric: 'wins' | 'pulls' | 'cards';
  target: number;
}

export const TASKS: readonly DailyTask[] = [
  { id: 'win_1_battle', nome: 'Vinci 1 battaglia', descrizione: 'Completa una vittoria in combattimento.', metric: 'wins', target: 1, rewardFf: 50, icon: '⚔️' },
  { id: 'win_3_battle', nome: 'Vinci 3 battaglie', descrizione: 'Ottieni 3 vittorie in combattimento.', metric: 'wins', target: 3, rewardFf: 120, icon: '⚔️⚔️⚔️', requires: 'win_1_battle' },
  { id: 'pull_3_gacha', nome: 'Tira 3 volte dal Gacha', descrizione: 'Effettua 3 evocazioni. La ×10 ne conta dieci.', metric: 'pulls', target: 3, rewardFf: 80, icon: '🎰🎰🎰' },
  { id: 'collect_5_cards', nome: 'Raccogli 5 carte', descrizione: 'Ottieni 5 carte dalle evocazioni, anche duplicate.', metric: 'cards', target: 5, rewardFf: 100, icon: '📚📚📚📚📚' },
];
