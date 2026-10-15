import type { Rarity } from '../rarity';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export interface EquipmentItem {
  nome: string;
  slot: EquipSlot;
  rarity: Rarity;
  desc: string;
  icon: string;
  attacco?: number;
  vita?: number;
  difesa?: number;
  velocità?: number;
  crit?: number;
}

export const SLOT_LABELS: Record<EquipSlot, { icon: string; singular: string; plural: string }> = {
  weapon: { icon: '🔪', singular: 'Arma', plural: 'Armi' },
  armor: { icon: '🛡️', singular: 'Armatura', plural: 'Armature' },
  accessory: { icon: '💍', singular: 'Accessorio', plural: 'Accessori' },
};

export const EQUIPMENT: readonly EquipmentItem[] = [
  { nome: 'Pugnale da Cucina', slot: 'weapon', attacco: 5, velocità: 2, rarity: 'comune', desc: 'Un pugnale arrugginito. Qualcosa di più pericoloso di un cucchiaio.', icon: '🔪' },
  { nome: 'Fucile da Caccia', slot: 'weapon', attacco: 15, velocità: -2, rarity: 'raro', desc: 'Perfetto per inseguire preti in fuga.', icon: '🔫' },
  { nome: 'Macheta Termica', slot: 'weapon', attacco: 22, velocità: 3, crit: 0.15, rarity: 'epico', desc: "Taglia attraverso l'esistenza con stile.", icon: '⚔️' },
  { nome: 'Ascia del Colosso', slot: 'weapon', attacco: 35, difesa: 5, velocità: -5, rarity: 'leggendario', desc: "Un'arma che parla da sola: \"CRASH!\"", icon: '🪓' },
  { nome: 'Kanabo Energetico', slot: 'weapon', attacco: 45, velocità: 4, crit: 0.2, rarity: 'mitico', desc: 'Un arma giapponese che emana energia cosmica.', icon: '🌟' },
  { nome: 'Glitch Blade', slot: 'weapon', attacco: 60, velocità: 10, crit: 0.25, rarity: 'segreto', desc: 'Un glitch che ha preso forma di lama. Esiste davvero?', icon: '🌀' },

  { nome: 'Maglia di Lana', slot: 'armor', vita: 10, difesa: 3, rarity: 'comune', desc: 'Calda e confortevole, ma non tanto da non sentire un colpo.', icon: '🧥' },
  { nome: 'Corazza da Combattimento', slot: 'armor', vita: 25, difesa: 8, velocità: -2, rarity: 'raro', desc: 'Progettata per resistere a colpi potenti e discussioni infinite.', icon: '🛡️' },
  { nome: 'Piastre del Giudice', slot: 'armor', vita: 45, difesa: 15, velocità: -4, rarity: 'epico', desc: 'Chi le indossa non ha bisogno di scuse.', icon: '🧱' },
  { nome: 'Tunica del Cyborg', slot: 'armor', vita: 35, difesa: 12, velocità: 5, rarity: 'leggendario', desc: 'Parti metallo, parte carne. Quasi un ibrido.', icon: '🤖' },
  { nome: 'Sudario del Vuoto', slot: 'armor', vita: 60, difesa: 25, velocità: 3, rarity: 'mitico', desc: "Più che un'armatura, un'esistenza paralelletta.", icon: '🕳️' },

  { nome: 'Anello del Ritardo', slot: 'accessory', velocità: 3, rarity: 'comune', desc: "Fa andare un po' più veloce chi lo indossa. Ironia: si chiama \"ritardo\".", icon: '💍' },
  { nome: 'Collana dei Cuori', slot: 'accessory', attacco: 5, vita: 15, rarity: 'non-comune', desc: 'Battito dopo battito, più forte.', icon: '📿' },
  { nome: 'Occhiali da Soothsayer', slot: 'accessory', crit: 0.08, velocità: 4, rarity: 'raro', desc: 'Vede il futuro, ma non il presente.', icon: '😎' },
  { nome: 'Polsino di Ferro', slot: 'accessory', difesa: 7, vita: 20, rarity: 'epico', desc: 'Indossato solo da chi parla poco.', icon: '⌚' },
  { nome: 'Amuleto della Stella Morente', slot: 'accessory', attacco: 12, velocità: 6, crit: 0.15, rarity: 'leggendario', desc: "Quando una stella muore, nasce un'idea. E un potere.", icon: '🌠' },
  { nome: "CD-ROM dell'Arcobaleno", slot: 'accessory', attacco: 20, difesa: 10, velocità: 8, crit: 0.3, rarity: 'segreto', desc: "Non legge. Non scrive. Ma può distruggere l'universo.", icon: '💿' },
];
