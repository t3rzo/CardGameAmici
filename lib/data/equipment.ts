import type { Stats } from '../game/stats';
import type { Rarity } from '../rarity';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';

export type EquipmentSynergyTrigger =
  | 'first-turn-attack'
  | 'enemy-high-hp'
  | 'on-crit'
  | 'low-hp'
  | 'every-third-attack'
  | 'armor-pierce'
  | 'first-hit-ward'
  | 'damage-reduction'
  | 'thorns'
  | 'turn-heal'
  | 'lifesteal-low-hp'
  | 'opening-crit';

export interface EquipmentSynergy {
  id: string;
  nome: string;
  trigger: EquipmentSynergyTrigger;
  /** Frazione decimale (es. 0.12 = +12%). */
  value: number;
  desc: string;
}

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
  /** Sinergia passiva condizionale attiva automaticamente in combattimento. */
  synergy?: EquipmentSynergy;
}

export const SLOT_LABELS: Record<EquipSlot, { icon: string; singular: string; plural: string }> = {
  weapon: { icon: '🔪', singular: 'Arma', plural: 'Armi' },
  armor: { icon: '🛡️', singular: 'Armatura', plural: 'Armature' },
  accessory: { icon: '💍', singular: 'Accessorio', plural: 'Accessori' },
};

export const EQUIPMENT: readonly EquipmentItem[] = [
  { nome: 'Pugnale da Cucina', slot: 'weapon', bonus: { attack: 4, speed: 2 }, rarity: 'comune', desc: 'Un pugnale arrugginito. Qualcosa di più pericoloso di un cucchiaio.', icon: '🔪',
    synergy: { id: 'opening-cut', nome: 'Taglio Rapido', trigger: 'first-turn-attack', value: 0.12, desc: 'Al primo colpo infligge +12% danni.' } },
  { nome: 'Mazza Chiodata', slot: 'weapon', bonus: { attack: 6, speed: 1 }, rarity: 'non-comune', desc: 'Ruvida e pesante: lascia subito il segno.', icon: '🏏',
    synergy: { id: 'spiked-opener', nome: 'Colpo Ruvido', trigger: 'enemy-high-hp', value: 0.1, desc: 'Contro nemici sopra il 70% HP: +10% danni.' } },
  { nome: 'Fucile da Caccia', slot: 'weapon', bonus: { attack: 8, speed: -2 }, rarity: 'raro', desc: 'Perfetto per inseguire preti in fuga.', icon: '🔫',
    synergy: { id: 'hunter-opener', nome: 'Mira sul Bersaglio', trigger: 'enemy-high-hp', value: 0.15, desc: 'Contro nemici sopra il 70% HP: +15% danni.' } },
  { nome: 'Macheta Termica', slot: 'weapon', bonus: { attack: 10, speed: 3 }, crit: 0.04, rarity: 'epico', desc: "Taglia attraverso l'esistenza con stile.", icon: '⚔️',
    synergy: { id: 'thermal-crit', nome: 'Lama Rovente', trigger: 'on-crit', value: 0.12, desc: 'I colpi critici infliggono +12% danni extra.' } },
  { nome: 'Ascia del Colosso', slot: 'weapon', bonus: { attack: 14, defense: 5, speed: -3 }, rarity: 'leggendario', desc: "Un'arma che parla da sola: \"CRASH!\"", icon: '🪓',
    synergy: { id: 'colossus-fury', nome: 'Peso del Colosso', trigger: 'low-hp', value: 0.18, desc: 'Sotto il 50% HP: +18% danni inflitti.' } },
  { nome: 'Lama del Vesuvio', slot: 'weapon', bonus: { attack: 15, speed: 4 }, crit: 0.04, rarity: 'esotico', desc: 'Forgiata nella cenere ardente: fende anche le armature più spesse.', icon: '🌋',
    synergy: { id: 'vesuvio-pierce', nome: 'Fenditura Lavica', trigger: 'armor-pierce', value: 0.14, desc: 'Ignora il 14% della difesa avversaria.' } },
  { nome: 'Kanabo Energetico', slot: 'weapon', bonus: { attack: 16, speed: 4 }, crit: 0.07, rarity: 'mitico', desc: 'Un arma giapponese che emana energia cosmica.', icon: '🌟',
    synergy: { id: 'cosmic-cadence', nome: 'Cadenza Cosmica', trigger: 'every-third-attack', value: 0.2, desc: 'Ogni 3° attacco infligge +20% danni.' } },
  { nome: 'Glitch Blade', slot: 'weapon', bonus: { attack: 18, speed: 6 }, crit: 0.1, rarity: 'segreto', desc: 'Un glitch che ha preso forma di lama. Esiste davvero?', icon: '🌀',
    synergy: { id: 'glitch-shred', nome: 'Frattura di Codice', trigger: 'armor-pierce', value: 0.18, desc: 'Ignora il 18% della difesa avversaria.' } },

  { nome: 'Maglia di Lana', slot: 'armor', bonus: { health: 15, defense: 2 }, rarity: 'comune', desc: 'Calda e confortevole, ma non tanto da non sentire un colpo.', icon: '🧥',
    synergy: { id: 'wool-cushion', nome: 'Imbottitura', trigger: 'first-hit-ward', value: 0.15, desc: 'Riduce del 15% il primo colpo subito.' } },
  { nome: 'Giacca Rinforzata', slot: 'armor', bonus: { health: 22, defense: 3 }, rarity: 'non-comune', desc: 'Cuciture doppie e placche leggere per assorbire gli urti.', icon: '🦺',
    synergy: { id: 'reinforced-guard', nome: 'Rinforzo Attivo', trigger: 'first-hit-ward', value: 0.2, desc: 'Riduce del 20% il primo colpo subito.' } },
  { nome: 'Corazza da Combattimento', slot: 'armor', bonus: { health: 30, defense: 4, speed: -1 }, rarity: 'raro', desc: 'Progettata per resistere a colpi potenti e discussioni infinite.', icon: '🛡️',
    synergy: { id: 'combat-brace', nome: 'Assetto Saldo', trigger: 'damage-reduction', value: 0.06, desc: 'Riduce del 6% i danni subiti da ogni attacco.' } },
  { nome: 'Piastre del Giudice', slot: 'armor', bonus: { health: 40, defense: 6, speed: -2 }, rarity: 'epico', desc: 'Chi le indossa non ha bisogno di scuse.', icon: '🧱',
    synergy: { id: 'judge-thorns', nome: 'Sentenza Riflessa', trigger: 'thorns', value: 0.1, desc: 'Riflette il 10% del danno subito sull’attaccante.' } },
  { nome: 'Mantello del Miraggio', slot: 'armor', bonus: { health: 55, defense: 9, speed: 4 }, rarity: 'esotico', desc: 'Rifrange la luce dell’arena confondendo la mira avversaria.', icon: '🧥',
    synergy: { id: 'mirage-veil', nome: 'Velo Rifrangente', trigger: 'damage-reduction', value: 0.1, desc: 'Riduce del 10% i danni subiti.' } },
  { nome: 'Tunica del Cyborg', slot: 'armor', bonus: { health: 50, defense: 8, speed: 5 }, rarity: 'leggendario', desc: 'Parti metallo, parte carne. Quasi un ibrido.', icon: '🤖',
    synergy: { id: 'cyborg-nano', nome: 'Nanoriparazione', trigger: 'turn-heal', value: 0.03, desc: 'Recupera il 3% degli HP massimi a ogni turno.' } },
  { nome: 'Sudario del Vuoto', slot: 'armor', bonus: { health: 60, defense: 10, speed: 3 }, rarity: 'mitico', desc: "Più che un'armatura, un'esistenza paralelletta.", icon: '🕳️',
    synergy: { id: 'void-ward', nome: 'Barriera del Vuoto', trigger: 'damage-reduction', value: 0.12, desc: 'Riduce del 12% i danni subiti.' } },
  { nome: 'Egida del Glitch', slot: 'armor', bonus: { health: 70, defense: 12, speed: 4 }, rarity: 'segreto', desc: 'Scudo instabile che riscrive la traiettoria dell’impatto.', icon: '💠',
    synergy: { id: 'glitch-aegis', nome: 'Riscrittura Difensiva', trigger: 'thorns', value: 0.14, desc: 'Riflette il 14% del danno subito sull’attaccante.' } },

  { nome: 'Anello del Ritardo', slot: 'accessory', bonus: { speed: 3 }, rarity: 'comune', desc: "Fa andare un po' più veloce chi lo indossa. Ironia: si chiama \"ritardo\".", icon: '💍',
    synergy: { id: 'tempo-ring', nome: 'Scatto Iniziale', trigger: 'first-turn-attack', value: 0.1, desc: 'Al primo colpo infligge +10% danni.' } },
  { nome: 'Collana dei Cuori', slot: 'accessory', bonus: { attack: 2, health: 10 }, rarity: 'non-comune', desc: 'Battito dopo battito, più forte.', icon: '📿',
    synergy: { id: 'heart-pulse', nome: 'Battito Vitale', trigger: 'turn-heal', value: 0.02, desc: 'Recupera il 2% degli HP massimi a ogni turno.' } },
  { nome: 'Occhiali da Soothsayer', slot: 'accessory', bonus: { speed: 4 }, crit: 0.04, rarity: 'raro', desc: 'Vede il futuro, ma non il presente.', icon: '😎',
    synergy: { id: 'foresight-crit', nome: 'Previsione', trigger: 'opening-crit', value: 0.25, desc: 'Al primo colpo aggiunge +25% probabilità di critico.' } },
  { nome: 'Polsino di Ferro', slot: 'accessory', bonus: { defense: 5, health: 25 }, rarity: 'epico', desc: 'Indossato solo da chi parla poco.', icon: '⌚',
    synergy: { id: 'iron-grit', nome: 'Tenacia', trigger: 'low-hp', value: 0.14, desc: 'Sotto il 50% HP: +14% danni inflitti.' } },
  { nome: 'Amuleto della Stella Morente', slot: 'accessory', bonus: { attack: 5, speed: 6 }, crit: 0.06, rarity: 'leggendario', desc: "Quando una stella muore, nasce un'idea. E un potere.", icon: '🌠',
    synergy: { id: 'star-siphon', nome: 'Supernova Vitale', trigger: 'lifesteal-low-hp', value: 0.15, desc: 'Sotto il 50% HP: cura il 15% del danno inflitto.' } },
  { nome: 'Ciondolo dell’Eclissi', slot: 'accessory', bonus: { attack: 5, defense: 3, speed: 4 }, crit: 0.06, rarity: 'esotico', desc: 'Sospeso fra luce e ombra: amplifica il ritmo del terzo colpo.', icon: '🌘',
    synergy: { id: 'eclipse-cadence', nome: 'Ritmo dell’Eclissi', trigger: 'every-third-attack', value: 0.16, desc: 'Ogni 3° attacco infligge +16% danni.' } },
  { nome: 'Sigillo del Partenopeo', slot: 'accessory', bonus: { attack: 6, defense: 4, speed: 5 }, crit: 0.07, rarity: 'mitico', desc: 'Emblema dei veterani del lungomare: sostiene la rimonta nei momenti critici.', icon: '🔱',
    synergy: { id: 'partenopeo-siphon', nome: 'Respiro del Golfo', trigger: 'lifesteal-low-hp', value: 0.18, desc: 'Sotto il 50% HP: cura il 18% del danno inflitto.' } },
  { nome: "CD-ROM dell'Arcobaleno", slot: 'accessory', bonus: { attack: 7, defense: 5, speed: 6 }, crit: 0.08, rarity: 'segreto', desc: "Non legge. Non scrive. Ma può distruggere l'universo.", icon: '💿',
    synergy: { id: 'prism-overdrive', nome: 'Spettro Prismatico', trigger: 'on-crit', value: 0.16, desc: 'I colpi critici infliggono +16% danni extra.' } },
];
