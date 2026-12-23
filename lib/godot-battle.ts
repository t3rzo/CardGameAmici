import type { UgoVisualEvent } from './ugo-fx';
import type { SkillVfxKind } from './data/character-skills';

export type LiveAttackPassive = 'michele-il-terzo'|'rinforzi-canini';
export type GodotCombatElement = 'caos'|'brezza'|'estro'|'assoluto';
export type GodotCardRank = 1|2|3;
export type GodotAnimationArchetype =
  | 'strike_light'
  | 'strike_heavy'
  | 'multi_slash'
  | 'ranged_burst'
  | 'stance_aura'
  | 'guard_barrier'
  | 'support_pulse'
  | 'debuff_hex'
  | 'ultimate_overdrive';
export type GodotMoveSlot = 'attack_1'|'attack_2'|'stance'|'support'|'ultimate';

export const GODOT_ELEMENT_ACCENTS: Readonly<Record<GodotCombatElement, string>> = {
  caos: '#dc2626',
  brezza: '#10b981',
  estro: '#f59e0b',
  assoluto: '#fbbf24',
};

export interface GodotCardCueMeta {
  cardCast?: boolean;
  rank?: GodotCardRank;
  animationArchetype?: GodotAnimationArchetype;
  godotMoveSlot?: GodotMoveSlot;
  element?: GodotCombatElement;
  comboChainStep?: number;
  postureBroken?: boolean;
  tagAssist?: boolean;
  allyName?: string;
  bonded?: boolean;
  ultimateOverdrive?: boolean;
}

export type LiveCue = UgoVisualEvent & { side?: 'player'|'enemy' } | ({
  id:number; kind:'attack'|'skill'|'ultimate'|'impact'|'transformation'|'founder'|'canine-entry'|'marco-ira'; at:number; duration:number; side:'player'|'enemy'; passive?:LiveAttackPassive;
  introMs?:number; vfx?:SkillVfxKind; accentColor?:string; moveName?:string; hits?:number; amount?:number; critical?:boolean; callout?:string;
} & GodotCardCueMeta) | ({
  id:number; kind:'guard'|'counter'|'telegraph'|'status-pop'|'posture-break'|'tag-assist'; at:number; duration:number; side:'player'|'enemy';
  amount?:number; callout?:string; accentColor?:string; moveName?:string; hits?:number; critical?:boolean;
} & GodotCardCueMeta);
export interface LiveFighter { name:string; hp:number; maxHp:number; attack:number; defense:number; speed:number }
export interface LiveBattleScene { zoneId:string; isBoss:boolean }
export interface LiveBattleInput {
  playerForm?:'base'|'charging'|'ssj3'|'rage';
  enemyForm?:'base'|'charging'|'ssj3'|'rage';
  canineActive?:boolean;
  playerGuarding?:boolean;
  enemyGuarding?:boolean;
  enemyTelegraph?:boolean;
  enemyDormant?:boolean;
  playerPostureBroken?:boolean;
  enemyPostureBroken?:boolean;
  playerStanceActive?:boolean;
  enemyStanceActive?:boolean;
  scene?:LiveBattleScene;
  player:LiveFighter; enemy:LiveFighter; phase:'normal'|'domain'|'jackpot'|'rest';
  turn:number; luck:number; skill:{name:string;cooldown:number}; paused:boolean;
  outcome:''|'victory'|'defeat'|'fled'; cues:readonly LiveCue[];
}
export interface DisplayCue extends GodotCardCueMeta {
  id:number;kind:LiveCue['kind'];at:number;duration:number;side?:'player'|'enemy';
  face?:number;heads?:boolean;reels?:number[];
  result?:'miss'|'pair'|'jackpot';heal?:number;atkGain?:number;luckGain?:number;
  opened?:boolean;failedOpening?:boolean;blocked?:boolean;
  passive?:LiveAttackPassive;
  introMs?:number;vfx?:SkillVfxKind;accentColor?:string;moveName?:string;hits?:number;amount?:number;critical?:boolean;callout?:string;
}
export interface LiveBattleSnapshot extends Omit<LiveBattleInput,'cues'|'scene'> { scene:LiveBattleScene; nowMs:number; cues:DisplayCue[]; reducedEffects?:boolean }
export interface GodotPacket { protocol:1;session:string;revision:number;type:'snapshot';snapshot:LiveBattleSnapshot }

export function recordGodotOutcome(current:LiveBattleInput['outcome'],settled:boolean|'fled'):LiveBattleInput['outcome'] {
  return current||(settled==='fled'?'fled':settled?'victory':'defeat');
}

export const GODOT_CHARACTER_FIGHTERS = [
  'Ugo e Cesarini',
  'Michele Castaldo',
  'Antonio Marino',
  'Michele e Bruno',
  'Marco Manna',
  'Bruno Silvati',
  'Ugo Verola',
  'Umberto Cesarini',
  'Marco e Bruno',
  'Michele e Antonio',
  'Antonio e Bruno',
  'Michele e Ugo',
] as const;
export const GODOT_ENEMY_FIGHTERS = ['Matteo Iazzetta', 'Mario Postongino'] as const;
export const GODOT_TRAINING_DUMMY = 'Avversario di prova';
export const GODOT_FIGHTER_PACKS: Readonly<Record<string, readonly string[]>> = {
  'Ugo e Cesarini': ['ugo'],
  'Michele Castaldo': ['michele'],
  'Antonio Marino': ['antonio'],
  'Michele e Bruno': ['michele_bruno'],
  'Marco Manna': ['marco'],
  'Bruno Silvati': ['bruno_solo'],
  'Ugo Verola': ['ugo_solo'],
  'Umberto Cesarini': ['cesarini_solo'],
  'Marco e Bruno': ['marco', 'bruno_solo'],
  'Michele e Antonio': ['michele', 'antonio'],
  'Antonio e Bruno': ['antonio', 'bruno_solo'],
  'Michele e Ugo': ['michele', 'ugo_solo'],
  'Mario Postongino': ['mario'],
  'Matteo Iazzetta': ['matteo'],
  'Avversario di prova': ['dummy'],
};
export function godotPacksForFighter(name: string): readonly string[] {
  return Object.hasOwn(GODOT_FIGHTER_PACKS, name) ? GODOT_FIGHTER_PACKS[name] : [];
}
export const GODOT_PVE_ZONES = ['foresta', 'città'] as const;
export const GODOT_ARENA_ZONES = ['foresta', 'città', 'torre', 'lungomare', 'trono', 'prova'] as const;

export function hasGodotCharacterSprites(cardName:string):boolean {
  return (GODOT_CHARACTER_FIGHTERS as readonly string[]).includes(cardName);
}

export function hasGodotEnemySprites(enemyName:string):boolean {
  return (GODOT_ENEMY_FIGHTERS as readonly string[]).includes(enemyName);
}

export function supportsGodotBattle(cardName:string,enemyName:string,zoneId:string) {
  if (!hasGodotCharacterSprites(cardName)) return false;
  if (enemyName === GODOT_TRAINING_DUMMY) return zoneId === 'prova';
  if (hasGodotEnemySprites(enemyName)) return (GODOT_PVE_ZONES as readonly string[]).includes(zoneId);
  if (hasGodotCharacterSprites(enemyName)) return (GODOT_ARENA_ZONES as readonly string[]).includes(zoneId);
  return false;
}
const fighter=(f:LiveFighter):LiveFighter=>({name:f.name,hp:Math.max(0,f.hp),maxHp:f.maxHp,attack:f.attack,defense:f.defense,speed:f.speed});
export const GODOT_ACTION_MS=1600;
const cueIntroMs=(cue:{kind?:DisplayCue['kind'];introMs?:number})=>(cue.kind==='skill'||cue.kind==='ultimate')&&typeof cue.introMs==='number'&&Number.isFinite(cue.introMs)&&cue.introMs>0?Math.round(cue.introMs):0;
const isStationaryCastArchetype=(archetype?:GodotAnimationArchetype)=>
  archetype==='stance_aura'||archetype==='guard_barrier'||archetype==='support_pulse'||archetype==='debuff_hex';
const displayDuration=(cue:LiveCue)=>{
  const intro=cueIntroMs(cue as DisplayCue);
  const archetype='animationArchetype' in cue?cue.animationArchetype:undefined;
  const overdrive='ultimateOverdrive' in cue&&cue.ultimateOverdrive===true;
  if(cue.kind==='posture-break')return Math.max(cue.duration,950);
  if(cue.kind==='tag-assist')return Math.max(cue.duration,1150);
  if(cue.kind==='ultimate'||overdrive)return Math.max(cue.duration,intro+1900);
  if(cue.kind==='skill'&&isStationaryCastArchetype(archetype))return Math.max(cue.duration,intro+950);
  if(cue.kind==='attack'||cue.kind==='skill')return Math.max(cue.duration,intro+GODOT_ACTION_MS);
  if(cue.kind==='impact')return Math.max(cue.duration,600);
  return cue.duration;
};
export function godotAttackContact(cue:Pick<DisplayCue,'at'|'duration'|'side'|'passive'|'introMs'|'animationArchetype'|'ultimateOverdrive'>&{kind?:DisplayCue['kind']},playerName:string,form='base',enemyName='',enemyForm='base') {
  if(cue.kind==='tag-assist'){
    return cue.at+Math.round(Math.max(cue.duration,1150)*0.44);
  }
  const intro=cueIntroMs(cue as DisplayCue);
  if(cue.kind==='skill'&&isStationaryCastArchetype(cue.animationArchetype)){
    return cue.at+intro+Math.round(Math.max(cue.duration-intro,950)*0.40);
  }
  const michele=cue.side==='player'&&playerName==='Michele Castaldo';
  const enemyMichele=cue.side==='enemy'&&enemyName==='Michele Castaldo';
  const third=michele&&cue.passive==='michele-il-terzo';
  const ranged=(michele&&form==='ssj3'&&!third)||(enemyMichele&&enemyForm==='ssj3');
  const dummyShot=cue.side==='enemy'&&enemyName===GODOT_TRAINING_DUMMY;
  const isUlt=cue.kind==='ultimate'||cue.ultimateOverdrive===true;
  const strikeDuration=Math.max(cue.duration-intro,isUlt?1900:GODOT_ACTION_MS);
  return cue.at+intro+Math.round(strikeDuration*(ranged?0.80625:dummyShot?0.62:third?0.5:0.55));
}
export function godotResultDelay(snapshot:Pick<LiveBattleSnapshot,'cues'|'nowMs'>,defeatMs:number) {
  const defeatAt=Math.max(snapshot.nowMs,...snapshot.cues.filter(c=>c.kind==='impact').map(c=>c.at+120));
  return defeatAt-snapshot.nowMs+defeatMs;
}
/** Select only currently displayed data; never receive a save/store or calculate an outcome. */
export function selectGodotSnapshot(input:LiveBattleInput,nowMs:number):LiveBattleSnapshot {
  // Authoritative events can arrive together. Only presentation waits for contact.
  const antonio=input.player.name==='Antonio Marino';
  const marcoPlayer=input.player.name==='Marco Manna';
  const marcoEnemy=input.enemy.name==='Marco Manna';
  const cues=input.cues.slice(-24).filter(c=>{
    if(c.kind==='canine-entry')return antonio&&c.side==='player';
    if(c.kind==='marco-ira')return (c.side==='player'&&marcoPlayer)||(c.side==='enemy'&&marcoEnemy);
    return true;
  });
  const contactAt=(cue:LiveCue)=>{
    const gain=input.player.name==='Ugo e Cesarini'&&(cue.kind==='hit'||cue.kind==='crit'||cue.kind==='regen');
    if(cue.kind!=='impact'&&cue.kind!=='founder'&&!gain)return cue.at;
    const attack=cues.findLast(c=>{
      if(!(c.kind==='attack'||c.kind==='skill'||c.kind==='ultimate'||c.kind==='tag-assist'))return false;
      if(!(gain?c.side===(cue.kind==='regen'?'enemy':'player'):c.side!==cue.side))return false;
      const intro=cueIntroMs(c as DisplayCue);
      return (c.at<=cue.at&&cue.at-c.at<=80)||(intro>0&&Math.abs(cue.at-(c.at+intro))<=120);
    });
    if(!attack)return cue.at;
    return godotAttackContact(attack,input.player.name,input.playerForm,input.enemy.name,input.enemyForm);
  };
  const enemyHasForm=input.enemy.name==='Michele Castaldo'||marcoEnemy;
  const settleAt=Math.max(0,...cues.filter(c=>c.kind==='impact').map(c=>contactAt(c)+120));
  return {playerForm:input.playerForm??'base',...(enemyHasForm&&input.enemyForm&&input.enemyForm!=='base'?{enemyForm:input.enemyForm}:{}),...(antonio?{canineActive:input.canineActive===true}:{}),...(typeof input.playerGuarding==='boolean'?{playerGuarding:input.playerGuarding}:{}),...(typeof input.enemyGuarding==='boolean'?{enemyGuarding:input.enemyGuarding}:{}),...(typeof input.enemyTelegraph==='boolean'?{enemyTelegraph:input.enemyTelegraph}:{}),...(typeof input.playerPostureBroken==='boolean'?{playerPostureBroken:input.playerPostureBroken}:{}),...(typeof input.enemyPostureBroken==='boolean'?{enemyPostureBroken:input.enemyPostureBroken}:{}),...(typeof input.playerStanceActive==='boolean'?{playerStanceActive:input.playerStanceActive}:{}),...(typeof input.enemyStanceActive==='boolean'?{enemyStanceActive:input.enemyStanceActive}:{}),...(input.enemy.name===GODOT_TRAINING_DUMMY&&typeof input.enemyDormant==='boolean'?{enemyDormant:input.enemyDormant}:{}),scene:input.scene?{...input.scene}:{zoneId:'foresta',isBoss:false},player:fighter(input.player),enemy:fighter(input.enemy),phase:input.phase,turn:input.turn,luck:input.luck,
    skill:{name:input.skill.name,cooldown:input.skill.cooldown},paused:input.paused,outcome:input.outcome==='fled'||nowMs>=settleAt?input.outcome:'',nowMs,
    cues:cues.filter(c=>nowMs>=c.at&&nowMs-(c.kind==='death'?Math.max(c.at,settleAt):contactAt(c))<=Math.max(displayDuration(c),600)).map(c=>{
      const shown:DisplayCue={id:c.id,kind:c.kind,at:c.kind==='death'?Math.max(c.at,settleAt):contactAt(c),duration:displayDuration(c)};
      if(c.side)shown.side=c.side;
      const intro=cueIntroMs(c as DisplayCue);
      if(intro>0&&intro<shown.duration)shown.introMs=intro;
      if('vfx' in c&&c.vfx)shown.vfx=c.vfx;
      if('accentColor' in c&&c.accentColor)shown.accentColor=c.accentColor;
      if('moveName' in c&&c.moveName)shown.moveName=c.moveName;
      if('hits' in c&&typeof c.hits==='number')shown.hits=c.hits;
      if('amount' in c&&typeof c.amount==='number')shown.amount=c.amount;
      if('critical' in c&&typeof c.critical==='boolean')shown.critical=c.critical;
      if('callout' in c&&c.callout)shown.callout=c.callout;
      if('cardCast' in c&&typeof c.cardCast==='boolean')shown.cardCast=c.cardCast;
      if('rank' in c&&(c.rank===1||c.rank===2||c.rank===3))shown.rank=c.rank;
      if('animationArchetype' in c&&c.animationArchetype)shown.animationArchetype=c.animationArchetype;
      if('godotMoveSlot' in c&&c.godotMoveSlot)shown.godotMoveSlot=c.godotMoveSlot;
      if('element' in c&&c.element)shown.element=c.element;
      if('comboChainStep' in c&&typeof c.comboChainStep==='number'&&Number.isFinite(c.comboChainStep))shown.comboChainStep=Math.max(1,Math.round(c.comboChainStep));
      if('postureBroken' in c&&typeof c.postureBroken==='boolean')shown.postureBroken=c.postureBroken;
      if('tagAssist' in c&&typeof c.tagAssist==='boolean')shown.tagAssist=c.tagAssist;
      if('allyName' in c&&c.allyName)shown.allyName=c.allyName;
      if('bonded' in c&&typeof c.bonded==='boolean')shown.bonded=c.bonded;
      if('ultimateOverdrive' in c&&typeof c.ultimateOverdrive==='boolean')shown.ultimateOverdrive=c.ultimateOverdrive;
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
