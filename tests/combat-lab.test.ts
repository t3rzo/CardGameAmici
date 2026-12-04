import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createLab, actLab, legalLabMoves, chooseLabMove, parseLabSeed} from '../lib/game/combat-lab';

test('seed field preserves valid zero and rejects empty/nonfinite input',()=>{
 assert.equal(parseLabSeed('0'),0);assert.equal(parseLabSeed('12'),12);
 assert.equal(parseLabSeed(''),12345);assert.equal(parseLabSeed('Infinity'),12345);
});

test('one action per turn, rejected/stale commands preserve state and RNG',()=>{
 const s=createLab(); const snapshot=structuredClone(s);
 assert.equal(actLab(s,'bruno','attack'),s);
 const next=actLab(s,'michele','attack');
 assert.equal(next.turn,'bruno'); assert.deepEqual(s,snapshot);
 assert.equal(actLab(next,'michele','attack'),next);
});
test('Guard reduces a direct hit; Feint removes the stance and does more against it',()=>{
 const guarded=actLab(createLab({first:'bruno'}),'bruno','guard');
 const hit=actLab(guarded,'michele','attack'), feint=actLab(guarded,'michele','feint');
 assert.equal(hit.fighters.bruno.hp,300-26);
 assert.equal(feint.fighters.bruno.hp,300-32);
 assert.equal(feint.fighters.bruno.guard,false);
});
test('Immobile earns one paid riposte; Feint denies it; support waits it out',()=>{
 const s=actLab(createLab({first:'bruno'}),'bruno','immobile');
 assert.equal(s.fighters.michele.hp,240,'counter preparation maintains pressure with one Furia-strength hit');
 assert.ok(actLab(s,'michele','attack').fighters.bruno.riposte);
 assert.equal(actLab(s,'michele','feint').fighters.bruno.riposte,false);
 assert.equal(actLab(s,'michele','shield').fighters.bruno.riposte,false);
 const earned=actLab(s,'michele','attack');
 assert.ok(legalLabMoves(earned).includes('riposte'));
 const next=actLab(earned,'bruno','riposte');
 assert.equal(next.turn,'michele'); assert.equal(next.fighters.bruno.riposte,false);
 assert.equal(next.fighters.michele.hp,128);
});
test('Feint denies full Riposta but exposes a smaller, paid Punizione; support denies both',()=>{
 const stance=actLab(createLab({first:'bruno'}),'bruno','immobile');
 const feint=actLab(stance,'michele','feint');
 assert.equal(feint.fighters.bruno.riposte,false);
 assert.ok(legalLabMoves(feint).includes('punish'));
 const punished=actLab(feint,'bruno','punish');
 assert.equal(punished.fighters.michele.hp,132);
 assert.equal(punished.turn,'michele');
 const waited=actLab(stance,'michele','shield');
 assert.equal(legalLabMoves(waited).includes('punish'),false);
 assert.equal(legalLabMoves(waited).includes('riposte'),false);
 assert.equal(legalLabMoves(actLab(feint,'bruno','guard')).includes('punish'),false);
});
test('riposte expires if another action is chosen; counter shares Scudo cooldown',()=>{
 const s=actLab(actLab(createLab({first:'bruno'}),'bruno','immobile'),'michele','attack');
 assert.equal(s.fighters.bruno.cooldowns.shield,1);
 assert.equal(legalLabMoves(s).includes('shield'),false);
 assert.equal(actLab(s,'bruno','guard').fighters.bruno.riposte,false);
});

test('counter cycle returns after two owner turns; response recovers 75% actual HP removed',()=>{
 let s=actLab(createLab({first:'bruno'}),'bruno','immobile');
 s=actLab(s,'michele','furia');
 assert.equal(s.fighters.bruno.readDamage,39);
 s.fighters.bruno.hp=100;
 s=actLab(s,'bruno','riposte');
 assert.equal(s.fighters.michele.hp,102);
 assert.equal(s.fighters.bruno.hp,203);
 assert.equal(s.fighters.bruno.readDamage,0);
 s=actLab(s,'michele','attack');
 assert.ok(legalLabMoves(s).includes('immobile'));
 assert.equal(chooseLabMove(s,'counter'),'immobile','maintain counter cycle before optional recovery');
});

test('response bonus is capped, recovery respects Fondatore and never exceeds max HP',()=>{
 const s=createLab({first:'bruno',passives:true});
 s.fighters.bruno.riposte=true;s.fighters.bruno.readDamage=9999;s.fighters.bruno.hp=100;
 s.fighters.michele.hp=10;
 const hit=actLab(s,'bruno','riposte');
 assert.equal(hit.fighters.michele.hp,190,'original Fondatore and SS3 resolve');
 assert.equal(hit.fighters.bruno.hp,106,'only 9 HP removed before original SS3 healing');
 const capped=createLab({first:'bruno'});
 capped.fighters.bruno.riposte=true;capped.fighters.bruno.readDamage=9999;
 const result=actLab(capped,'bruno','riposte');
 assert.equal(result.fighters.michele.hp,90,'base60 + capped150 bonus');
 assert.equal(result.fighters.bruno.hp,300);
});

test('support policy can bait Immobile without spending Michele third hit',()=>{
 const s=actLab(createLab({first:'bruno',passives:true}),'bruno','immobile');
 s.fighters.michele.passive!.attacks=2;
 assert.equal(chooseLabMove(s,'support'),'shield');
 s.fighters.michele.cooldowns.shield=2;
 assert.equal(chooseLabMove(s,'support'),'guard');
 const waited=actLab(s,'michele','guard');
 assert.equal(waited.fighters.bruno.punish,false);
 assert.equal(waited.fighters.michele.passive!.attacks,2);
});
test('independent cooldowns tick only at owner turn starts; healing cannot exceed max HP',()=>{
 let s=actLab(createLab(),'michele','furia');
 assert.equal(s.fighters.michele.cooldowns.furia,2);
 s=actLab(s,'bruno','guard');
 assert.equal(s.fighters.michele.cooldowns.furia,1);
 assert.ok(legalLabMoves(s).includes('shield'));
 s=actLab(s,'michele','shield'); s=actLab(s,'bruno','heal');
 assert.equal(s.fighters.michele.cooldowns.furia,0);
 assert.equal(s.fighters.bruno.hp,300);
});
test('Michele third hit is preserved by support, consumed by Feint and Furia',()=>{
 const s=createLab({passives:true}); s.fighters.michele.passive!.attacks=2;
 assert.equal(actLab(s,'michele','guard').fighters.michele.passive!.attacks,2);
 const hit=actLab(s,'michele','furia');
 assert.equal(hit.fighters.bruno.hp,221); assert.equal(hit.fighters.michele.passive!.attacks,0);
 assert.equal(actLab(s,'michele','feint').fighters.bruno.hp,258);
});
test('approved Fondatore and SS3 settle once; lethal KO stops further input',()=>{
 const s=createLab({first:'bruno',passives:true}); s.fighters.michele.hp=10;
 const next=actLab(s,'bruno','attack');
 assert.equal(next.fighters.michele.hp,190);
 assert.equal(next.fighters.michele.passive!.founderUsed,true);
 assert.equal(next.fighters.michele.passive!.form,'ssj3');
 const kill=createLab(); kill.fighters.bruno.hp=1;
 const over=actLab(kill,'michele','attack'); assert.equal(over.winner,'michele');
 assert.equal(actLab(over,'bruno','heal'),over);
});
test('seeded fixtures replay identically and every bot profile chooses legal commands',()=>{
 for(const profile of ['pressure','counter','support'] as const){
  let a=createLab({crit:true,seed:12}), b=createLab({crit:true,seed:12});
  for(let i=0;i<80&&!a.winner;i++){
   const move=chooseLabMove(a,profile); assert.ok(legalLabMoves(a).includes(move));
   a=actLab(a,a.turn,move); b=actLab(b,b.turn,move);
  }
  assert.deepEqual(a,b);
 }
});
test('Scudo survives Feint and consumes only incoming offensive actions',()=>{
 let s=actLab(createLab({first:'bruno'}),'bruno','shield');
 s=actLab(s,'michele','guard'); assert.equal(s.fighters.bruno.shield!.remainingTurns,2);
 s=actLab(s,'bruno','guard'); s=actLab(s,'michele','feint');
 assert.equal(s.fighters.bruno.shield!.remainingTurns,1);
 assert.equal(s.fighters.bruno.hp,272);
 s=actLab(s,'bruno','attack'); s=actLab(s,'michele','attack');
 assert.equal(s.fighters.bruno.shield,null);
});
test('stale version on a later owner turn cannot replay an old action',()=>{
 const s=actLab(actLab(createLab({crit:true}),'michele','attack'),'bruno','attack');
 assert.equal(actLab(s,'michele','attack',0),s);
 assert.equal(actLab(s,'michele','heal'),s);
});
test('Feint cannot erase a token earned earlier; lethal hits never earn a token',()=>{
 const s=createLab(); s.fighters.bruno.guard=true;s.fighters.bruno.counter=true;s.fighters.bruno.riposte=true;
 assert.equal(actLab(s,'michele','feint').fighters.bruno.riposte,true);
 s.fighters.bruno.hp=1;s.fighters.bruno.riposte=false;
 assert.equal(actLab(s,'michele','attack').fighters.bruno.riposte,false);
});
