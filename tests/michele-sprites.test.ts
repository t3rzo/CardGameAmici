import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const root=join(process.cwd(),'art/michele-castaldo/frames24');
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'));
test('Michele forms share one physical scale, with the halo above the body',()=>{
  const reference=read(join(root,'base-idle-pixel/finish.json'));
  for(const form of ['base','ss3'])for(const action of ['idle','attack','skill','hit','defeat']){
    const finish=read(join(root,`${form}-${action}-pixel/finish.json`));
    assert.equal(finish.frames.length,24);
    assert.equal(finish.scale,reference.scale,`${form}/${action} resized the actor`);
    assert.deepEqual(finish.size,[200,180]);assert.deepEqual(finish.anchor,[100,170]);
    assert.equal(finish.displaySizes[0].alphaBinary,true);
  }
  assert.equal(read(join(root,'transformation-pixel/finish.json')).scale,reference.scale);
});
test('action guards and transformation endpoints use the accepted form poses exactly',()=>{
  const same=(a:string,b:string)=>assert.deepEqual(readFileSync(join(root,a)),readFileSync(join(root,b)));
  for(const form of ['base','ss3'])for(const [row,action] of ['idle','attack','skill','hit','defeat'].entries()){
    if(action==='idle')continue;
    same(`${form}-runtime/frames/${String(row*24).padStart(3,'0')}.png`,`${form}-idle-pixel/frames/00.png`);
    if(action!=='defeat')same(`${form}-runtime/frames/${String(row*24+23).padStart(3,'0')}.png`,`${form}-idle-pixel/frames/00.png`);
  }
  same('base-runtime/frames/120.png','base-idle-pixel/frames/00.png');
  same('base-runtime/frames/143.png','ss3-idle-pixel/frames/00.png');
});
