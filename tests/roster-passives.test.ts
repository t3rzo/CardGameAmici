import assert from 'node:assert/strict';
import {test} from 'node:test';
import {CARDS} from '../lib/data/cards';
import {characterPassives} from '../lib/data/passives';
import {battleSkillKeys,passiveOnlyCombat} from '../lib/game/combat-mode';
import {ROSTER_PASSIVES} from '../lib/data/roster-passives';
import {createRosterPassives,beginRosterPlayerTurn,isMarcoIraReady,isMarcoRageActive,rosterStats,rosterAttackDamage,rosterIncomingDamage,resolveRosterAttack,resolveRosterResponse,resolveRosterTurnEnd,rosterPassiveStatus} from '../lib/game/roster-passives';

const base={health:300,attack:50,defense:20,speed:30};
test('all25 actual cards have descriptions and no active or randomized loadout',()=>{
 assert.equal(CARDS.length,25);
 for(const card of CARDS){assert.equal(passiveOnlyCombat(card.name),true,card.name);assert.deepEqual(battleSkillKeys(card.name,()=>{throw Error('unused RNG');}),[]);assert.ok(characterPassives(card.name).length>=2,card.name);}
 assert.equal(Object.keys(ROSTER_PASSIVES).length,20);
 for(const name of ['Michele Castaldo','Michele e Bruno','Stepan e Cesarini','Antonio Marino','Ugo e Cesarini','Unknown fighter'])assert.equal(createRosterPassives(name),null);
});
test('Bruno blocks each second incoming hit, then counters real loss once with a maxHP cap',()=>{
 let s=createRosterPassives('Bruno Silvati')!;
 const first=resolveRosterResponse(s,50,300,300,300);s=first.state!;
 assert.equal(first.damage,50);assert.equal(first.enemyHp,300);
 const preview=rosterIncomingDamage(s,50);assert.equal(preview,32);assert.equal(s.responses,1);
 const second=resolveRosterResponse(s,50,250,300,300);
 assert.equal(second.playerHp,218);assert.equal(second.enemyHp,284);assert.equal(second.reflected,16);
 assert.equal(resolveRosterResponse(s,200,250,300,300).reflected,24);
 assert.equal(resolveRosterResponse(s,50,1,300,300).reflected,0); // dead defenders never counter
});
test('percentage arithmetic floors exact decimal results rather than binary floating point artifacts',()=>{
 const s={...createRosterPassives('Stepan Maksyimiv')!,responses:2};
 assert.equal(rosterIncomingDamage(s,90),63);
});
test('Marco Manna Pasta e Piselli prepares for 2 turns, powers up for 2 turns, then triggers Ira del Murcia permanently',()=>{
 let s=createRosterPassives('Marco Manna')!;
 assert.equal(isMarcoRageActive(s),false);
 // Turn 1: preparation (-15% ATK, -5% DEF)
 s=beginRosterPlayerTurn(s)!;
 assert.equal(rosterStats(base,s).attack,42.5);
 assert.equal(rosterStats(base,s).defense,19);
 const t1=resolveRosterAttack(s,40,200,500,300,500);
 s=t1.state!;
 assert.equal(t1.healed,0);
 assert.equal(isMarcoIraReady(s,200,460),false);
 // Turn 2: completes preparation -> heals 40% max HP (120)
 s=beginRosterPlayerTurn(s)!;
 const t2=resolveRosterAttack(s,40,150,460,300,500);
 s=t2.state!;
 assert.equal(t2.healed,120);
 assert.equal(t2.playerHp,270);
 // Turn 3: first powered turn (+70% ATK, +40% DEF)
 s=beginRosterPlayerTurn(s)!;
 assert.equal(rosterStats(base,s).attack,85);
 assert.equal(rosterStats(base,s).defense,28);
 const t3=resolveRosterAttack(s,40,270,420,300,500);
 s=t3.state!;
 assert.equal(isMarcoIraReady(s,270,380),false);
 // Turn 4: second powered turn -> Ira del Murcia triggers at end of turn
 s=beginRosterPlayerTurn(s)!;
 const t4=resolveRosterAttack(s,40,180,380,300,500);
 s=t4.state!;
 assert.equal(isMarcoIraReady(s,180,340),true);
 const ira=resolveRosterTurnEnd(s,180,340,300);
 s=ira.state!;
 assert.equal(ira.damage,102); // 30% of 340
 assert.equal(ira.healed,90); // 30% of 300
 assert.equal(ira.playerHp,270);
 assert.equal(ira.enemyHp,238);
 assert.equal(isMarcoRageActive(s),true);
 // Permanent Phase 2 Rage stats immediately active (+50% ATK, +20% DEF) and Ira cannot re-trigger
 assert.equal(rosterStats(base,s).attack,75);
 assert.equal(rosterStats(base,s).defense,24);
 assert.equal(resolveRosterTurnEnd(s,270,238,300).events.length,0);
 // Turn 5 stays permanently in Rage
 s=beginRosterPlayerTurn(s)!;
 assert.equal(rosterStats(base,s).attack,75);
 assert.equal(rosterStats(base,s).defense,24);
});
test('growth is capped, starts after completed attacks and never edits base stats',()=>{
 let s=createRosterPassives('Ugo Verola')!;
 assert.equal(rosterStats(base,s).attack,50);
 for(let i=0;i<12;i++)s=resolveRosterAttack(s,20,200,9999,300).state!;
 assert.equal(s.attacks,12);assert.equal(rosterStats(base,s).attack,62);
 assert.equal(base.attack,50);assert.equal(createRosterPassives('Ugo Verola')!.attacks,0);
});
test('periodic and opening damage previews match resolution without consuming counters',()=>{
 let s=createRosterPassives('Marco e Bruno')!;
 for(let i=1;i<=4;i++){assert.equal(rosterAttackDamage(s,100,1000,1000),i===3?140:100);const r=resolveRosterAttack(s,100,300,1000,300,1000);assert.equal(r.damage,i===3?140:100);s=r.state!;}
 const opening=createRosterPassives('Marco e Stepan')!;
 assert.equal(rosterAttackDamage(opening,100,1000,1000),130);
 const finisher=createRosterPassives('Marco e Cesarini')!;
 assert.equal(rosterAttackDamage(finisher,100,350,1000),100);
 assert.equal(rosterAttackDamage(finisher,100,349,1000),135);
});
test('once-only recovery uses strict threshold, clamps and never rescues lethal or completed fights',()=>{
 const s=createRosterPassives('Antonio e Bruno')!;
 assert.equal(resolveRosterResponse(s,1,136,300,300).healed,0);
 const r=resolveRosterResponse(s,2,136,300,300);assert.equal(r.healed,54);assert.equal(r.playerHp,188);
 assert.equal(resolveRosterResponse(r.state,100,188,300,300).healed,0);
 assert.equal(resolveRosterResponse(s,999,136,300,300).healed,0);
 assert.equal(resolveRosterResponse(s,2,136,0,300).healed,0);
});
test('drain uses real removed HP, caps by maxHP and cannot heal after a killing blow',()=>{
 let s=createRosterPassives('Antonio e Bruno')!;s=resolveRosterAttack(s,10,100,300,300).state!;
 const r=resolveRosterAttack(s,100,100,300,300);assert.equal(r.healed,12);assert.equal(r.playerHp,112);
 assert.equal(resolveRosterAttack(s,1000,100,10,300).healed,0);
 const copy=JSON.stringify(s);rosterPassiveStatus(s,ROSTER_PASSIVES[s.name][0].id);assert.equal(JSON.stringify(s),copy);
});
test('all kit outcomes stay finite and bounded with deterministic state and no save/RNG dependencies',()=>{
 for(const name of Object.keys(ROSTER_PASSIVES)){
  let state=createRosterPassives(name)!;let hp=300,enemyHp=2000;
  for(let i=0;i<20&&hp>0&&enemyHp>0;i++){
   const a=resolveRosterAttack(state,30,hp,enemyHp,300,2000);state=a.state!;hp=a.playerHp;enemyHp=a.enemyHp;
   const r=resolveRosterResponse(state,35,hp,enemyHp,300);state=r.state!;hp=r.playerHp;enemyHp=r.enemyHp;
   assert.ok(Number.isFinite(hp)&&hp>=0&&hp<=300,name);assert.ok(Number.isFinite(enemyHp)&&enemyHp>=0,name);
  }
 }
});
