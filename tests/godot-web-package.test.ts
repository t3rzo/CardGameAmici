import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packageWeb,checkWeb } from '../tools/godot/package_web.mjs';

test('complete runtime packages and validates; missing and corrupt files fail',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-package-'));
  try{
    const source=join(root,'source'),destination=join(root,'public');
    const {mkdir}=await import('node:fs/promises');await mkdir(source);
    await assert.rejects(()=>packageWeb(source,destination));
    for(const file of ['index.html','index.js','index.wasm','index.pck'])await writeFile(join(source,file),file);
    await writeFile(join(source,'test-secret.txt'),'not exported');
    const manifest=await packageWeb(source,destination);
    assert.deepEqual(await checkWeb(destination),manifest);
    assert.equal(Object.keys(manifest.files).includes('test-secret.txt'),false);
    await writeFile(join(destination,manifest.id,'index.pck'),'tampered');
    await assert.rejects(()=>checkWeb(destination),/integrity/i);
  }finally{await rm(root,{recursive:true,force:true});}
});
test('public manifest cannot escape its version directory',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-package-'));
  try{
    await writeFile(join(root,'manifest.json'),JSON.stringify({version:1,id:'../escape',entry:'/outside',files:{}}));
    await assert.rejects(()=>checkWeb(root),/manifest/i);
  }finally{await rm(root,{recursive:true,force:true});}
});
