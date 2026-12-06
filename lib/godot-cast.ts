import {characterPassives} from './data/passives';
import {ROSTER_PASSIVES} from './data/roster-passives';

export type BodyId='michele'|'antonio'|'bruno'|'marco'|'stepan'|'ugo'|'cesarini';
interface BodyAsset {status:'ready'|'master-review';atlas?:string;key:string;master?:string}
/** Readiness means an existing approved action atlas, never a generated still. */
export const FIGHTER_BODIES:Readonly<Record<BodyId,BodyAsset>>={
 michele:{status:'ready',key:'michele_base',atlas:'godot/assets/battle/michele-base-24f.png'},
 ugo:{status:'ready',key:'ugo',atlas:'godot/assets/battle/ugo-fighter-24f.png'},
 cesarini:{status:'ready',key:'cesarini',atlas:'godot/assets/battle/umberto-fighter-24f.png'},
 antonio:{status:'master-review',key:'antonio',master:'art/passive-cast/antonio/master-candidate.png'},
 bruno:{status:'master-review',key:'bruno',master:'art/passive-cast/bruno/master-candidate.png'},
 marco:{status:'master-review',key:'marco',master:'art/passive-cast/marco/master-candidate-v2.png'},
 stepan:{status:'master-review',key:'stepan',master:'art/passive-cast/stepan/master-candidate.png'},
};
export const GODOT_CAST:Readonly<Record<string,readonly BodyId[]>>={
 'Antonio e Bruno (VARIANT)':['antonio','bruno'],'Antonio e Cesarini':['antonio','cesarini'],
 'Antonio Marino':['antonio'],'Antonio e Bruno':['antonio','bruno'],'Antonio e Stepan':['antonio','stepan'],
 'Marco e Antonio':['marco','antonio'],'Marco e Cesarini':['marco','cesarini'],'Marco e Stepan':['marco','stepan'],
 'Marco e Bruno':['marco','bruno'],'Marco Manna':['marco'],'Michele Castaldo':['michele'],
 'Michele e Antonio':['michele','antonio'],'Michele e Bruno':['michele','bruno'],'Michele e Marco':['michele','marco'],
 'Michele e Stepan':['michele','stepan'],'Michele e Ugo':['michele','ugo'],'Stepan Maksyimiv':['stepan'],
 'Ugo e Cesarini':['ugo','cesarini'],'Umberto Cesarini':['cesarini'],'Bruno Silvati':['bruno'],
 'Il Trio Tarallo':['michele','antonio','marco'],'Michele e Cesarini':['michele','cesarini'],
 'Bruno e Stepan':['bruno','stepan'],'Ugo Verola':['ugo'],'Stepan e Cesarini':['stepan','cesarini'],
};
export const GODOT_ENEMIES:Readonly<Record<string,{body:string;status:'ready'|'missing-motion'|'missing-variant'}>>={
 'Mario Postongino':{body:'mario',status:'ready'},'Matteo Iazzetta':{body:'matteo',status:'ready'},
 'Cesarini Shadow':{body:'cesarini-shadow',status:'missing-variant'},
 'Bruno il Pinguino':{body:'bruno',status:'missing-motion'},'Stepan il Guerriero':{body:'stepan',status:'missing-motion'},
 'Umberto il Dio':{body:'cesarini-divine',status:'missing-variant'},
 'Stepan Il Parthenopeo':{body:'stepan-parthenopeo',status:'missing-variant'},
 'Pinguino (Posa Akainu)':{body:'bruno-akainu',status:'missing-variant'},
};
export function readyCastBodies(name:string):readonly string[]|null {
 const bodies=Object.hasOwn(GODOT_CAST,name)?GODOT_CAST[name]:null;
 return bodies?.every(id=>FIGHTER_BODIES[id].status==='ready')?bodies.map(id=>FIGHTER_BODIES[id].key):null;
}
export function castCoverage(name:string){
 if(!Object.hasOwn(GODOT_CAST,name))return null;
 const legacyFX:Record<string,string>={'fondatore':'ward','leggera-brezza-amichevole':'siphon','compiti-da-svolgere':'growth','rimpatriata':'siphon','combinazione-inaspettata':'surge','popolano-di-casoria':'surge','rinforzi-canini':'surge','volonta-ludopatica':'growth','scommettitore-nato':'surge','ultima-puntata':'surge'};
 return {name,bodies:GODOT_CAST[name],motionReady:!!readyCastBodies(name),passives:characterPassives(name).map(p=>{
  const authored=name==='Michele Castaldo'&&['il-terzo','super-saiyan-3'].includes(p.id);
  const fx=ROSTER_PASSIVES[name]?.find(r=>r.id===p.id)?.fx??legacyFX[p.id]??'existing-cinematic';
  const result={id:p.id,name:p.name,fx,godotPresentation:authored?'existing':'prepared-overlay-awaiting-integration',bodyAction:authored?'existing':({surge:'release',growth:'focus',siphon:'recover',ward:'brace',counter:'riposte'} as Record<string,string>)[fx],bodyMotion:authored?'existing':'to-author-after-master-approval'};
  if(name==='Ugo e Cesarini'){
   if(p.id==='fortuna')Object.assign(result,{fx:'stat-only',godotPresentation:'stat-value-only',bodyAction:'none',bodyMotion:'not-required-stat-only'});
   if(p.id==='volonta-ludopatica')Object.assign(result,{bodyMotion:'to-author-from-approved-master'});
   if(p.id==='scommettitore-nato')Object.assign(result,{godotPresentation:'dice-label-only',bodyAction:'dice-roll',bodyMotion:'to-author-from-approved-master'});
   if(p.id==='sindrome-giocatore')Object.assign(result,{godotPresentation:'domain-body-existing-slot-jackpot-labels-only',bodyAction:'domain-existing-slot-jackpot-to-author',bodyMotion:'partial-domain-existing'});
   if(p.id==='ultima-puntata')Object.assign(result,{godotPresentation:'coin-label-only',bodyAction:'coin-toss',bodyMotion:'to-author-from-approved-master'});
  }
  return result;
 })};
}
