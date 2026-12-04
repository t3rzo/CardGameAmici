import assert from 'node:assert/strict';
import {test} from 'node:test';
import {selectGodotSnapshot,type LiveBattleInput} from '../lib/godot-battle';

const base:LiveBattleInput={player:{name:'Ugo e Cesarini',hp:80,maxHp:100,attack:30,defense:20,speed:40},enemy:{name:'Matteo Iazzetta',hp:100,maxHp:100,attack:20,defense:10,speed:30},phase:'normal',turn:1,luck:30,skill:{name:'',cooldown:0},paused:false,outcome:'',cues:[]};
test('duo passive rendering receives resolved benefits without leaking final slot or coin results early',()=>{
 const source:LiveBattleInput={...base,cues:[
  {id:1,kind:'hit',at:0,duration:1000,atkGain:3,luckGain:6,heal:5},
  {id:2,kind:'dice',at:0,duration:1600,face:2,opened:true,blocked:false,failedOpening:false},
  {id:3,kind:'slot',at:0,duration:3000,reels:[7,7,7],result:'jackpot',heal:80,luckGain:15},
  {id:4,kind:'coin',at:0,duration:450,heads:true},
 ]};
 const before=structuredClone(source);
 const early=selectGodotSnapshot(source,200).cues;
 assert.deepEqual([early[0].atkGain,early[0].luckGain,early[0].heal],[3,6,5]);
 assert.equal(early[1].opened,undefined,'opening outcome stays hidden until die settles');
 assert.equal(early[2].result,undefined);assert.equal(early[2].heal,undefined);assert.equal(early[3].heads,undefined);
 const settledDie=selectGodotSnapshot(source,1500).cues;
 assert.equal(settledDie.find(c=>c.id===2)?.opened,true);
 assert.equal(selectGodotSnapshot(source,2699).cues.find(c=>c.id===3)?.result,undefined);
 const final=selectGodotSnapshot(source,2700).cues;
 assert.equal(final.find(c=>c.id===3)?.result,'jackpot');assert.equal(final.find(c=>c.id===3)?.heal,80);
 assert.deepEqual(source,before);
});
test('duo benefit and regeneration effects follow the corresponding visible hit contact',()=>{
 const source:LiveBattleInput={...base,cues:[
  {id:10,kind:'attack',side:'player',at:0,duration:350},
  {id:11,kind:'hit',at:0,duration:350,atkGain:3,luckGain:3},
  {id:12,kind:'attack',side:'enemy',at:2000,duration:350},
  {id:13,kind:'regen',at:2000,duration:250,heal:20},
 ]};
 assert.equal(selectGodotSnapshot(source,0).cues.find(c=>c.id===11)?.at,880);
 assert.ok(selectGodotSnapshot(source,1100).cues.some(c=>c.id===11),'gain survives until after visible contact');
 assert.equal(selectGodotSnapshot(source,2000).cues.find(c=>c.id===13)?.at,2880);
});
