/** Reproducible rollout checks, not human fun or normalized PvP certification. */
import {ROSTER_PASSIVES} from '../lib/data/roster-passives';
import {ZONES} from '../lib/data/zones';
import {ENEMIES,ENEMY_ZONE_STATS} from '../lib/data/enemies';
import {findCard} from '../lib/data/cards';
import {playerBattleStats} from '../lib/game/battle';
import {passiveTrial,PROFILES} from './passive-balance';

export function rosterBalanceReport(samples=100){
 const rows=[];
 for(const [profile,enemy] of Object.entries(PROFILES))for(const first of ['player','enemy'] as const)for(const name of Object.keys(ROSTER_PASSIVES)){
  const trials=Array.from({length:samples},(_,i)=>passiveTrial({name,enemy,first,seed:(Math.imul(i+1,2654435761)+20261115)>>>0}));
  rows.push({profile,first,name,wins:trials.filter(t=>t.winner==='player').length,unfinished:trials.filter(t=>t.winner==='unfinished').length,actions:Number((trials.reduce((a,t)=>a+t.actions,0)/samples).toFixed(2)),invalid:trials.filter(t=>![t.hp,t.enemyHp,t.healing].every(Number.isFinite)||t.hp<0||t.hp>300||t.enemyHp<0).length});
 }
 const encounters=[];
 for(const zone of ZONES)for(const enemyName of new Set([...zone.enemyPool,...(zone.boss?[zone.boss]:[])]))for(const name of Object.keys(ROSTER_PASSIVES)){
  const source=ENEMIES.find(e=>e.nome===enemyName)!;
  const enemy=ENEMY_ZONE_STATS[zone.id]?.[enemyName]??source.stats,player=playerBattleStats(findCard(name)),first=player.speed>=enemy.speed?'player':'enemy';
  const trials=Array.from({length:samples},(_,i)=>passiveTrial({name,enemy,player,first,seed:(Math.imul(i+1,2654435761)+20261115)>>>0}));
  encounters.push({zone:zone.id,enemy:enemyName,name,first,wins:trials.filter(t=>t.winner==='player').length,unfinished:trials.filter(t=>t.winner==='unfinished').length,invalid:trials.filter(t=>![t.hp,t.enemyHp,t.healing].every(Number.isFinite)||t.hp<0||t.hp>player.health||t.enemyHp<0).length});
 }
 return {note:'Twenty new passive identities. Equal synthetic stats and current unequipped collection cards against every real zone enemy; no gear/save/reward mutation. Rarity/initiative advantages remain. Not normalized PvP or human fun evidence.',samplesPerRow:samples,matches:(rows.length+encounters.length)*samples,rows,encounters};
}
if(process.argv[1]?.endsWith('roster-balance.ts'))console.log(JSON.stringify(rosterBalanceReport(),null,2));
