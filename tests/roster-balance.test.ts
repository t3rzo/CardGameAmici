import assert from 'node:assert/strict';
import {test} from 'node:test';
import {passiveTrial,PROFILES} from '../scripts/passive-balance';
import {rosterBalanceReport} from '../scripts/roster-balance';

test('diagnostic executes actual new kit triggers rather than simulating plain attacks',()=>{
 const bruno=passiveTrial({name:'Bruno Silvati',enemy:PROFILES.endurance,crit:false});
 assert.ok(bruno.events.ward>0);assert.ok(bruno.events.counter>0);
 const ugo=passiveTrial({name:'Ugo Verola',enemy:PROFILES.endurance,crit:false});
 assert.equal(ugo.events.growth,4);assert.ok(ugo.events.siphon>0);
});
test('all twenty new kits finish in both seats and all actual zone matchups without invalid HP',()=>{
 const report=rosterBalanceReport(8);
 assert.equal(report.rows.length,120);assert.equal(report.encounters.length,260);
 assert.ok([...report.rows,...report.encounters].every(row=>row.unfinished===0&&row.invalid===0));
});
