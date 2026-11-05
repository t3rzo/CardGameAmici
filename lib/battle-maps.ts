import catalog from './data/battle-maps.json';

export interface BattleMap { id:string; src:string; godotTexture:string; sha256:string }
export interface BattleMapZone { id:string; title:string; normal:BattleMap; boss?:BattleMap }
export const BATTLE_MAPS:readonly BattleMapZone[]=catalog.zones;

/** Presentation only: the encounter resolver supplies isBoss, never HP or rarity. */
export function getBattleMap(zoneId:string,isBoss:boolean):BattleMap {
  const zone=BATTLE_MAPS.find(zone=>zone.id===zoneId);
  if(!zone)return BATTLE_MAPS[0].normal;
  return isBoss&&zone.boss?zone.boss:zone.normal;
}
