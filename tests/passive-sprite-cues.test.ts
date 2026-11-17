import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createMichelePassives,resolveMicheleAttack,type MichelePassives} from '../lib/game/michele-passives';
import {GODOT_ACTION_MS,selectGodotSnapshot,type LiveBattleInput} from '../lib/godot-battle';

test('Fondatore pose follows the enemy contact and expires from the snapshot',()=>{
  const input:LiveBattleInput={
    player:{name:'Michele Castaldo',hp:1,maxHp:155,attack:30,defense:20,speed:60},
    enemy:{name:'Matteo Iazzetta',hp:200,maxHp:260,attack:61,defense:30,speed:44},
    playerForm:'charging',phase:'normal',turn:0,luck:0,skill:{name:'',cooldown:0},paused:false,outcome:'',
    cues:[{id:1,kind:'attack',side:'enemy',at:0,duration:350},{id:2,kind:'founder',side:'player',at:0,duration:900}],
  };
  assert.deepEqual(selectGodotSnapshot(input,900).cues.find(cue=>cue.kind==='founder'),
    {id:2,kind:'founder',side:'player',at:880,duration:900});
  assert.equal(selectGodotSnapshot(input,1781).cues.some(cue=>cue.kind==='founder'),false);
});

test('Il terzo presentation survives snapshots only on the resolved third direct hit, in either form',()=>{
  for(const form of ['base','ssj3'] as const){
    let state:MichelePassives={...createMichelePassives('Michele Castaldo')!,form};
    for(let attack=1;attack<=6;attack++){
      const result=resolveMicheleAttack(state,100); state=result.state!;
      const input:LiveBattleInput={player:{name:'Michele Castaldo',hp:100,maxHp:155,attack:30,defense:20,speed:60},enemy:{name:'Matteo Iazzetta',hp:200,maxHp:260,attack:61,defense:30,speed:44},playerForm:form,phase:'normal',turn:0,luck:0,skill:{name:'Scudo',cooldown:0},paused:false,outcome:'',
        cues:[{id:attack,kind:'attack',side:'player',at:0,duration:350,...(result.empowered?{passive:'michele-il-terzo' as const}:{})}]};
      const s=selectGodotSnapshot(input,160);
      assert.equal(s.cues[0].passive,attack%3===0?'michele-il-terzo':undefined);
      assert.equal(s.playerForm,form);assert.equal('attacks' in s,false);
      assert.equal(result.empowered,attack%3===0);
    }
  }
});

test('presentation strips unrecognized passive payloads and does not retain an expired attack',()=>{
  const input:any={player:{name:'Michele Castaldo',hp:100,maxHp:155,attack:30,defense:20,speed:60},enemy:{name:'Matteo Iazzetta',hp:200,maxHp:260,attack:61,defense:30,speed:44},phase:'normal',turn:0,luck:0,skill:{name:'Scudo',cooldown:0},paused:false,outcome:'',cues:[{id:1,kind:'attack',side:'player',at:0,duration:350,passive:'unknown',attacks:2}]};
  const s=selectGodotSnapshot(input,100);
  assert.equal(s.cues[0].passive,undefined);assert.equal('attacks' in s.cues[0],false);
  assert.equal(selectGodotSnapshot(input,GODOT_ACTION_MS+1).cues.length,0);
});
