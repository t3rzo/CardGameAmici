import { ENEMIES, type Enemy } from '../data/enemies';
import type { EquipmentItem } from '../data/equipment';
import { BOSS_CHANCE, ZONES, type Zone } from '../data/zones';
import type { Card } from '../data/cards';
import type { SaveData } from '../types';
import type { Rng } from './gacha';
import type { Stats } from './stats';
import { DEFAULT_ENCOUNTER_REWARDS, encounterRewards, rollEquipmentDrop } from './battle-rewards';

export const HP_MULTIPLIER = 5;
const CRIT_CHANCE = 0.1;
const POTION_DROP_CHANCE = 0.3;
const DEFEAT_XP_LOSS = 0.1;

/**
 * Statistiche di combattimento del giocatore. `health` è già moltiplicata per HP_MULTIPLIER ed è il massimo dei punti vita.
 * Carta sconosciuta o assente: combattente di riserva con statistiche fisse.
 */
export function playerBattleStats(card?: Card): Stats {
  if (!card) return { attack: 20, health: 100, defense: 15, speed: 15 };
  const s = card.stats;
  return { attack: s.attack, health: s.health * HP_MULTIPLIER, defense: s.defense, speed: s.speed };
}

export function calcDamage(attack: number, defense: number, rng: Rng = Math.random, guaranteedCrit = false) {
  let dmg = attack - defense * 0.6;
  const isCrit = rng() < CRIT_CHANCE || guaranteedCrit;
  if (isCrit) dmg *= 1.5;
  return { dmg: Math.max(3, Math.floor(dmg)), isCrit };
}

export function pickEnemy(zone: Zone, rng: Rng = Math.random): Enemy {
  const boss = ENEMIES.find((e) => e.nome === zone.boss);
  const normals = ENEMIES.filter((e) => e.nome !== boss?.nome);
  const inZone = normals.filter((e) => zone.enemyPool.includes(e.nome));
  const pool = inZone.length > 0 ? inZone : normals;
  const base = boss && rng() < BOSS_CHANCE ? boss : pool[Math.floor(rng() * pool.length)];
  return { ...base, lvl: Math.max(base.lvl, zone.livelloMin) };
}

/** XP necessari per raggiungere il livello dato. */
export function xpToReach(level: number): number {
  return level ** 2 * 100;
}

export function availableZones(playerLevel: number): Zone[] {
  return ZONES.filter((z) => z.livelloMin <= playerLevel);
}

export function resolveBattleZone(zoneId: string | undefined, playerLevel: number): { zone: Zone; allowed: boolean } {
  const zone = ZONES.find((z) => z.id === zoneId) ?? ZONES[0];
  return { zone, allowed: availableZones(playerLevel).includes(zone) };
}

export function nextZone(playerLevel: number, currentId: string): Zone | null {
  const available = availableZones(playerLevel);
  const idx = available.findIndex((z) => z.id === currentId);
  return available[idx + 1] ?? null;
}

export interface VictoryResult {
  save: SaveData;
  baseXpGain: number;
  baseFfGain: number;
  bossXpBonus: number;
  bossFfBonus: number;
  isBoss: boolean;
  equipmentDropChance: number;
  xpGain: number;
  ffGain: number;
  levelUp: boolean;
  potion: boolean;
  drop?: EquipmentItem;
}

export function resolveVictory(
  save: SaveData,
  enemy: Enemy,
  zoneOrMultiplier: Zone | number,
  rng: Rng = Math.random,
): VictoryResult {
  const ffMultiplier = typeof zoneOrMultiplier === 'number' ? zoneOrMultiplier : zoneOrMultiplier.ffRewardMultiplier;
  const rewards = typeof zoneOrMultiplier === 'number' ? DEFAULT_ENCOUNTER_REWARDS : encounterRewards(zoneOrMultiplier, enemy);
  const baseXpGain = Math.floor(enemy.xpDrop * ffMultiplier);
  const baseFfGain = Math.floor((rng() * (enemy.ffMax - enemy.ffMin + 1) + enemy.ffMin) * ffMultiplier);
  const xpGain = baseXpGain + rewards.bossXpBonus;
  const ffGain = baseFfGain + rewards.bossFfBonus;
  const potion = rng() < POTION_DROP_CHANCE;
  const drop = rollEquipmentDrop(rewards, rng);

  let { level, xp } = save;
  xp += xpGain;
  const needed = xpToReach(level + 1);
  let levelUp = false;
  if (xp >= needed) {
    level += 1;
    xp -= needed;
    levelUp = true;
  }
  return { save: { ...save, level, xp }, baseXpGain, baseFfGain,
    bossXpBonus: rewards.bossXpBonus, bossFfBonus: rewards.bossFfBonus,
    isBoss: rewards.isBoss, equipmentDropChance: rewards.equipmentDropChance,
    xpGain, ffGain, levelUp, potion, drop };
}

export function resolveDefeat(save: SaveData): { save: SaveData; lostXp: number } {
  const lostXp = Math.floor(save.xp * DEFEAT_XP_LOSS);
  return { save: { ...save, xp: Math.max(0, save.xp - lostXp) }, lostXp };
}
