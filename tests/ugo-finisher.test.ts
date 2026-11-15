import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as u from '../lib/game/ugo-cesarini-passives';
const state=()=>({...u.createUgoPassives('Ugo e Cesarini')!,turn:5,luck:60,negatives:2,failedSlots:1,attackBonus:24});
const base={attack:50,defense:20,health:300,speed:40};

test('automatic wager waits for a feasible two-hit jackpot window without consuming state or RNG',()=>{
 assert.equal(typeof u.ultimaFinisherWindow,'function');
 const s=state(),before=structuredClone(s);
 const window=u.ultimaFinisherWindow(s,base,20);
 assert.equal(window,180); // floor(50*(1+.24+.80)-20*.6) twice
 assert.equal(u.canAutoUltimaFinisher(s,200,300,base,181,20),false);
 assert.equal(u.canAutoUltimaFinisher(s,200,300,base,180,20),true);
 assert.deepEqual(s,before);
});
test('finisher respects original cost/requirements, existing jackpots and invalid targets',()=>{
 assert.equal(typeof u.canAutoUltimaFinisher,'function');
 const s=state();
 for(const [hp,target,defense] of [[120,100,20],[200,0,20],[200,-1,20],[200,Infinity,20],[200,100,NaN]]){
  assert.equal(u.canAutoUltimaFinisher(s,hp,300,base,target,defense),false);
 }
 assert.equal(u.canAutoUltimaFinisher({...s,jackpotUntil:6},200,300,base,1,20),false);
 assert.equal(u.canAutoUltimaFinisher({...s,used:true},200,300,base,1,20),false);
});
test('neutral projection removes replaced temporary buffs and includes equipped base attack',()=>{
 assert.equal(typeof u.ultimaFinisherWindow,'function');
 const s=state(),boosted={...s,domainUntil:6,pairUntil:6,die:{face:6,positive:true,attack:80,defense:50,luckGain:40}};
 assert.equal(u.ultimaFinisherWindow(s,base,20),u.ultimaFinisherWindow(boosted,base,20));
 assert.ok(u.ultimaFinisherWindow(s,{...base,attack:75},20)>u.ultimaFinisherWindow(s,base,20));
});
