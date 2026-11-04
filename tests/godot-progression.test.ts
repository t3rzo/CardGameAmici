import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGameStore } from '../lib/game/store';
import { FakeStorage } from './fakeStorage';
import { applyBattleOutcome } from '../lib/game/battle';
import { ENEMIES } from '../lib/data/enemies';
import { ZONES,TRAINING_ZONE } from '../lib/data/zones';
import { selectGodotSnapshot } from '../lib/godot-battle';

test('rendering snapshots around real settlement preserves currency/XP/items/daily effects',()=>{
  const run=(render:boolean,training:boolean,victory:boolean)=>{
    const storage=new FakeStorage();const store=createGameStore(storage,{clock:()=>1800000000000});
    const enemy=ENEMIES.find(e=>e.nome==='Matteo Iazzetta')!;
    if(render)for(let i=0;i<50;i++)selectGodotSnapshot({player:{name:'Ugo e Cesarini',hp:395,maxHp:395,attack:75,defense:77,speed:81},enemy:{name:enemy.nome,hp:victory?0:160,maxHp:160,...enemy.stats},phase:'normal',turn:2,luck:25,skill:{name:'Scudo',cooldown:0},paused:false,outcome:victory?'victory':'defeat',cues:[]},i*50);
    applyBattleOutcome({...store,snapshot:store.getState},enemy,training?TRAINING_ZONE:ZONES[0],victory,()=>.99);
    return store.getState();
  };
  for(const training of [false,true])for(const victory of [false,true])assert.deepEqual(run(true,training,victory),run(false,training,victory));
});
