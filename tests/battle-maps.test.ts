import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BATTLE_ZONES } from '../lib/data/zones';
import { BATTLE_MAPS, getBattleMap } from '../lib/battle-maps';
import { BattleScenery } from '../components/BattleScenery';

test('all existing zones have themed normal art and only five have boss art',()=>{
  assert.deepEqual(BATTLE_MAPS.map(z=>z.id),BATTLE_ZONES.map(z=>z.id));
  assert.equal(BATTLE_MAPS.filter(z=>z.boss).length,5);
  assert.equal(new Set(BATTLE_MAPS.flatMap(z=>[z.normal.id,...(z.boss?[z.boss.id]:[])])).size,11);
  for(const zone of BATTLE_ZONES){
    const normal=getBattleMap(zone.id,false),boss=getBattleMap(zone.id,true);
    assert.equal(normal.id.endsWith('-normal'),true);
    assert.equal(boss.id.endsWith('-boss'),Boolean(zone.boss));
    if(!zone.boss)assert.deepEqual(normal,boss);
  }
  for(const unknown of ['missing','constructor','__proto__',''])assert.deepEqual(getBattleMap(unknown,true),getBattleMap('foresta',false));
});
test('eleven PNGs are 640x360 and identical in the browser and Godot bundles',()=>{
  const catalog=JSON.parse(readFileSync('lib/data/battle-maps.json','utf8'));
  assert.deepEqual(catalog,JSON.parse(readFileSync('godot/assets/battle/maps.json','utf8')));
  for(const zone of BATTLE_MAPS)for(const asset of [zone.normal,...(zone.boss?[zone.boss]:[])]){
    const browser=readFileSync('public'+asset.src);
    const native=readFileSync('godot/'+asset.godotTexture.replace('res://',''));
    assert.deepEqual([browser.readUInt32BE(16),browser.readUInt32BE(20)],[640,360],asset.id);
    assert.deepEqual(browser,native);
    assert.equal(createHash('sha256').update(browser).digest('hex'),asset.sha256);
  }
});
test('classic scenery uses the selected normal or boss without adding controls or actors',()=>{
  for(const zone of BATTLE_ZONES)for(const isBoss of [false,true]){
    const html=renderToStaticMarkup(createElement(BattleScenery,{zone:zone.id,isBoss}));
    assert.ok(html.includes(getBattleMap(zone.id,isBoss).src));
    assert.ok(html.includes('aria-hidden="true"'));
    assert.ok(!/<(?:button|iframe|video|canvas)\b/.test(html));
  }
});
