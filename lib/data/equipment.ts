import type { Stats } from '../game/stats';
import type { Rarity } from '../rarity';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export interface EquipmentItem {
  nome: string;
  slot: EquipSlot;
  rarity: Rarity;
  desc: string;
  icon: string;
  /** Bonus alle statistiche; può essere negativo (per esempio la velocità di un'armatura pesante). */
  bonus: Partial<Stats>;
  /** Probabilità aggiuntiva di colpo critico (0.15 = 15 punti percentuali). */
  crit?: number;
}

export const SLOT_LABELS: Record<EquipSlot, { icon: string; singular: string; plural: string }> = {
  weapon: { icon: '🔪', singular: 'Arma', plural: 'Armi' },
  armor: { icon: '🛡️', singular: 'Armatura', plural: 'Armature' },
  accessory: { icon: '💍', singular: 'Accessorio', plural: 'Accessori' },
};

export const EQUIPMENT: readonly EquipmentItem[] = [
  { nome: 'Pugnale da Cucina', slot: 'weapon', bonus: { attack: 4, speed: 2 }, rarity: 'comune', desc: 'Un pugnale arrugginito. Qualcosa di più pericoloso di un cucchiaio.', icon: '🔪' },
  { nome: 'Fucile da Caccia', slot: 'weapon', bonus: { attack: 8, speed: -2 }, rarity: 'raro', desc: 'Perfetto per inseguire preti in fuga.', icon: '🔫' },
  { nome: 'Macheta Termica', slot: 'weapon', bonus: { attack: 10, speed: 3 }, crit: 0.04, rarity: 'epico', desc: "Taglia attraverso l'esistenza con stile.", icon: '⚔️' },
  { nome: 'Ascia del Colosso', slot: 'weapon', bonus: { attack: 14, defense: 5, speed: -3 }, rarity: 'leggendario', desc: "Un'arma che parla da sola: \"CRASH!\"", icon: '🪓' },
  { nome: 'Kanabo Energetico', slot: 'weapon', bonus: { attack: 16, speed: 4 }, crit: 0.07, rarity: 'mitico', desc: 'Un arma giapponese che emana energia cosmica.', icon: '🌟' },
  { nome: 'Glitch Blade', slot: 'weapon', bonus: { attack: 18, speed: 6 }, crit: 0.1, rarity: 'segreto', desc: 'Un glitch che ha preso forma di lama. Esiste davvero?', icon: '🌀' },

  { nome: 'Maglia di Lana', slot: 'armor', bonus: { health: 15, defense: 2 }, rarity: 'comune', desc: 'Calda e confortevole, ma non tanto da non sentire un colpo.', icon: '🧥' },
  { nome: 'Corazza da Combattimento', slot: 'armor', bonus: { health: 30, defense: 4, speed: -1 }, rarity: 'raro', desc: 'Progettata per resistere a colpi potenti e discussioni infinite.', icon: '🛡️' },
  { nome: 'Piastre del Giudice', slot: 'armor', bonus: { health: 40, defense: 6, speed: -2 }, rarity: 'epico', desc: 'Chi le indossa non ha bisogno di scuse.', icon: '🧱' },
  { nome: 'Tunica del Cyborg', slot: 'armor', bonus: { health: 50, defense: 8, speed: 5 }, rarity: 'leggendario', desc: 'Parti metallo, parte carne. Quasi un ibrido.', icon: '🤖' },
  { nome: 'Sudario del Vuoto', slot: 'armor', bonus: { health: 60, defense: 10, speed: 3 }, rarity: 'mitico', desc: "Più che un'armatura, un'esistenza paralelletta.", icon: '🕳️' },

  { nome: 'Anello del Ritardo', slot: 'accessory', bonus: { speed: 3 }, rarity: 'comune', desc: "Fa andare un po' più veloce chi lo indossa. Ironia: si chiama \"ritardo\".", icon: '💍' },
  { nome: 'Collana dei Cuori', slot: 'accessory', bonus: { attack: 2, health: 10 }, rarity: 'non-comune', desc: 'Battito dopo battito, più forte.', icon: '📿' },
  { nome: 'Occhiali da Soothsayer', slot: 'accessory', bonus: { speed: 4 }, crit: 0.04, rarity: 'raro', desc: 'Vede il futuro, ma non il presente.', icon: '😎' },
  { nome: 'Polsino di Ferro', slot: 'accessory', bonus: { defense: 5, health: 25 }, rarity: 'epico', desc: 'Indossato solo da chi parla poco.', icon: '⌚' },
  { nome: 'Amuleto della Stella Morente', slot: 'accessory', bonus: { attack: 5, speed: 6 }, crit: 0.06, rarity: 'leggendario', desc: "Quando una stella muore, nasce un'idea. E un potere.", icon: '🌠' },
  { nome: "CD-ROM dell'Arcobaleno", slot: 'accessory', bonus: { attack: 7, defense: 5, speed: 6 }, crit: 0.08, rarity: 'segreto', desc: "Non legge. Non scrive. Ma può distruggere l'universo.", icon: '💿' },
];
