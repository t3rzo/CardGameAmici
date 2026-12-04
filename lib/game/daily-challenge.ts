/** Sfida del Giorno: scontro tattico deterministico con seed giornaliero condiviso da tutti i giocatori. */
import { ENEMIES, ENEMY_ZONE_STATS, type Enemy } from '../data/enemies';
import { ZONES, type Zone } from '../data/zones';
import { terrainForZone, type ZoneTerrain } from './arena-rules';
import { createSeededRng, normalizeSeed } from './engine';
import { DEFAULT_COST_CAP } from './squad';

export interface DailyChallengeSpec {
  day: string;
  seed: number;
  title: string;
  zone: Zone;
  enemy: Enemy;
  terrain: ZoneTerrain;
  costCap: number;
  rewardFragments: number;
  rewardDust: number;
}

export function isoDayFromTimestamp(now: number): string {
  const d = new Date(now);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Genera in modo deterministico la Sfida del Giorno a partire dalla data ISO (YYYY-MM-DD). */
export function dailyChallengeForDay(day: string): DailyChallengeSpec {
  const seed = normalizeSeed(`cardgameamici-daily-${day}`);
  const rng = createSeededRng(seed);
  const zone = ZONES[Math.floor(rng() * ZONES.length)];
  const boss = ENEMIES.find((e) => e.nome === zone.boss) ?? ENEMIES[0];
  const zoneStats = ENEMY_ZONE_STATS[zone.id]?.[boss.nome] ?? boss.stats;
  const enemy: Enemy = {
    ...boss,
    lvl: Math.max(boss.lvl, zone.livelloMin),
    stats: {
      attack: Math.round(zoneStats.attack * 1.05),
      health: Math.round(zoneStats.health * 1.05),
      defense: Math.round(zoneStats.defense * 1.05),
      speed: zoneStats.speed,
    },
  };
  const terrain = terrainForZone(zone.id);
  const costCap = DEFAULT_COST_CAP;
  return {
    day,
    seed,
    title: `Sfida del Giorno · ${zone.nome}`,
    zone,
    enemy,
    terrain,
    costCap,
    rewardFragments: 120,
    rewardDust: 30,
  };
}

export function scoreDailyChallenge(turns: number, remainingHpRatio: number): number {
  const turnScore = Math.max(100, 1000 - Math.max(1, turns) * 25);
  const hpBonus = Math.round(Math.max(0, Math.min(1, remainingHpRatio)) * 300);
  return turnScore + hpBonus;
}
