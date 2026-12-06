/** Disposable combat pilot. No storage, rewards or renderer authority. */
import {calcDamage} from './battle';
import {shieldDefense, type ShieldEffect} from './shield';
import {createMichelePassives, passiveStats, resolveMicheleAttack, resolveMicheleResponse, completeMicheleTransformation, type MichelePassives} from './michele-passives';
import type {Stats} from './stats';

export type LabSide='michele'|'bruno';
export type LabMove='attack'|'guard'|'feint'|'furia'|'shield'|'heal'|'immobile'|'riposte'|'punish';
export type LabProfile='pressure'|'counter'|'support';
export const LAB_NAMES:Record<LabSide,string>={michele:'Michele Castaldo',bruno:'Bruno Silvati'};
export const LAB_MOVES:Record<LabMove,{name:string;detail:string}>={
 attack:{name:'Attacca',detail:'Danno normale.'},
 guard:{name:'Guardia',detail:'−35% danni diretti fino al tuo prossimo turno. Finta la rimuove.'},
 feint:{name:'Finta',detail:'80% danni; rimuove Guardia/Immobile prima del colpo.'},
 furia:{name:'Furia',detail:'150% danni. Ricarica: 2 tuoi turni.'},
 shield:{name:'Scudo',detail:'DIF +30% per due attacchi subiti. Ricarica: 3 tuoi turni.'},
 heal:{name:'Rigenerazione',detail:'Recupera 20% HP massimi. Ricarica: 4 tuoi turni.'},
 immobile:{name:'Immobile · sperimentale',detail:'Colpo 150% + Guardia. Colpo subito: carica Riposta; Finta: carica Punizione; supporto: nessuna carica. CD2, condiviso con Scudo (CD3).'},
 riposte:{name:'Riposta · sperimentale',detail:'150% danni + 2× HP persi nella lettura (bonus max 50% HP massimi). Recupera 75% HP sottratti. Costa 1 azione; scade a fine turno.'},
 punish:{name:'Punizione · sperimentale',detail:'Dopo Finta: 150% danni + 1,5× HP persi (bonus max 40% HP massimi). Recupera 75% HP sottratti. Costa 1 azione; scade a fine turno.'},
};
export interface LabFighter {hp:number;maxHp:number;stats:Stats;cooldowns:{furia:number;shield:number;heal:number};guard:boolean;counter:boolean;riposte:boolean;punish:boolean;readDamage:number;shield:ShieldEffect|null;passive:MichelePassives|null}
export interface LabState {fighters:Record<LabSide,LabFighter>;turn:LabSide;ply:number;seed:number;crit:boolean;winner:LabSide|null;log:string[];last:string}
export interface LabOptions {first?:LabSide;passives?:boolean;crit?:boolean;seed?:number}
export function parseLabSeed(value:string):number {return value.trim()&&Number.isFinite(Number(value))?Math.trunc(Number(value)):12345;}
export function otherLabSide(side:LabSide):LabSide{return side==='michele'?'bruno':'michele';}
export function createLab(options:LabOptions={}):LabState {
 const fighter=(side:LabSide):LabFighter=>({hp:300,maxHp:300,stats:{attack:52,defense:20,health:300,speed:40},cooldowns:{furia:0,shield:0,heal:0},guard:false,counter:false,riposte:false,punish:false,readDamage:0,shield:null,passive:side==='michele'&&options.passives?createMichelePassives('Michele Castaldo'):null});
 return {fighters:{michele:fighter('michele'),bruno:fighter('bruno')},turn:options.first??'michele',ply:0,seed:options.seed??12345,crit:options.crit??false,winner:null,log:[],last:'Fixture a statistiche uguali: nessun premio o salvataggio.'};
}
function cooldownKey(move:LabMove){return move==='immobile'?'shield':move==='furia'||move==='shield'||move==='heal'?move:null;}
export function legalLabMoves(s:LabState):LabMove[]{
 if(s.winner)return [];
 const a=s.fighters[s.turn];
 const pool:LabMove[]=s.turn==='michele'?['attack','guard','feint','furia','shield']:['attack','guard','feint','shield','heal','immobile',...(a.riposte?['riposte' as const]:[]),...(a.punish?['punish' as const]:[])];
 return pool.filter(m=>{const key=cooldownKey(m);return !key||a.cooldowns[key]===0;});
}
export function actLab(source:LabState,side:LabSide,move:LabMove,expectedPly=source.ply):LabState {
 if(source.turn!==side||source.ply!==expectedPly||!legalLabMoves(source).includes(move))return source;
 const s=structuredClone(source), target=otherLabSide(side), a=s.fighters[side], d=s.fighters[target];
 const events:string[]=[`${LAB_NAMES[side]}: ${LAB_MOVES[move].name}.`];
 const key=cooldownKey(move);
 if(key)a.cooldowns[key]=move==='furia'||move==='immobile'?2:move==='heal'?4:3;
 if(move==='guard'||move==='immobile'){
  a.guard=true;a.counter=move==='immobile';
  events.push(move==='immobile'?'Immobile sperimentale: colpo150% + Guardia. Attacco subito concede Riposta; Finta concede Punizione; supporto nega entrambe.':'Guardia: riduzione 35% fino al prossimo turno proprio.');
 }else if(move==='shield'){
  a.shield={defenseBonus:.3,remainingTurns:2};events.push('Scudo: prossimi due attacchi subiti.');
 }else if(move==='heal'){
  const heal=Math.min(a.maxHp-a.hp,Math.floor(a.maxHp*.2));a.hp+=heal;events.push(`Recupero effettivo: ${heal} HP.`);
 }
 if(move==='attack'||move==='feint'||move==='furia'||move==='riposte'||move==='immobile'||move==='punish'){
  const feint=move==='feint';
  const readFeint=feint&&d.counter;
  if(feint&&(d.guard||d.counter)){d.guard=false;d.counter=false;events.push('Finta rimuove la posizione difensiva prima del colpo.');}
  const rng=()=>{if(!s.crit)return 1;s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;};
  const attack=passiveStats(a.stats,a.passive), defense=passiveStats(d.stats,d.passive);
  const hit=calcDamage(attack.attack,shieldDefense(defense.defense,d.shield),rng);
  const multiplier=move==='riposte'||move==='punish'||move==='furia'||move==='immobile'?1.5:feint?.8:1;
  const readBonus=move==='riposte'?Math.min(a.readDamage*2,a.maxHp*.5):move==='punish'?Math.min(a.readDamage*1.5,a.maxHp*.4):0;
  const direct=resolveMicheleAttack(a.passive,Math.floor(hit.dmg*multiplier)+Math.floor(readBonus));a.passive=direct.state;
  const dmg=d.guard?Math.max(3,Math.floor(direct.damage*.65)):direct.damage;
  if(d.shield){d.shield=d.shield.remainingTurns>1?{...d.shield,remainingTurns:d.shield.remainingTurns-1}:null;}
  const hpBefore=d.hp;
  const response=resolveMicheleResponse(d.passive,dmg,d.hp,a.hp,d.maxHp,null);
  d.hp=Math.max(0,response.playerHp);d.passive=response.state;
  events.push(`${dmg} danni${hit.isCrit?' critici':''}${direct.empowered?' · Il Terzo +33%':''}${d.guard?' · Guardia applicata':''}.`);
  if(response.founderActivated)events.push('Fondatore: Michele Castaldo sopravvive a 1 HP.');
  if(d.hp>0&&d.counter&&!feint){d.riposte=true;d.readDamage=Math.max(0,hpBefore-d.hp);events.push('Bruno Silvati guadagna Riposta sperimentale per il prossimo turno.');}
  if(d.hp>0&&readFeint&&!d.riposte){d.punish=true;d.readDamage=Math.max(0,hpBefore-d.hp);events.push('Finta nega Riposta, ma Bruno Silvati legge l’apertura: Punizione sperimentale disponibile.');}
  if(d.hp>0&&(move==='riposte'||move==='punish')){
   const recovered=Math.min(a.maxHp-a.hp,Math.floor(Math.max(0,hpBefore-d.hp)*.75));
   a.hp+=recovered;if(recovered)events.push(`Recupero dalla risposta: ${recovered} HP (75% degli HP realmente sottratti).`);
  }
  if(d.hp>0&&a.hp>0&&d.passive?.form==='charging'){
   const transformed=completeMicheleTransformation(d.passive,d.hp,d.maxHp);d.passive=transformed.state;d.hp=transformed.playerHp;
   events.push(`SS3: +${transformed.healed} HP; ATK +66%, DIF +33%.`);
  }
  if(d.hp===0)s.winner=side;
 }
 if(a.riposte&&move!=='riposte')events.push('Riposta non usata: opportunità scaduta.');
 if(a.punish&&move!=='punish')events.push('Punizione non usata: opportunità scaduta.');
 a.riposte=false;a.punish=false;a.readDamage=0;s.ply++;
 if(!s.winner){
  s.turn=target;d.guard=false;d.counter=false;
  for(const cd of ['furia','shield','heal'] as const)d.cooldowns[cd]=Math.max(0,d.cooldowns[cd]-1);
 }else events.push(`Scontro concluso: ${LAB_NAMES[side]}. Nessun premio.`);
 s.last=events.join(' ');s.log=[s.last,...s.log].slice(0,80);return s;
}
/** Scripted public-state policies, not a human-fun or PvP balance oracle. */
export function chooseLabMove(s:LabState,profile:LabProfile):LabMove {
 const moves=legalLabMoves(s), a=s.fighters[s.turn], d=s.fighters[otherLabSide(s.turn)];
 if(moves.includes('riposte'))return 'riposte';
 if(moves.includes('punish'))return 'punish';
 if(profile==='support'&&d.counter)return moves.includes('shield')&&!a.shield?'shield':'guard';
 if(profile!=='pressure'&&moves.includes('immobile'))return 'immobile';
 if(profile!=='pressure'&&a.hp<=a.maxHp*.8&&moves.includes('heal'))return 'heal';
 if(d.guard)return 'feint';
 if(profile==='support'&&moves.includes('shield')&&!a.shield)return 'shield';
 if(moves.includes('furia'))return 'furia';
 return 'attack';
}
