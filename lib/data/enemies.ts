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
  { nome: 'Mario Postongino', lvl: 3, stats: { attack: 34, health: 150, defense: 16, speed: 24 }, xpDrop: 20, ffMin: 5, ffMax: 12, img: 'Mario Postongino.png' },
  { nome: 'Matteo Iazzetta', lvl: 5, stats: { attack: 44, health: 160, defense: 12, speed: 30 }, xpDrop: 35, ffMin: 8, ffMax: 16, img: 'Matteo Iazzetta.jpg' },
  { nome: 'Cesarini Shadow', lvl: 8, stats: { attack: 62, health: 300, defense: 20, speed: 50 }, xpDrop: 55, ffMin: 12, ffMax: 22, img: 'Cesarini Shadow.png' },
  { nome: 'Bruno il Pinguino', lvl: 10, stats: { attack: 74, health: 400, defense: 32, speed: 48 }, xpDrop: 80, ffMin: 15, ffMax: 28, img: 'Bruno Silvati.png' },
  { nome: 'Stepan il Guerriero', lvl: 12, stats: { attack: 83, health: 420, defense: 20, speed: 52 }, xpDrop: 110, ffMin: 18, ffMax: 35, img: 'Stepan Maksyimiv.png' },
  { nome: 'Umberto il Dio', lvl: 15, stats: { attack: 82, health: 360, defense: 24, speed: 54 }, xpDrop: 160, ffMin: 25, ffMax: 45, img: 'Umberto Cesarini.png' },
  { nome: 'Stepan Il Parthenopeo', lvl: 12, stats: { attack: 100, health: 2500, defense: 45, speed: 82 }, xpDrop: 110, ffMin: 18, ffMax: 35, img: 'Stepan Il Parthenopeo.png' },
  { nome: 'Pinguino (Posa Akainu)', lvl: 16, stats: { attack: 105, health: 5000, defense: 55, speed: 88 }, xpDrop: 110, ffMin: 18, ffMax: 35, img: 'Pinguino (Posa Akainu).png' },
];

/** Stesso personaggio, difficoltà fissata dalla zona; nessuna crescita adattiva. */
export const ENEMY_ZONE_STATS: Readonly<Record<string, Readonly<Record<string, Stats>>>> = {
  lungomare: {
    'Cesarini Shadow': { attack: 88, health: 800, defense: 30, speed: 60 },
    'Stepan il Guerriero': { attack: 94, health: 1200, defense: 38, speed: 66 },
  },
  trono: {
    'Bruno il Pinguino': { attack: 98, health: 1800, defense: 40, speed: 72 },
    'Umberto il Dio': { attack: 103, health: 2400, defense: 48, speed: 78 },
  },
  'città': { 'Matteo Iazzetta': { attack: 61, health: 260, defense: 30, speed: 44 } },
};

/** Fuori dal catalogo degli incontri casuali: esiste soltanto nella prova. */
export const TRAINING_ENEMY: Enemy = {
  nome: 'Avversario di prova', lvl: 1,
  stats: { attack: 80, health: 100000, defense: 30, speed: 40 },
  xpDrop: 0, ffMin: 0, ffMax: 0, img: '',
};
