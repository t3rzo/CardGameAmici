import { ENEMIES, type Enemy } from '../data/enemies';
import { EQUIPMENT, type EquipmentItem } from '../data/equipment';
import { ZONES, type Zone, type ZoneRewards } from '../data/zones';
import type { Rng } from './gacha';

export interface EncounterRewards {
  isBoss: boolean;
  bossXpBonus: number;
  bossFfBonus: number;
  equipmentDropChance: number;
  rarities?: ZoneRewards['rarities'];
}

/** Compatibilità per vecchi chiamanti o configurazioni non riconosciute, senza privilegi boss. */
export const DEFAULT_ENCOUNTER_REWARDS: EncounterRewards = {
  isBoss: false, bossXpBonus: 0, bossFfBonus: 0, equipmentDropChance: .12,
};

export function encounterRewards(zone: Zone, enemy: Enemy): EncounterRewards {
  const canonical = ZONES.find(z => z.id === zone.id && z.boss === zone.boss);
  const policy = canonical?.rewards;
  if (!policy) return DEFAULT_ENCOUNTER_REWARDS;
  const isBoss = !!canonical.boss && enemy.nome === canonical.boss && ENEMIES.some(e => e.nome === canonical.boss);
  return {
    isBoss,
    bossXpBonus: isBoss ? policy.bossXpBonus : 0,
    bossFfBonus: isBoss ? policy.bossFfBonus : 0,
    equipmentDropChance: isBoss ? policy.bossEquipmentChance : policy.equipmentChance,
    rarities: policy.rarities,
  };
}

export function rollEquipmentDrop(
  rewards: EncounterRewards,
  rng: Rng,
  catalog: readonly EquipmentItem[] = EQUIPMENT,
): EquipmentItem | undefined {
  if (rng() >= rewards.equipmentDropChance) return undefined;
  let pool = catalog;
  if (rewards.rarities) {
    const roll = rng() * 100;
    let cumulative = 0;
    const selected = rewards.rarities.find(({ weight }) => { cumulative += weight; return roll < cumulative; });
    if (!selected) return undefined;
    pool = catalog.filter(item => item.rarity === selected.rarity);
  }
  // Non sostituire una rarità priva di oggetti con oggetti fuori fascia.
  return pool.length ? pool[Math.floor(rng() * pool.length)] : undefined;
}
