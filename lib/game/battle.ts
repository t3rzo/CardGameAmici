import { ENEMIES, ENEMY_ZONE_STATS, TRAINING_ENEMY, type Enemy } from '../data/enemies';
import type { EquipmentItem } from '../data/equipment';
import { BOSS_CHANCE, BATTLE_ZONES, TRAINING_ZONE, ZONES, type Zone } from '../data/zones';
import type { Card } from '../data/cards';
import type { SaveData } from '../types';
import type { GameStore } from './store';
import type { Rng } from './gacha';
import type { Stats } from './stats';
import { equipmentBonuses } from './equipment';
import type { EquipmentOwnership } from './equipment-ownership';
import { DEFAULT_ENCOUNTER_REWARDS, encounterRewards, rollEquipmentDrop } from './battle-rewards';
import { cardLevelMultipliers, clampCardLevel } from './card-mastery';
import { ownedCards, type CollectionData } from './collection';

export const DEFAULT_BATTLE_CARD = 'Michele Castaldo';

/** Se l'URL non specifica `?card=`, sceglie la prima carta posseduta (evita il vicolo cieco dei nuovi giocatori). */
export function resolveBattleCardName(requested: string | undefined, collection: CollectionData): string {
  if (requested && requested.trim().length > 0) return requested;
  const firstOwned = ownedCards(collection)[0]?.card.name;
  return firstOwned ?? DEFAULT_BATTLE_CARD;
}

export const HP_MULTIPLIER = 5;
const CRIT_CHANCE = 0.1;
const POTION_DROP_CHANCE = 0.3;
export const DEFEAT_XP_LOSS = 0;

export interface PlayerBattleStats extends Stats { critChance: number; }

/**
 * Statistiche di combattimento del giocatore. `health` è già moltiplicata per HP_MULTIPLIER ed è il massimo dei punti vita.
 * Il livello della carta (`cardLevel`, 1..50) scala ATT (+4%/lvl) e HP/DIF (+3%/lvl).
 * Carta sconosciuta o assente: combattente di riserva con statistiche fisse.
 */
export function playerBattleStats(card?: Card, ownership?: EquipmentOwnership, cardLevel = 1): PlayerBattleStats {
  if (!card) return { attack: 20, health: 100, defense: 15, speed: 15, critChance: CRIT_CHANCE };
  const s = card.stats;
  const bonus = equipmentBonuses(card.name, ownership);
  const lv = clampCardLevel(cardLevel);
  const mult = cardLevelMultipliers(lv);
  const rawAttack = s.attack + bonus.attack;
  const rawHealth = s.health * HP_MULTIPLIER + bonus.health;
  const rawDefense = s.defense + bonus.defense;
  return {
    attack: Math.max(1, lv === 1 ? rawAttack : Math.round(rawAttack * mult.attack)),
    health: Math.max(1, lv === 1 ? rawHealth : Math.round(rawHealth * mult.health)),
    defense: Math.max(0, lv === 1 ? rawDefense : Math.round(rawDefense * mult.defense)),
    speed: Math.max(0, s.speed + bonus.speed),
    critChance: Math.min(1, Math.max(0, CRIT_CHANCE + bonus.crit)),
  };
}

export function calcDamage(attack: number, defense: number, rng: Rng = Math.random, guaranteedCrit = false, critChance = CRIT_CHANCE) {
  let dmg = attack - defense * 0.6;
  const isCrit = rng() < Math.min(1, Math.max(0, critChance)) || guaranteedCrit;
  if (isCrit) dmg *= 1.5;
  return { dmg: Math.max(3, Math.floor(dmg)), isCrit };
}

export function pickEnemy(zone: Zone, rng: Rng = Math.random): Enemy {
  if (zone.id === TRAINING_ZONE.id) return { ...TRAINING_ENEMY, stats: { ...TRAINING_ENEMY.stats } };
  const boss = ENEMIES.find((e) => e.nome === zone.boss);
  const normals = ENEMIES.filter((e) => e.nome !== boss?.nome);
  const inZone = normals.filter((e) => zone.enemyPool.includes(e.nome));
  const pool = inZone.length > 0 ? inZone : normals;
  const base = boss && rng() < BOSS_CHANCE ? boss : pool[Math.floor(rng() * pool.length)];
  const stats = ENEMY_ZONE_STATS[zone.id]?.[base.nome] ?? base.stats;
  return { ...base, stats: { ...stats }, lvl: Math.max(base.lvl, zone.livelloMin) };
}

/** XP necessari per raggiungere il livello dato. */
export function xpToReach(level: number): number {
  return level ** 2 * 100;
}

export function availableZones(playerLevel: number): Zone[] {
  return ZONES.filter((z) => z.livelloMin <= playerLevel);
}

export function resolveBattleZone(zoneId: string | undefined, playerLevel: number): { zone: Zone; allowed: boolean } {
  const zone = BATTLE_ZONES.find((z) => z.id === zoneId) ?? ZONES[0];
  return { zone, allowed: zone.id === TRAINING_ZONE.id || availableZones(playerLevel).includes(zone) };
}

export function nextZone(playerLevel: number, currentId: string): Zone | null {
  if (currentId === TRAINING_ZONE.id) return null;
  const available = availableZones(playerLevel);
  const idx = available.findIndex((z) => z.id === currentId);
  return available[idx + 1] ?? null;
}

export interface RewardScale {
  xpFactor: number;
  ffFactor: number;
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
  rewardScale?: RewardScale;
}

function scalePositive(raw: number, factor: number): number {
  if (raw <= 0) return 0;
  if (factor >= 1) return raw;
  return Math.max(1, Math.floor(raw * factor));
}

export function resolveVictory(
  save: SaveData,
  enemy: Enemy,
  zoneOrMultiplier: Zone | number,
  rng: Rng = Math.random,
  rewardScale?: RewardScale,
): VictoryResult {
  const ffMultiplier = typeof zoneOrMultiplier === 'number' ? zoneOrMultiplier : zoneOrMultiplier.ffRewardMultiplier;
  const rewards = typeof zoneOrMultiplier === 'number' ? DEFAULT_ENCOUNTER_REWARDS : encounterRewards(zoneOrMultiplier, enemy);
  const rawBaseXp = Math.floor(enemy.xpDrop * ffMultiplier);
  const rawBaseFf = Math.floor((rng() * (enemy.ffMax - enemy.ffMin + 1) + enemy.ffMin) * ffMultiplier);
  const xpFactor = rewardScale ? Math.min(1, Math.max(0, rewardScale.xpFactor)) : 1;
  const ffFactor = rewardScale ? Math.min(1, Math.max(0, rewardScale.ffFactor)) : 1;
  const scaled = xpFactor < 1 || ffFactor < 1;
  const baseXpGain = scaled ? scalePositive(rawBaseXp, xpFactor) : rawBaseXp;
  const bossXpBonus = scaled ? scalePositive(rewards.bossXpBonus, xpFactor) : rewards.bossXpBonus;
  const baseFfGain = scaled ? scalePositive(rawBaseFf, ffFactor) : rawBaseFf;
  const bossFfBonus = scaled ? scalePositive(rewards.bossFfBonus, ffFactor) : rewards.bossFfBonus;
  const xpGain = baseXpGain + bossXpBonus;
  const ffGain = baseFfGain + bossFfBonus;
  const potion = rng() < POTION_DROP_CHANCE;
  const drop = rollEquipmentDrop(rewards, rng);

  let { level, xp } = save;
  xp += xpGain;
  let levelUp = false;
  while (xp >= xpToReach(level + 1)) {
    xp -= xpToReach(level + 1);
    level += 1;
    levelUp = true;
  }
  return {
    save: { ...save, level, xp },
    baseXpGain,
    baseFfGain,
    bossXpBonus,
    bossFfBonus,
    isBoss: rewards.isBoss,
    equipmentDropChance: rewards.equipmentDropChance,
    xpGain,
    ffGain,
    levelUp,
    potion,
    drop,
    ...(scaled ? { rewardScale: { xpFactor, ffFactor } } : {}),
  };
}

export function resolveDefeat(save: SaveData): { save: SaveData; lostXp: number } {
  return { save: { ...save }, lostXp: 0 };
}

type BattleProgress = Pick<GameStore, 'updateSave' | 'earn' | 'updateItems' | 'recordBattleWin'> & {
  snapshot(): { save: SaveData };
};

type BattleSettlement =
  | { training: true; victory: boolean }
  | { victory: true; result: VictoryResult }
  | { victory: false; lostXp: number };

/** Unico confine degli effetti persistenti: la prova esce prima di qualsiasi premio o penalità. */
export function applyBattleOutcome(
  game: BattleProgress,
  enemy: Enemy,
  zone: Zone,
  victory: boolean,
  rng: Rng = Math.random,
  rewardScale?: RewardScale,
): BattleSettlement {
  if (zone.id === TRAINING_ZONE.id) return { training: true, victory };
  if (victory) {
    const result = resolveVictory(game.snapshot().save, enemy, zone, rng, rewardScale);
    game.updateSave(() => result.save);
    game.earn(result.ffGain);
    if (result.potion) game.updateItems(i => ({ ...i, potions: (i.potions ?? 0) + 1 }));
    if (result.drop) {
      const drop = result.drop;
      game.updateItems(i => ({ ...i, inventory: [...(i.inventory ?? []), drop] }));
    }
    game.recordBattleWin();
    return { victory: true, result };
  }
  const defeat = resolveDefeat(game.snapshot().save);
  game.updateSave(() => defeat.save);
  return { victory: false, lostXp: defeat.lostXp };
}
