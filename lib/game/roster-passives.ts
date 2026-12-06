import {ROSTER_PASSIVES,type RosterPassive,type RosterRule,type RosterFX} from '../data/roster-passives';
import type {Stats} from './stats';

export interface RosterState {name:string;attacks:number;responses:number;used:readonly string[]}
export interface RosterEvent {kind:RosterFX;label:string}
export function createRosterPassives(name:string):RosterState|null {
 return Object.hasOwn(ROSTER_PASSIVES,name)?{name,attacks:0,responses:0,used:[]}:null;
}
const kit=(s:RosterState|null)=>s?ROSTER_PASSIVES[s.name]??[]:[];
const due=(n:number,every:number,opening?:number)=>opening!==undefined?n<=opening:n%every===0;
// All catalog percentages are exact to a basis point before final integer flooring.
const portion=(value:number,pct:number)=>Math.floor(value*Math.round(pct*10000)/10000);
const stacks=(s:RosterState,r:Extract<RosterRule,{kind:'growth'}>)=>Math.min(r.stacks,Math.floor(s.attacks/r.every));
export function rosterStats<T extends Stats>(base:T,s:RosterState|null):T {
 let attack=0;for(const p of kit(s))if(p.rule.kind==='growth')attack+=stacks(s!,p.rule)*p.rule.attack;
 return attack?{...base,attack:base.attack*(1+attack)}:base;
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
 const next=s?{...s,attacks:s.attacks+1}:null;
 let healed=0;
 for(const p of kit(s)){
  const r=p.rule;
  if(strikes(p,s!,enemyHp,enemyMaxHp)&&r.kind==='strike')events.push({kind:p.fx,label:`${p.name} · danni +${Math.round(r.bonus*100)}%`});
  if(r.kind==='growth'&&stacks(next!,r)>stacks(s!,r))events.push({kind:p.fx,label:`${p.name} · ATK +${Math.round(stacks(next!,r)*r.attack*100)}%`});
  if(r.kind==='drain'&&due(next!.attacks,r.every)&&enemyHp>removed){
   const amount=Math.max(0,Math.min(portion(removed,r.pct),portion(maxHp,r.cap),maxHp-playerHp-healed));
   healed+=amount;if(amount)events.push({kind:p.fx,label:`${p.name} · +${amount} HP`});
  }
 }
 return {state:next,damage:final,playerHp:playerHp+healed,enemyHp:Math.max(0,enemyHp-final),healed,events};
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
 if(r.kind==='heal')return s.used.includes(id)?'Consumata':'Disponibile';
 if(r.kind==='growth')return `${stacks(s,r)}/${r.stacks} cariche · ATK +${Math.round(stacks(s,r)*r.attack*100)}%`;
 if(r.kind==='strike'&&r.below)return `Bonus sotto il ${Math.round(r.below*100)}% HP nemico`;
 const n=r.kind==='ward'||r.kind==='reflect'?s.responses:s.attacks;
 if('opening'in r&&r.opening)return n>=r.opening?'Conclusa':`${n}/${r.opening} colpi`;
 const ready=r.kind==='ward'?'prossima risposta protetta':r.kind==='reflect'?'prossima risposta con contrattacco':'prossimo attacco potenziato';
 return `${n%r.every}/${r.every} · ${due(n+1,r.every)?ready:'in preparazione'}`;
}
