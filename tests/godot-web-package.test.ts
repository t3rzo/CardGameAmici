import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { packageWeb,checkWeb } from '../tools/godot/package_web.mjs';

test('Windows and Linux exports produce identical signed text bytes without changing binary data',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-eol-'));
  try{
    const {mkdir}=await import('node:fs/promises');
    const binary=Buffer.from([0,13,10,255,13,0,10]);
    const results=[];
    for(const [index,eol] of ['\n','\r\n'].entries()){
      const source=join(root,'source'+index),destination=join(root,'public'+index);await mkdir(source);
      await writeFile(join(source,'index.html'),['<html>','<body>','</body></html>',''].join(eol));
      for(const name of ['index.js','index.audio.worklet.js','index.audio.position.worklet.js'])await writeFile(join(source,name),['const value=1;','void value;',''].join(eol));
      for(const name of ['index.wasm','index.pck'])await writeFile(join(source,name),binary);
      const manifest=await packageWeb(source,destination);results.push(manifest);
      assert.equal((await readFile(join(destination,manifest.id,'index.html'),'utf8')).includes('\r'),false);
      assert.deepEqual(await readFile(join(destination,manifest.id,'index.pck')),binary);
      assert.deepEqual(await checkWeb(destination),manifest);
    }
    assert.deepEqual(results[0],results[1]);
  }finally{await rm(root,{recursive:true,force:true});}
});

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
test('optional fighter packs under packs/*.pck are hashed, copied, and integrity-checked',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-packs-'));
  try{
    const source=join(root,'source'),destination=join(root,'public');
    const {mkdir}=await import('node:fs/promises');
    await mkdir(join(source,'packs'),{recursive:true});
    for(const file of ['index.html','index.js','index.wasm','index.pck'])await writeFile(join(source,file),file);
    await writeFile(join(source,'packs','michele.pck'),'michele-pack-bytes');
    await writeFile(join(source,'packs','ignored.txt'),'skip');
    const manifest=await packageWeb(source,destination);
    assert.equal(Boolean(manifest.files['packs/michele.pck']),true);
    assert.equal(Boolean(manifest.files['packs/ignored.txt']),false);
    assert.deepEqual(await checkWeb(destination),manifest);
    await writeFile(join(destination,manifest.id,'packs','michele.pck'),'corrupted');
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
test('Next production phase itself rejects missing PCK even when npm lifecycle is bypassed',async()=>{
  // Resolve Next from the parent workspace without privileged Windows symlinks.
  const root=await mkdtemp(join(process.cwd(),'.godot-next-phase-'));
  try{
    const {mkdir,copyFile}=await import('node:fs/promises');
    const source=join(root,'export'),destination=join(root,'public/battle-2d');await mkdir(source);
    for(const file of ['index.html','index.js','index.wasm','index.pck'])await writeFile(join(source,file),file);
    const manifest=await packageWeb(source,destination);
    await rm(join(destination,manifest.id,'index.pck'));
    await copyFile('next.config.mjs',join(root,'next.config.mjs'));
    await mkdir(join(root,'tools/godot'),{recursive:true});
    try{await copyFile('tools/godot/package_core.mjs',join(root,'tools/godot/package_core.mjs'));}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
    const config=(await import(pathToFileURL(join(root,'next.config.mjs')).href)).default;
    const load=(phase:string)=>typeof config==='function'?config(phase):config;
    await load('phase-development-server');
    await assert.rejects(async()=>load('phase-production-build'));
  }finally{await rm(root,{recursive:true,force:true});}
});

test('checkWeb verifies offloaded .wasm and .pck files on CDN via HEAD when excluded locally',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-cdn-'));
  try{
    const {mkdir}=await import('node:fs/promises');
    const source=join(root,'source'),destination=join(root,'public');
    await mkdir(join(source,'packs'),{recursive:true});
    for(const file of ['index.html','index.js','index.wasm','index.pck'])await writeFile(join(source,file),file);
    await writeFile(join(source,'packs','marco.pck'),'marco-pack-bytes');
    const manifest=await packageWeb(source,destination);
    // Simulate .vercelignore removing heavy binaries before Vercel build.
    await rm(join(destination,manifest.id,'index.wasm'));
    await rm(join(destination,manifest.id,'index.pck'));
    await rm(join(destination,manifest.id,'packs','marco.pck'));
    await assert.rejects(()=>checkWeb(destination),/NEXT_PUBLIC_BATTLE_2D_CDN_URL/);
    const checked:string[]=[];
    const okFetch=(async(url:string)=>{
      checked.push(url);
      const rel=url.split(`/battle-2d/${manifest.id}/`)[1];
      const info=manifest.files[rel];
      return new Response(null,{status:200,headers:{'content-length':String(info.bytes)}});
    }) as typeof fetch;
    await checkWeb(destination,{cdnUrl:'https://pub-123.r2.dev/',fetchImpl:okFetch});
    assert.equal(checked.length,3);
    const badSizeFetch=(async()=>new Response(null,{status:200,headers:{'content-length':'999999'}})) as typeof fetch;
    await assert.rejects(()=>checkWeb(destination,{cdnUrl:'https://pub-123.r2.dev',fetchImpl:badSizeFetch}),/size mismatch/i);
    const missingFetch=(async()=>new Response(null,{status:404})) as typeof fetch;
    await assert.rejects(()=>checkWeb(destination,{cdnUrl:'https://pub-123.r2.dev',fetchImpl:missingFetch}),/missing/i);
  }finally{await rm(root,{recursive:true,force:true});}
});
