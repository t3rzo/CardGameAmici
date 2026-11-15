import assert from 'node:assert/strict';
import {test} from 'node:test';
import {battleSkillKeys, passiveOnlyCombat} from '../lib/game/combat-mode';
import {CARD_SKILLS} from '../lib/data/skills';
import {createMichelePassives, resolveMicheleAttack, resolveMicheleResponse, completeMicheleTransformation, passiveStats} from '../lib/game/michele-passives';
import {calcDamage} from '../lib/game/battle';
import {selectGodotSnapshot, type LiveBattleInput} from '../lib/godot-battle';

test('all five existing passive identities have no active loadout or fallback RNG selection',()=>{
 for(const name of ['Michele Castaldo','Michele e Bruno','Stepan e Cesarini','Antonio Marino','Ugo e Cesarini']){
  assert.equal(passiveOnlyCombat(name),true);
  assert.deepEqual(battleSkillKeys(name,()=>{throw Error('must not draw skills');}),[]);
 }
});

test('passive rollout uses exact identities and preserves other character loadouts',()=>{
 for(const name of ['Bruno Silvati','Michele Castaldo Jr','Michele e Bruno ','Stepan','Ugo Verola']){
  assert.equal(passiveOnlyCombat(name),false);
 }
 assert.deepEqual(battleSkillKeys('Bruno Silvati',()=>{throw Error('fixed skills');}),CARD_SKILLS['Bruno Silvati']);
 let draws=0;
 assert.deepEqual(battleSkillKeys('Unknown fighter',()=>{draws++;return ['potere_furia','rigenerazione'];}),['potere_furia','rigenerazione']);
 assert.equal(draws,1);
});

test('normal attacks preserve third-hit cues across SS3 with no active skill in the renderer',()=>{
 const base={attack:52,defense:20,health:300,speed:40};
 let state=createMichelePassives('Michele Castaldo')!;
 for(let i=1;i<=6;i++){
  const stats=passiveStats(base,state);
  const hit=calcDamage(stats.attack,20,()=>1);
  const direct=resolveMicheleAttack(state,hit.dmg);state=direct.state!;
  assert.equal(direct.empowered,i%3===0);
  const input:LiveBattleInput={player:{name:'Michele Castaldo',hp:300,maxHp:300,...stats},enemy:{name:'Matteo Iazzetta',hp:1000,maxHp:1000,...base},phase:'normal',turn:i,luck:0,skill:{name:'',cooldown:0},paused:false,outcome:'',playerForm:state.form,
   cues:[{id:i,kind:'attack',side:'player',at:0,duration:350,...(direct.empowered?{passive:'michele-il-terzo' as const}:{})}]};
  const shown=selectGodotSnapshot(input,100);
  assert.equal(shown.cues[0].passive,i%3===0?'michele-il-terzo':undefined);
  assert.deepEqual(shown.skill,{name:'',cooldown:0});
  if(i===3){
   const response=resolveMicheleResponse(state,999,10,1000,300,null);
   assert.equal(response.playerHp,1);assert.equal(response.founderActivated,true);
   const ss3=completeMicheleTransformation(response.state,response.playerHp,300);
   assert.equal(ss3.playerHp,190);state=ss3.state!;
   assert.equal(state.form,'ssj3');assert.equal(state.founderUsed,true);
   assert.equal(passiveStats(base,state).attack,base.attack*1.66);
  }
 }
});
