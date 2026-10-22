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
  /** Probabilità aggiuntiva di colpo critico (0.15 = 15%). Non ancora usata in combattimento. */
  crit?: number;
}

export const SLOT_LABELS: Record<EquipSlot, { icon: string; singular: string; plural: string }> = {
  weapon: { icon: '🔪', singular: 'Arma', plural: 'Armi' },
  armor: { icon: '🛡️', singular: 'Armatura', plural: 'Armature' },
  accessory: { icon: '💍', singular: 'Accessorio', plural: 'Accessori' },
};

export const EQUIPMENT: readonly EquipmentItem[] = [
  { nome: 'Pugnale da Cucina', slot: 'weapon', bonus: { attack: 5, speed: 2 }, rarity: 'comune', desc: 'Un pugnale arrugginito. Qualcosa di più pericoloso di un cucchiaio.', icon: '🔪' },
  { nome: 'Fucile da Caccia', slot: 'weapon', bonus: { attack: 15, speed: -2 }, rarity: 'raro', desc: 'Perfetto per inseguire preti in fuga.', icon: '🔫' },
  { nome: 'Macheta Termica', slot: 'weapon', bonus: { attack: 22, speed: 3 }, crit: 0.15, rarity: 'epico', desc: "Taglia attraverso l'esistenza con stile.", icon: '⚔️' },
  { nome: 'Ascia del Colosso', slot: 'weapon', bonus: { attack: 35, defense: 5, speed: -5 }, rarity: 'leggendario', desc: "Un'arma che parla da sola: \"CRASH!\"", icon: '🪓' },
  { nome: 'Kanabo Energetico', slot: 'weapon', bonus: { attack: 45, speed: 4 }, crit: 0.2, rarity: 'mitico', desc: 'Un arma giapponese che emana energia cosmica.', icon: '🌟' },
  { nome: 'Glitch Blade', slot: 'weapon', bonus: { attack: 60, speed: 10 }, crit: 0.25, rarity: 'segreto', desc: 'Un glitch che ha preso forma di lama. Esiste davvero?', icon: '🌀' },

  { nome: 'Maglia di Lana', slot: 'armor', bonus: { health: 10, defense: 3 }, rarity: 'comune', desc: 'Calda e confortevole, ma non tanto da non sentire un colpo.', icon: '🧥' },
  { nome: 'Corazza da Combattimento', slot: 'armor', bonus: { health: 25, defense: 8, speed: -2 }, rarity: 'raro', desc: 'Progettata per resistere a colpi potenti e discussioni infinite.', icon: '🛡️' },
  { nome: 'Piastre del Giudice', slot: 'armor', bonus: { health: 45, defense: 15, speed: -4 }, rarity: 'epico', desc: 'Chi le indossa non ha bisogno di scuse.', icon: '🧱' },
  { nome: 'Tunica del Cyborg', slot: 'armor', bonus: { health: 35, defense: 12, speed: 5 }, rarity: 'leggendario', desc: 'Parti metallo, parte carne. Quasi un ibrido.', icon: '🤖' },
  { nome: 'Sudario del Vuoto', slot: 'armor', bonus: { health: 60, defense: 25, speed: 3 }, rarity: 'mitico', desc: "Più che un'armatura, un'esistenza paralelletta.", icon: '🕳️' },

  { nome: 'Anello del Ritardo', slot: 'accessory', bonus: { speed: 3 }, rarity: 'comune', desc: "Fa andare un po' più veloce chi lo indossa. Ironia: si chiama \"ritardo\".", icon: '💍' },
  { nome: 'Collana dei Cuori', slot: 'accessory', bonus: { attack: 5, health: 15 }, rarity: 'non-comune', desc: 'Battito dopo battito, più forte.', icon: '📿' },
  { nome: 'Occhiali da Soothsayer', slot: 'accessory', bonus: { speed: 4 }, crit: 0.08, rarity: 'raro', desc: 'Vede il futuro, ma non il presente.', icon: '😎' },
  { nome: 'Polsino di Ferro', slot: 'accessory', bonus: { defense: 7, health: 20 }, rarity: 'epico', desc: 'Indossato solo da chi parla poco.', icon: '⌚' },
  { nome: 'Amuleto della Stella Morente', slot: 'accessory', bonus: { attack: 12, speed: 6 }, crit: 0.15, rarity: 'leggendario', desc: "Quando una stella muore, nasce un'idea. E un potere.", icon: '🌠' },
  { nome: "CD-ROM dell'Arcobaleno", slot: 'accessory', bonus: { attack: 20, defense: 10, speed: 8 }, crit: 0.3, rarity: 'segreto', desc: "Non legge. Non scrive. Ma può distruggere l'universo.", icon: '💿' },
];
