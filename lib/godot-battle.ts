import type { UgoVisualEvent } from './ugo-fx';

export type LiveAttackPassive = 'michele-il-terzo'|'rinforzi-canini';
export type LiveCue = UgoVisualEvent & { side?: 'player'|'enemy' } | {
  id:number; kind:'attack'|'skill'|'impact'|'transformation'|'founder'|'canine-entry'; at:number; duration:number; side:'player'|'enemy'; passive?:LiveAttackPassive;
};
export interface LiveFighter { name:string; hp:number; maxHp:number; attack:number; defense:number; speed:number }
export interface LiveBattleScene { zoneId:string; isBoss:boolean }
export interface LiveBattleInput {
  playerForm?:'base'|'charging'|'ssj3';
  canineActive?:boolean;
  scene?:LiveBattleScene;
  player:LiveFighter; enemy:LiveFighter; phase:'normal'|'domain'|'jackpot'|'rest';
  turn:number; luck:number; skill:{name:string;cooldown:number}; paused:boolean;
  outcome:''|'victory'|'defeat'|'fled'; cues:readonly LiveCue[];
}
export interface DisplayCue {
  id:number;kind:LiveCue['kind'];at:number;duration:number;side?:'player'|'enemy';
  face?:number;heads?:boolean;reels?:number[];
  result?:'miss'|'pair'|'jackpot';heal?:number;atkGain?:number;luckGain?:number;
  opened?:boolean;failedOpening?:boolean;blocked?:boolean;
  passive?:LiveAttackPassive;
}
export interface LiveBattleSnapshot extends Omit<LiveBattleInput,'cues'|'scene'> { scene:LiveBattleScene; nowMs:number; cues:DisplayCue[]; reducedEffects?:boolean }
export interface GodotPacket { protocol:1;session:string;revision:number;type:'snapshot';snapshot:LiveBattleSnapshot }

export function recordGodotOutcome(current:LiveBattleInput['outcome'],settled:boolean|'fled'):LiveBattleInput['outcome'] {
  return current||(settled==='fled'?'fled':settled?'victory':'defeat');
}

export function supportsGodotBattle(cardName:string,enemyName:string,zoneId:string) {
  return ['Ugo e Cesarini','Michele Castaldo','Antonio Marino','Michele e Bruno'].includes(cardName)&&['Matteo Iazzetta','Mario Postongino'].includes(enemyName)&&['foresta','città'].includes(zoneId);
}
const fighter=(f:LiveFighter):LiveFighter=>({name:f.name,hp:Math.max(0,f.hp),maxHp:f.maxHp,attack:f.attack,defense:f.defense,speed:f.speed});
export const GODOT_ACTION_MS=1600;
const displayDuration=(cue:LiveCue)=>cue.kind==='attack'||cue.kind==='skill'?Math.max(cue.duration,GODOT_ACTION_MS):cue.kind==='impact'?Math.max(cue.duration,600):cue.duration;
export function godotAttackContact(cue:Pick<DisplayCue,'at'|'duration'|'side'|'passive'>,playerName:string,form='base') {
  const michele=cue.side==='player'&&playerName==='Michele Castaldo';
  const third=michele&&cue.passive==='michele-il-terzo';
  const ranged=michele&&form==='ssj3'&&!third;
  return cue.at+Math.round(Math.max(cue.duration,GODOT_ACTION_MS)*(ranged?0.80625:third?0.5:0.55));
}
export function godotResultDelay(snapshot:Pick<LiveBattleSnapshot,'cues'|'nowMs'>,defeatMs:number) {
  const defeatAt=Math.max(snapshot.nowMs,...snapshot.cues.filter(c=>c.kind==='impact').map(c=>c.at+120));
  return defeatAt-snapshot.nowMs+defeatMs;
}
/** Select only currently displayed data; never receive a save/store or calculate an outcome. */
export function selectGodotSnapshot(input:LiveBattleInput,nowMs:number):LiveBattleSnapshot {
  // Authoritative events can arrive together. Only presentation waits for contact.
  const antonio=input.player.name==='Antonio Marino';
  const cues=input.cues.slice(-24).filter(c=>c.kind!=='canine-entry'||(antonio&&c.side==='player'));
  const contactAt=(cue:LiveCue)=>{
    const gain=input.player.name==='Ugo e Cesarini'&&(cue.kind==='hit'||cue.kind==='crit'||cue.kind==='regen');
    if(cue.kind!=='impact'&&cue.kind!=='founder'&&!gain)return cue.at;
    const attack=cues.findLast(c=>c.kind==='attack'&&(gain?c.side===(cue.kind==='regen'?'enemy':'player'):c.side!==cue.side)&&c.at<=cue.at&&cue.at-c.at<=80);
    if(!attack)return cue.at;
    return godotAttackContact(attack,input.player.name,input.playerForm);
  };
  const settleAt=Math.max(0,...cues.filter(c=>c.kind==='impact').map(c=>contactAt(c)+120));
  return {playerForm:input.playerForm??'base',...(antonio?{canineActive:input.canineActive===true}:{}),scene:input.scene?{...input.scene}:{zoneId:'foresta',isBoss:false},player:fighter(input.player),enemy:fighter(input.enemy),phase:input.phase,turn:input.turn,luck:input.luck,
    skill:{name:input.skill.name,cooldown:input.skill.cooldown},paused:input.paused,outcome:input.outcome==='fled'||nowMs>=settleAt?input.outcome:'',nowMs,
    cues:cues.filter(c=>nowMs>=c.at&&nowMs-(c.kind==='death'?Math.max(c.at,settleAt):contactAt(c))<=Math.max(displayDuration(c),600)).map(c=>{
      const shown:DisplayCue={id:c.id,kind:c.kind,at:c.kind==='death'?Math.max(c.at,settleAt):contactAt(c),duration:displayDuration(c)};
      if(c.side)shown.side=c.side;
      if(c.kind==='attack'&&c.side==='player'&&'passive' in c){
        if(antonio&&c.passive==='rinforzi-canini')shown.passive=c.passive;
        if(input.player.name==='Michele Castaldo'&&c.passive==='michele-il-terzo')shown.passive=c.passive;
      }
      if('face' in c&&c.face!==undefined)shown.face=c.face;
      if(c.kind==='coin'&&'heads' in c&&nowMs-c.at>=300)shown.heads=c.heads;
      if(c.kind==='slot'&&'reels' in c&&c.reels)shown.reels=c.reels.map((n,i)=>nowMs-c.at>=[1500,2100,2700][i]?n:-1);
      if(input.player.name==='Ugo e Cesarini'){
        const resolved=c as UgoVisualEvent,elapsed=nowMs-c.at;
        const revealed=c.kind==='slot'?elapsed>=2700:c.kind==='coin'?elapsed>=300:c.kind==='dice'?elapsed>=1500:true;
        if(revealed){
          for(const key of ['heal','atkGain','luckGain'] as const){const value=resolved[key];if(typeof value==='number'&&Number.isFinite(value)&&value>=0)shown[key]=value;}
          if(c.kind==='slot'&&resolved.result)shown.result=resolved.result;
          if(c.kind==='dice')for(const key of ['opened','failedOpening','blocked'] as const){if(typeof resolved[key]==='boolean')shown[key]=resolved[key];}
        }
      }
      return shown;
    })};
}
export function isGodotReply(event:{source:unknown;origin:string;data:unknown},expected:{source:unknown;origin:string;session:string}):boolean {
  if(event.source!==expected.source||event.origin!==expected.origin||!event.data||typeof event.data!=='object')return false;
  const d=event.data as Record<string,unknown>;
  return Object.keys(d).length===3&&d.protocol===1&&d.session===expected.session&&(d.type==='ready'||d.type==='error');
}
export class PauseReasons {
  private reasons=new Set<string>();
  set(reason:string,paused:boolean){if(paused)this.reasons.add(reason);else this.reasons.delete(reason);}
  get paused(){return this.reasons.size>0;}
}
export class GodotViewLifecycle {
  mode:'off'|'loading'|'ready'|'error'='off';
  attempt=0;
  constructor(autoStart=false){if(autoStart)this.begin();}
  begin(){this.mode='loading';return ++this.attempt;}
  reply(type:'ready'|'error',attempt:number){
    if(attempt!==this.attempt||this.mode==='off'||this.mode==='error'||(type==='ready'&&this.mode!=='loading'))return false;
    this.mode=type==='ready'?'ready':'error';return true;
  }
  stop(){this.mode='off';this.attempt++;}
}
