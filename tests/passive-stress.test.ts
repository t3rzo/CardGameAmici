import assert from 'node:assert/strict';
import {test} from 'node:test';
import {passiveStressReport} from '../scripts/passive-stress';

test('holdout matrix covers scales, critical chance, low HP and every zone without invalid outcomes',()=>{
 const report=passiveStressReport(2);
 assert.equal(report.rows.length,540);assert.equal(report.encounters.length,65);assert.equal(report.matches,1210);
 assert.ok(report.rows.every(row=>row.invalid===0&&row.unfinished===0));
 assert.ok(report.encounters.every(row=>row.unfinished===0));
 assert.deepEqual([...new Set(report.encounters.map(row=>row.zone))],['foresta','città','torre','lungomare','trono']);
 assert.equal(new Set(report.rows.map(row=>row.name)).size,5);
 assert.equal(new Set(report.rows.map(row=>row.hpFraction)).size,3);
 assert.equal(new Set(report.rows.map(row=>row.critChance)).size,2);
});
