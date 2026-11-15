import assert from 'node:assert/strict';
import {test} from 'node:test';
import {PASSIVE_CAST,PROFILES,passiveTrial,passiveBalanceReport} from '../scripts/passive-balance';

test('offline fixture matches six normal attacks and does not mutate supplied statistics',()=>{
 const player={health:1000,attack:30,defense:10,speed:100},enemy={health:200,attack:10,defense:10,speed:1};
 const before=structuredClone({player,enemy});
 const result=passiveTrial({name:'Michele Castaldo',player,enemy,crit:false,trace:true});
 assert.equal(result.trace[0],'attack 1: HP 1000; enemy 176; damage 24');
 assert.equal(result.events.third,2);
 assert.deepEqual({player,enemy},before);
});
test('diagnostics preserve simultaneous KO loss, no resurrection and finite seeded replay',()=>{
 const ko=passiveTrial({name:'Stepan e Cesarini',player:{health:1,attack:100,defense:0,speed:1},enemy:{health:130,attack:1,defense:0,speed:1},crit:false});
 assert.equal(ko.winner,'enemy');assert.equal(ko.events.reunion,undefined);
 for(const name of PASSIVE_CAST){
  const options={name,seed:Math.imul(7,2654435761)>>>0};
  assert.deepEqual(passiveTrial(options),passiveTrial(options));
  assert.notEqual(passiveTrial(options).winner,'unfinished');
 }
});
test('report includes each kit, both equal-stat starting seats, real zone encounters and dispersed seeds',()=>{
 const report=passiveBalanceReport(2);
 assert.equal(report.rows.filter(r=>r.statsMode==='equal').length,30);
 assert.equal(report.rows.filter(r=>r.statsMode==='encounter').length,20);
 assert.equal(report.matches,160);
 assert.ok(report.rows.every(r=>r.unfinished===0));
});

test('diagnostic matches five completed real-component no-crit browser playthroughs',()=>{
 for(const [name,profile,winner,hp,enemyHp,actions] of [
  ['Michele Castaldo','pressure','player',117,0,9],
  ['Michele e Bruno','sparring','player',206,0,7],
  ['Stepan e Cesarini','sparring','player',223,0,6],
  ['Antonio Marino','pressure','enemy',0,0,8],
  ['Ugo e Cesarini','pressure','enemy',0,33,7],
 ] as const){
  const result=passiveTrial({name,enemy:PROFILES[profile],crit:false,random:()=>.99});
  assert.deepEqual({winner:result.winner,hp:result.hp,enemyHp:result.enemyHp,actions:result.actions},{winner,hp,enemyHp,actions},name);
 }
});
