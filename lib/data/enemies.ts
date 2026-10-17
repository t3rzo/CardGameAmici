import type { Stats } from '../game/stats';

export interface Enemy {
  nome: string;
  lvl: number;
  stats: Stats;
  xpDrop: number;
  ffMin: number;
  ffMax: number;
  img: string;
}

export const ENEMIES: readonly Enemy[] = [
  { nome: 'Francesco Orciuoli', lvl: 3, stats: { attack: 15, health: 60, defense: 5, speed: 10 }, xpDrop: 20, ffMin: 5, ffMax: 12, img: 'Marco e Stepan.png' },
  { nome: 'Matteo Iazzetta', lvl: 5, stats: { attack: 22, health: 90, defense: 8, speed: 14 }, xpDrop: 35, ffMin: 8, ffMax: 16, img: 'Michele e Bruno.png' },
  { nome: 'Cesarini Shadow', lvl: 8, stats: { attack: 30, health: 140, defense: 12, speed: 16 }, xpDrop: 55, ffMin: 12, ffMax: 22, img: 'Michele e Cesarini.png' },
  { nome: 'Bruno il Pinguino', lvl: 10, stats: { attack: 35, health: 200, defense: 18, speed: 8 }, xpDrop: 80, ffMin: 15, ffMax: 28, img: 'Bruno Silvati.png' },
  { nome: 'Stepan il Guerriero', lvl: 12, stats: { attack: 45, health: 280, defense: 20, speed: 22 }, xpDrop: 110, ffMin: 18, ffMax: 35, img: 'Stepan Maksyimiv.png' },
  { nome: 'Umberto il Dio', lvl: 15, stats: { attack: 55, health: 400, defense: 30, speed: 25 }, xpDrop: 160, ffMin: 25, ffMax: 45, img: 'Umberto Cesarini.png' },
];
