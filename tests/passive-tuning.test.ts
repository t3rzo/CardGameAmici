import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createMicheleBrunoPassives,queueBreeze,consumeBreeze} from '../lib/game/michele-bruno-passives';
import {createStepanCesariniPassives,resolveStepanAttack,resolveRimpatriata} from '../lib/game/stepan-cesarini-passives';
import {createAntonioPassives,checkCanineActivation} from '../lib/game/antonio-passives';

test('Brezza returns 40% actual loss capped at 10% max, never reviving or banking recovery',()=>{
 const state=createMicheleBrunoPassives('Michele e Bruno');
 assert.equal(queueBreeze(state,40,150)!.pendingHeal,15);
 assert.equal(queueBreeze(state,20,150)!.pendingHeal,8);
 assert.equal(queueBreeze(state,2,150)!.pendingHeal,0);
 const lost=consumeBreeze(queueBreeze(state,40,150),0,150,100);
 assert.equal(lost.playerHp,0);assert.equal(lost.state!.pendingHeal,null);
});
test('Stepan gets a distinct 50% opening with the same 15% actual-loss risk and one 30% recovery',()=>{
 const state=createStepanCesariniPassives('Stepan e Cesarini');
 const hit=resolveStepanAttack(state,100,60,200);
 assert.equal(hit.damage,150);assert.equal(hit.selfDamage,22);assert.equal(hit.playerHp,38);
 const healed=resolveRimpatriata(hit.state,hit.playerHp,hit.enemyHp,100,hit.selfDamage);
 assert.equal(healed.healed,30);assert.equal(healed.playerHp,68);
 assert.equal(resolveRimpatriata(healed.state,20,100,100,48).healed,0);
});
test('canine comeback opens strictly below 40%, retains damage/life gates and never revives',()=>{
 const state=createAntonioPassives('Antonio Marino');
 assert.equal(checkCanineActivation(state,40,100,100,60).activated,false);
 assert.equal(checkCanineActivation(state,39,100,100,61).activated,true);
 assert.equal(checkCanineActivation(state,39,100,100,0).activated,false);
 assert.equal(checkCanineActivation(state,0,100,100,100).activated,false);
});
