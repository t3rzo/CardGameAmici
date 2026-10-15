export interface DailyTask {
  id: string;
  nome: string;
  descrizione: string;
  rewardFf: number;
  icon: string;
  requires?: string;
}

export const TASKS: readonly DailyTask[] = [
  { id: 'win_1_battle', nome: 'Vinci 1 battaglia', descrizione: 'Completa una vittoria in combattimento.', rewardFf: 50, icon: '⚔️' },
  { id: 'win_3_battle', nome: 'Vinci 3 battaglie', descrizione: 'Ottieni 3 vittorie in combattimento.', rewardFf: 120, icon: '⚔️⚔️⚔️', requires: 'win_1_battle' },
  { id: 'pull_3_gacha', nome: 'Tira 3 volte dal Gacha', descrizione: 'Effettua 3 pull singole nel gacha.', rewardFf: 80, icon: '🎰🎰🎰' },
  { id: 'collect_5_cards', nome: 'Raccogli 5 carte', descrizione: 'Aggiungi 5 carte alla tua collezione.', rewardFf: 100, icon: '📚📚📚📚📚' },
];
