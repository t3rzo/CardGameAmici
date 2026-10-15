export interface Enemy {
  nome: string;
  lvl: number;
  attacco: number;
  vita: number;
  difesa: number;
  velocità: number;
  xpDrop: number;
  ffMin: number;
  ffMax: number;
  img: string;
}

export const ENEMIES: readonly Enemy[] = [
  { nome: 'Francesco Orciuoli', lvl: 3, attacco: 15, vita: 60, difesa: 5, velocità: 10, xpDrop: 20, ffMin: 5, ffMax: 12, img: 'Marco e Stepan.png' },
  { nome: 'Matteo Iazzetta', lvl: 5, attacco: 22, vita: 90, difesa: 8, velocità: 14, xpDrop: 35, ffMin: 8, ffMax: 16, img: 'Michele e Bruno.png' },
  { nome: 'Cesarini Shadow', lvl: 8, attacco: 30, vita: 140, difesa: 12, velocità: 16, xpDrop: 55, ffMin: 12, ffMax: 22, img: 'Michele e Cesarini.png' },
  { nome: 'Bruno il Pinguino', lvl: 10, attacco: 35, vita: 200, difesa: 18, velocità: 8, xpDrop: 80, ffMin: 15, ffMax: 28, img: 'Bruno Silvati.png' },
  { nome: 'Stepan il Guerriero', lvl: 12, attacco: 45, vita: 280, difesa: 20, velocità: 22, xpDrop: 110, ffMin: 18, ffMax: 35, img: 'Stepan Maksyimiv.png' },
  { nome: 'Umberto il Dio', lvl: 15, attacco: 55, vita: 400, difesa: 30, velocità: 25, xpDrop: 160, ffMin: 25, ffMax: 45, img: 'Umberto Cesarini.png' },
];
