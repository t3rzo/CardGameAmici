import {ROSTER_PASSIVES,type RosterPassive,type RosterRule,type RosterFX} from '../data/roster-passives';
import type {Stats} from './stats';

export const MARCO_IRA_MS = 2950;
export const MARCO_IRA_IMPACT_MS = 2520;
export interface RosterState {name:string;attacks:number;responses:number;used:readonly string[];marcoCompletedTurns?:number;marcoActiveTurn?:number;marcoAttackedThisTurn?:boolean}
export interface RosterEvent {kind:RosterFX;label:string}
export function createRosterPassives(name:string):RosterState|null {
 return Object.hasOwn(ROSTER_PASSIVES,name)?{name,attacks:0,responses:0,used:[],...(name==='Marco Manna'?{marcoCompletedTurns:0,marcoActiveTurn:1,marcoAttackedThisTurn:false}:{})}:null;
}
const kit=(s:RosterState|null)=>s?ROSTER_PASSIVES[s.name]??[]:[];
const due=(n:number,every:number,opening?:number)=>opening!==undefined?n<=opening:n%every===0;
// All catalog percentages are exact to a basis point before final integer flooring.
const portion=(value:number,pct:number)=>Math.floor(value*Math.round(pct*10000)/10000);
const stacks=(s:RosterState,r:Extract<RosterRule,{kind:'growth'}>)=>Math.min(r.stacks,Math.floor(s.attacks/r.every));
const isMarco=(s:RosterState|null):s is RosterState=>s?.name==='Marco Manna';
export function isMarcoRageActive(s:RosterState|null):boolean {
 if(!isMarco(s))return false;
 const rage=kit(s).find(p=>p.rule.kind==='rage');
 return !!rage&&s.used.includes(rage.id);
}
export function isMarcoIraReady(s:RosterState|null,playerHp:number,enemyHp:number):boolean {
 if(!isMarco(s)||playerHp<=0||enemyHp<=0||!s.marcoAttackedThisTurn)return false;
 const rage=kit(s).find(p=>p.rule.kind==='rage');
 return !!rage&&rage.rule.kind==='rage'&&(s.marcoActiveTurn??0)===rage.rule.afterTurns&&!s.used.includes(rage.id);
}
export function beginRosterPlayerTurn(s:RosterState|null):RosterState|null {
 if(!isMarco(s))return s;
 return {...s,marcoActiveTurn:(s.marcoCompletedTurns??0)+1,marcoAttackedThisTurn:false};
}
function markMarcoAttackTurn(s:RosterState|null):RosterState|null {
 if(!isMarco(s)||s.marcoAttackedThisTurn)return s;
 const turn=s.marcoActiveTurn??((s.marcoCompletedTurns??0)+1);
 return {...s,marcoActiveTurn:turn,marcoCompletedTurns:turn,marcoAttackedThisTurn:true};
}
function marcoModifiers(s:RosterState|null){
 if(!isMarco(s))return {attack:0,defense:0};
 const cooking=kit(s).find(p=>p.rule.kind==='cooking');
 const rage=kit(s).find(p=>p.rule.kind==='rage');
 if(!cooking||cooking.rule.kind!=='cooking'||!rage||rage.rule.kind!=='rage')return {attack:0,defense:0};
 const c=cooking.rule,rageDone=s.used.includes(rage.id),turn=s.marcoActiveTurn??((s.marcoCompletedTurns??0)+1);
 if(rageDone)return {attack:rage.rule.attackBonus,defense:rage.rule.defenseBonus};
 if(turn<=c.prepareTurns)return {attack:c.attackPenalty,defense:c.defensePenalty};
 if(turn<=c.prepareTurns+c.poweredTurns)return {attack:c.attackBonus,defense:c.defenseBonus};
 return {attack:0,defense:0};
}
export function rosterStats<T extends Stats>(base:T,s:RosterState|null):T {
 let attack=0;for(const p of kit(s))if(p.rule.kind==='growth')attack+=stacks(s!,p.rule)*p.rule.attack;
 const marco=marcoModifiers(s);attack+=marco.attack;
 const defense=marco.defense;
 return attack||defense?{...base,attack:base.attack*(1+attack),defense:base.defense*(1+defense)}:base;
}
function strikes(p:RosterPassive,s:RosterState,enemyHp:number,enemyMaxHp:number){
 const r=p.rule;return r.kind==='strike'&&due(s.attacks+1,r.every,r.opening)&&(r.below===undefined||enemyHp<enemyMaxHp*r.below);
}
/** Pure projections shared by action preview and actual resolution. */
export function rosterAttackDamage(s:RosterState|null,damage:number,enemyHp:number,enemyMaxHp:number):number {
 let bonus=0;for(const p of kit(s))if(strikes(p,s!,enemyHp,enemyMaxHp)&&p.rule.kind==='strike')bonus+=p.rule.bonus;
 return Math.max(0,portion(damage,1+bonus));
}
export function rosterIncomingDamage(s:RosterState|null,damage:number):number {
 let reduction=0;for(const p of kit(s))if(p.rule.kind==='ward'&&due(s!.responses+1,p.rule.every,p.rule.opening))reduction+=p.rule.reduction;
 return Math.max(0,portion(damage,1-Math.min(.8,reduction)));
}
export function resolveRosterAttack(s:RosterState|null,damage:number,playerHp:number,enemyHp:number,maxHp:number,enemyMaxHp=enemyHp){
 const events:RosterEvent[]=[];
 if(playerHp<=0||enemyHp<=0)return {state:s,damage:0,playerHp:Math.max(0,playerHp),enemyHp:Math.max(0,enemyHp),healed:0,events};
 const final=rosterAttackDamage(s,damage,enemyHp,enemyMaxHp),removed=Math.min(enemyHp,final);
 let next=s?{...s,attacks:s.attacks+1}:null;
 if(isMarco(next))next=markMarcoAttackTurn(next);
 let healed=0,totalDamage=final,target=Math.max(0,enemyHp-final);
 for(const p of kit(s)){
  const r=p.rule;
  if(strikes(p,s!,enemyHp,enemyMaxHp)&&r.kind==='strike')events.push({kind:p.fx,label:`${p.name} · danni +${Math.round(r.bonus*100)}%`});
  if(r.kind==='growth'&&stacks(next!,r)>stacks(s!,r))events.push({kind:p.fx,label:`${p.name} · ATK +${Math.round(stacks(next!,r)*r.attack*100)}%`});
  if(r.kind==='drain'&&due(next!.attacks,r.every)&&enemyHp>removed){
   const amount=Math.max(0,Math.min(portion(removed,r.pct),portion(maxHp,r.cap),maxHp-playerHp-healed));
   healed+=amount;if(amount)events.push({kind:p.fx,label:`${p.name} · +${amount} HP`});
  }
 }
 if(isMarco(s)&&isMarco(next)){
  const cooking=kit(s).find(p=>p.rule.kind==='cooking');
  if(cooking?.rule.kind==='cooking'&&!s.marcoAttackedThisTurn&&next.marcoCompletedTurns!==s.marcoCompletedTurns){
   const turn=next.marcoCompletedTurns??0;
   if(turn<=cooking.rule.prepareTurns)events.push({kind:'growth',label:`Pasta e Piselli · preparazione ${turn}/${cooking.rule.prepareTurns} turni`});
   if(turn===cooking.rule.prepareTurns&&!next.used.includes(cooking.id)){
    const amount=Math.min(portion(maxHp,cooking.rule.prepareHeal),Math.max(0,maxHp-playerHp-healed));
    healed+=amount;next={...next,used:[...next.used,cooking.id]};
    events.push({kind:'growth',label:`Pasta e Piselli pronta · +${amount} HP · prossimi ${cooking.rule.poweredTurns} turni potenziati`});
   }else if(turn>cooking.rule.prepareTurns&&turn<=cooking.rule.prepareTurns+cooking.rule.poweredTurns){
    events.push({kind:'growth',label:`Pasta e Piselli · turno potenziato ${turn-cooking.rule.prepareTurns}/${cooking.rule.poweredTurns}`});
   }
  }
 }
 return {state:next,damage:totalDamage,playerHp:Math.min(maxHp,playerHp+healed),enemyHp:target,healed,events};
}
export function resolveRosterTurnEnd(s:RosterState|null,playerHp:number,enemyHp:number,maxHp:number){
 const empty={state:s,damage:0,playerHp:Math.max(0,playerHp),enemyHp:Math.max(0,enemyHp),healed:0,events:[] as RosterEvent[]};
 if(!isMarcoIraReady(s,playerHp,enemyHp)||!s)return empty;
 const rage=kit(s).find(p=>p.rule.kind==='rage');
 if(!rage||rage.rule.kind!=='rage')return empty;
 const damage=Math.min(enemyHp,portion(enemyHp,rage.rule.damagePct));
 const healed=Math.min(portion(maxHp,rage.rule.healPct),Math.max(0,maxHp-playerHp));
 return {state:{...s,used:[...s.used,rage.id]},damage,playerHp:Math.min(maxHp,playerHp+healed),enemyHp:Math.max(0,enemyHp-damage),healed,events:[{kind:'surge' as const,label:`Ira del Murcia · pentola lanciata · −${damage} HP · +${healed} HP · ATK +${Math.round(rage.rule.attackBonus*100)}% / DIF +${Math.round(rage.rule.defenseBonus*100)}% permanenti`}]};
}
export function resolveRosterResponse(s:RosterState|null,damage:number,playerHp:number,enemyHp:number,maxHp:number){
 const events:RosterEvent[]=[];
 if(playerHp<=0||enemyHp<=0)return {state:s,damage:0,playerHp:Math.max(0,playerHp),enemyHp:Math.max(0,enemyHp),healed:0,reflected:0,events};
 const final=rosterIncomingDamage(s,damage),lost=Math.min(playerHp,final);
 const next=s?{...s,responses:s.responses+1,used:[...s.used]}:null;
 let hp=Math.max(0,playerHp-final),target=enemyHp,healed=0,reflected=0;
 for(const p of kit(s))if(p.rule.kind==='ward'&&final<damage&&due(next!.responses,p.rule.every,p.rule.opening))events.push({kind:p.fx,label:`${p.name} · ${damage-final} danni evitati`});
 // Lethal damage ends the defender's effects before any recovery or counter.
 if(hp>0)for(const p of kit(s)){
  const r=p.rule;
  if(r.kind==='reflect'&&due(next!.responses,r.every)&&target>0){
   const amount=Math.min(target,portion(lost,r.pct),portion(maxHp,r.cap));target-=amount;reflected+=amount;
   if(amount)events.push({kind:p.fx,label:`${p.name} · ${amount} danni riflessi`});
  }
  if(r.kind==='heal'&&lost>0&&target>0&&!next!.used.includes(p.id)&&hp<maxHp*r.below){
   const amount=Math.max(0,Math.min(portion(maxHp,r.pct),maxHp-hp));hp+=amount;healed+=amount;next!.used.push(p.id);
   if(amount)events.push({kind:p.fx,label:`${p.name} · +${amount} HP`});
  }
 }
 return {state:next,damage:final,playerHp:hp,enemyHp:target,healed,reflected,events};
}
export function rosterPassiveStatus(s:RosterState,id:string):string {
 const p=kit(s).find(p=>p.id===id);if(!p)return '';
 const r=p.rule;
 if(r.kind==='cooking'){
  const turns=s.marcoCompletedTurns??0;
  const rage=kit(s).find(candidate=>candidate.rule.kind==='rage');
  if(s.used.includes(rage?.id??''))return 'Conclusa · bonus permanente attivo';
  if(s.used.includes(id))return `Piatto pronto · ${Math.max(0,Math.min(r.poweredTurns,turns-r.prepareTurns))}/${r.poweredTurns} turni potenziati`;
  return `${Math.min(turns,r.prepareTurns)}/${r.prepareTurns} turni di preparazione · ATK −15% / DIF −5%`;
 }
 if(r.kind==='rage'){
  if(s.used.includes(id))return 'Usata · ATK +50% / DIF +20% permanenti';
  const turns=s.marcoCompletedTurns??0;
  if(turns<r.afterTurns-2)return `Si carica dopo ${Math.min(turns,2)}/2 turni di preparazione`;
  if(turns<r.afterTurns)return `Ira dopo il secondo turno potenziato · ${Math.max(0,turns-(r.afterTurns-2))}/2`;
  return 'Pronta · si attiva a fine turno';
 }
 if(r.kind==='heal')return s.used.includes(id)?'Consumata':'Disponibile';
 if(r.kind==='growth')return `${stacks(s,r)}/${r.stacks} cariche · ATK +${Math.round(stacks(s,r)*r.attack*100)}%`;
 if(r.kind==='strike'&&r.below)return `Bonus sotto il ${Math.round(r.below*100)}% HP nemico`;
 const n=r.kind==='ward'||r.kind==='reflect'?s.responses:s.attacks;
 if('opening'in r&&r.opening)return n>=r.opening?'Conclusa':`${n}/${r.opening} colpi`;
 const ready=r.kind==='ward'?'prossima risposta protetta':r.kind==='reflect'?'prossima risposta con contrattacco':'prossimo attacco potenziato';
 return `${n%r.every}/${r.every} · ${due(n+1,r.every)?ready:'in preparazione'}`;
}
