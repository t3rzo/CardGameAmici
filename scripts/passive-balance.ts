/** Offline diagnostics, not production combat or human/PvP balance evidence. */
import {calcDamage,playerBattleStats,pickEnemy} from '../lib/game/battle';
import {ZONES} from '../lib/data/zones';
import {findCard} from '../lib/data/cards';
import type {Stats} from '../lib/game/stats';
import * as m from '../lib/game/michele-passives';
import * as d from '../lib/game/michele-bruno-passives';
import * as s from '../lib/game/stepan-cesarini-passives';
import * as a from '../lib/game/antonio-passives';
import * as u from '../lib/game/ugo-cesarini-passives';
import * as r from '../lib/game/roster-passives';

export const PASSIVE_CAST=['Michele Castaldo','Michele e Bruno','Stepan e Cesarini','Antonio Marino','Ugo e Cesarini'] as const;
export const PROFILES={sparring:{health:300,attack:40,defense:20,speed:40},pressure:{health:500,attack:60,defense:20,speed:40},endurance:{health:1200,attack:35,defense:20,speed:40}} satisfies Record<string,Stats>;
export interface TrialOptions {name:string;seed?:number;enemy?:Stats;player?:Stats;first?:'player'|'enemy';crit?:boolean;critChance?:number;startHp?:number;trace?:boolean;random?:()=>number;wagerPolicy?:'finisher'|'cost-only'}
export function passiveTrial(o:TrialOptions){
 const base=o.player??{health:300,attack:52,defense:20,speed:40}, enemy=o.enemy??PROFILES.sparring;
 let hp=o.startHp??base.health,ehp=enemy.health,seed=o.seed??1,actions=0,turns=0,damage=0,healing=0,selfDamage=0;
 let M=m.createMichelePassives(o.name),D=d.createMicheleBrunoPassives(o.name),S=s.createStepanCesariniPassives(o.name),A=a.createAntonioPassives(o.name),U=u.createUgoPassives(o.name);
 let R=r.createRosterPassives(o.name);
 const events:Record<string,number>={},trace:string[]=[];
 const event=(key:string)=>{events[key]=(events[key]??0)+1;};
 const heal=(before:number,after:number)=>{healing+=Math.max(0,after-before);};
 const rng=o.random??(()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;});
 const hitRng=o.crit===false?()=>1:rng;
 const stats=()=>r.rosterStats(u.ugoStats(a.antonioStats(d.duoStats(m.passiveStats(base,M),D),A,!!A),U),R);
 const settle=(before:number)=>{
  const reunion=s.resolveRimpatriata(S,hp,ehp,base.health,Math.max(0,before-hp));S=reunion.state;heal(hp,reunion.playerHp);hp=reunion.playerHp;if(reunion.activated)event('reunion');
  const canine=a.checkCanineActivation(A,hp,ehp,base.health,Math.max(0,before-hp));A=canine.state;if(canine.activated){event('canine');A=a.completeCanineActivation(A);}
 };
 const enemyAction=()=>{
  if(hp<=0||ehp<=0)return;
  const before=hp;
  const hit=calcDamage(a.canineEnemyAttack(enemy.attack,A),stats().defense,hitRng);
  const response=m.resolveMicheleResponse(M,hit.dmg,hp,ehp,base.health,null);M=response.state;hp=response.playerHp;ehp=response.enemyHp;
  if(R){const resolved=r.resolveRosterResponse(R,hit.dmg,before,ehp,base.health);R=resolved.state;hp=resolved.playerHp;ehp=resolved.enemyHp;healing+=resolved.healed;damage+=resolved.reflected;for(const e of resolved.events)event(e.kind);}
  if(response.founderActivated)event('founder');
  const bleedBefore=ehp,bleed=a.resolveCanineBleed(A,ehp,enemy.health);A=bleed.state;ehp=bleed.enemyHp;damage+=Math.min(Math.max(0,bleedBefore),bleed.damage);if(bleed.damage)event('bleed-tick');
  if(hp>0&&ehp>0){D=d.queueBreeze(D,Math.max(0,before-hp),base.health);if(U){const regen=u.recoverUgoDamage(U,before,hp,base.health,ehp,'enemy');heal(hp,regen.playerHp);hp=regen.playerHp;if(regen.healed)event('regen');}}
  settle(before);
  if(hp>0&&ehp>0&&M?.form==='charging'){const ss=m.completeMicheleTransformation(M,hp,base.health);M=ss.state;heal(hp,ss.playerHp);hp=ss.playerHp;event('ss3');}
  if(o.trace)trace.push(`enemy: HP ${hp}; enemy ${ehp}`);
 };
 if(o.first==='enemy')enemyAction();
 while(hp>0&&ehp>0&&turns<120){
  turns++;
  if(U){const start=u.beginUgoTurn(U,hp,base.health,ehp,rng);U=start.state;heal(hp,start.playerHp);hp=start.playerHp;if(start.slot)event('slot-'+start.slot.kind);if(start.lethal){event('deadline');break;}}
  const breeze=d.consumeBreeze(D,hp,base.health,ehp);D=breeze.state;heal(hp,breeze.playerHp);hp=breeze.playerHp;if(breeze.healed)event('breeze');
  const canine=a.beginAntonioTurn(A);A=canine.state;
  for(let n=0;n<(canine.rapidity?2:1)&&hp>0&&ehp>0;n++){
   if(U){if(o.wagerPolicy==='cost-only'?u.canAutoUltima(U,hp,base.health):u.canAutoUltimaFinisher(U,hp,base.health,base,ehp,enemy.defense)){const coin=u.useUltima(U,hp,base.health,rng);U=coin.state;selfDamage+=coin.cost;heal(Math.max(0,hp-coin.cost),coin.playerHp);hp=coin.playerHp;event(coin.heads?'ultima-heads':'ultima-tails');}
    const die=u.rollUgoDie(U,hp,base.health,rng);U=die.state;heal(hp,die.playerHp);hp=die.playerHp;if(die.opened)event('domain');U=u.markUgoAction(U);}
   const before=hp,enemyBefore=ehp,hit=calcDamage(stats().attack,enemy.defense,hitRng,false,u.ugoCritChance(o.critChance??.1,U));
   const third=m.resolveMicheleAttack(M,hit.dmg);M=third.state;if(third.empowered)event('third');
   if(A){A=a.consumePopolano(A);event('popolano');}
   const rosterAttack=R?r.resolveRosterAttack(R,third.damage,hp,ehp,base.health,enemy.health):null;
   const direct=rosterAttack?{...rosterAttack,state:S,selfDamage:0,empowered:false}:s.resolveStepanAttack(S,third.damage,hp,ehp);
   if(rosterAttack){R=rosterAttack.state;healing+=rosterAttack.healed;for(const e of rosterAttack.events)event(e.kind);}
   S=direct.state;hp=direct.playerHp;ehp=direct.enemyHp;selfDamage+=direct.selfDamage;damage+=Math.min(enemyBefore,direct.damage);actions++;if(direct.empowered)event('confusion');
   A=a.applyCanineBleed(A,hp,ehp);
   if(U){const gain=u.recordUgoHit(U,hit.isCrit,hp,base.health,ehp);U=gain.state;heal(hp,gain.playerHp);hp=gain.playerHp;}
   const completed=D?.completed;D=d.recordDuoAction(D,'attack');if(!completed&&D?.completed)event('tasks');
   settle(before);
   if(o.trace)trace.push(`attack ${actions}: HP ${hp}; enemy ${ehp}; damage ${direct.damage}`);
  }
  A=a.endAntonioTurn(A);
  enemyAction();
 }
 return {winner:hp<=0?'enemy':ehp<=0?'player':'unfinished',hp:Math.max(0,hp),enemyHp:Math.max(0,ehp),turns,actions,damage,healing,selfDamage,events,trace};
}

export function passiveBalanceReport(samples=200){
 const rows=[];
 const encounters=Object.fromEntries(ZONES.slice(0,2).flatMap(zone=>[false,true].map(boss=>[`${zone.id}/${boss?'boss':'normal'}`,pickEnemy(zone,()=>boss?0:.99).stats])));
 for(const statsMode of ['equal','collection','encounter'] as const)for(const [profile,enemy] of Object.entries(statsMode==='encounter'?encounters:PROFILES))for(const first of ['player','enemy'] as const)for(const name of PASSIVE_CAST){
  const player=statsMode!=='equal'?playerBattleStats(findCard(name)):undefined;
  if(statsMode==='encounter'&&first!==(player!.speed>=enemy.speed?'player':'enemy'))continue;
  const trials=Array.from({length:samples},(_,i)=>passiveTrial({name,enemy,player,first,seed:Math.imul(i+1,2654435761)>>>0}));
  const avg=(key:'turns'|'actions'|'healing'|'selfDamage')=>Number((trials.reduce((sum,t)=>sum+t[key],0)/samples).toFixed(2));
  const triggers:Record<string,number>={};for(const t of trials)for(const e of Object.keys(t.events))triggers[e]=(triggers[e]??0)+1;
  rows.push({statsMode,profile,first,name,wins:trials.filter(t=>t.winner==='player').length,unfinished:trials.filter(t=>t.winner==='unfinished').length,turns:avg('turns'),actions:avg('actions'),healing:avg('healing'),selfDamage:avg('selfDamage'),triggers});
 }
 return {note:'Production helper diagnostics; no active skills, gear, rewards or storage. Different collection rarities are not normalized PvP. Not human fun evidence.',samplesPerRow:samples,matches:rows.length*samples,rows};
}
if(process.argv[1]?.endsWith('passive-balance.ts'))console.log(JSON.stringify(passiveBalanceReport(),null,2));
