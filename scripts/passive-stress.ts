/** Release diagnostics only; synthetic scaling is not equipment balance or PvP. */
import {PASSIVE_CAST,PROFILES,passiveTrial} from './passive-balance';
import {ZONES} from '../lib/data/zones';
import {ENEMIES,ENEMY_ZONE_STATS} from '../lib/data/enemies';
import {findCard} from '../lib/data/cards';
import {playerBattleStats} from '../lib/game/battle';

export function passiveStressReport(samples=100){
 const rows=[];
 for(const scale of [.5,1,2])for(const hpFraction of [.15,.4,1])for(const critChance of [.1,.25])for(const first of ['player','enemy'] as const)for(const [profile,fixture] of Object.entries(PROFILES))for(const name of PASSIVE_CAST){
  const player={health:Math.floor(300*scale),attack:52*scale,defense:20*scale,speed:40};
  const enemy={...fixture,health:Math.floor(fixture.health*scale),attack:fixture.attack*scale,defense:fixture.defense*scale};
  let wins=0,unfinished=0,deadline=0,heads=0,actions=0,invalid=0;
  for(let i=0;i<samples;i++){
   const t=passiveTrial({name,player,enemy,startHp:Math.max(1,Math.floor(player.health*hpFraction)),first,critChance,seed:(Math.imul(i+1,2654435761)+20261114)>>>0});
   wins+=Number(t.winner==='player');unfinished+=Number(t.winner==='unfinished');deadline+=Number(!!t.events.deadline);heads+=Number(!!t.events['ultima-heads']);actions+=t.actions;
   invalid+=Number(![t.hp,t.enemyHp,t.healing,t.selfDamage].every(Number.isFinite)||t.hp>player.health||t.hp<0||t.enemyHp<0);
  }
  rows.push({scale,hpFraction,critChance,first,profile,name,wins,unfinished,deadline,heads,invalid,actions:Number((actions/samples).toFixed(2))});
 }
 const encounters=[];
 for(const zone of ZONES)for(const enemyName of new Set([...zone.enemyPool,...(zone.boss?[zone.boss]:[])]))for(const name of PASSIVE_CAST){
  const source=ENEMIES.find(e=>e.nome===enemyName)!;
  const enemy=ENEMY_ZONE_STATS[zone.id]?.[enemyName]??source.stats;
  const player=playerBattleStats(findCard(name));const first=player.speed>=enemy.speed?'player':'enemy';
  let wins=0,unfinished=0;
  for(let i=0;i<samples;i++){const t=passiveTrial({name,player,enemy,first,seed:(Math.imul(i+1,2654435761)+20261114)>>>0});wins+=Number(t.winner==='player');unfinished+=Number(t.winner==='unfinished');}
  encounters.push({zone:zone.id,enemy:enemyName,name,first,wins,unfinished});
 }
 return {note:'Holdout seeds; synthetic equal scaling/low HP/crit stress plus every real zone encounter with unequipped collection stats. Not normalized PvP or human fun evidence.',samplesPerRow:samples,matches:(rows.length+encounters.length)*samples,rows,encounters};
}
if(process.argv[1]?.endsWith('passive-stress.ts'))console.log(JSON.stringify(passiveStressReport(),null,2));
