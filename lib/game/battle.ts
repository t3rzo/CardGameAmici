import { ENEMIES, type Enemy } from '../data/enemies';
import { EQUIPMENT, type EquipmentItem } from '../data/equipment';
import { ZONES, type Zone } from '../data/zones';
import type { Card } from '../data/cards';
import type { SaveData } from '../types';
import { legacyToRpg } from './stats';
import type { Rng } from './gacha';

export const HP_MULTIPLIER = 5;
const CRIT_CHANCE = 0.1;
const POTION_DROP_CHANCE = 0.3;
const EQUIPMENT_DROP_CHANCE = 0.12;
const DEFEAT_XP_LOSS = 0.1;

export interface BattleStats {
  attacco: number;
  vita: number;
  maxVita: number;
  difesa: number;
  velocità: number;
}

/** Carta sconosciuta o assente: combattente di riserva con statistiche fisse. */
export function playerBattleStats(card?: Card): BattleStats {
  if (!card) return { attacco: 20, vita: 100, maxVita: 100, difesa: 15, velocità: 15 };
  const s = legacyToRpg(card.stats);
  const hp = s.vita * HP_MULTIPLIER;
  return { attacco: s.attacco, vita: hp, maxVita: hp, difesa: s.difesa, velocità: s.velocità };
}

export function calcDamage(attack: number, defense: number, rng: Rng = Math.random) {
  let dmg = attack - defense * 0.6;
  const isCrit = rng() < CRIT_CHANCE;
  if (isCrit) dmg *= 1.5;
  return { dmg: Math.max(3, Math.floor(dmg)), isCrit };
}

export function pickEnemy(zone: Zone, rng: Rng = Math.random): Enemy {
  const inZone = ENEMIES.filter((e) => zone.enemyPool.includes(e.nome));
  const pool = inZone.length > 0 ? inZone : ENEMIES;
  const base = pool[Math.floor(rng() * pool.length)];
  return { ...base, lvl: Math.max(base.lvl, zone.livelloMin) };
}

/** XP necessari per raggiungere il livello dato. */
export function xpToReach(level: number): number {
  return level ** 2 * 100;
}

export function availableZones(playerLevel: number): Zone[] {
  return ZONES.filter((z) => z.livelloMin <= playerLevel);
}

export function nextZone(playerLevel: number, currentId: string): Zone | null {
  const available = availableZones(playerLevel);
  const idx = available.findIndex((z) => z.id === currentId);
  return available[idx + 1] ?? null;
}

export interface VictoryResult {
  save: SaveData;
  xpGain: number;
  ffGain: number;
  levelUp: boolean;
  potion: boolean;
  drop?: EquipmentItem;
}

export function resolveVictory(
  save: SaveData,
  enemy: Enemy,
  ffMultiplier: number,
  rng: Rng = Math.random,
): VictoryResult {
  const xpGain = Math.floor(enemy.xpDrop * ffMultiplier);
  const ffGain = Math.floor((rng() * (enemy.ffMax - enemy.ffMin + 1) + enemy.ffMin) * ffMultiplier);
  const potion = rng() < POTION_DROP_CHANCE;
  const drop = rng() < EQUIPMENT_DROP_CHANCE ? EQUIPMENT[Math.floor(rng() * EQUIPMENT.length)] : undefined;

  let { level, xp } = save;
  xp += xpGain;
  const needed = xpToReach(level + 1);
  let levelUp = false;
  if (xp >= needed) {
    level += 1;
    xp -= needed;
    levelUp = true;
  }
  return { save: { ...save, level, xp }, xpGain, ffGain, levelUp, potion, drop };
}

export function resolveDefeat(save: SaveData): { save: SaveData; lostXp: number } {
  const lostXp = Math.floor(save.xp * DEFEAT_XP_LOSS);
  return { save: { ...save, xp: Math.max(0, save.xp - lostXp) }, lostXp };
}
