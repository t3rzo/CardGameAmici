import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp,writeFile,readFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { packageWeb,checkWeb } from '../tools/godot/package_web.mjs';
import { pullWebBinaries } from '../tools/godot/pull_cdn.mjs';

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

test('packageWeb injects content-addressed battle2d-wasm meta idempotently and records wasmPath',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-wasm-meta-'));
  try{
    const {mkdir}=await import('node:fs/promises');
    const source=join(root,'source'),destination=join(root,'public');
    await mkdir(source);
    await writeFile(
      join(source,'index.html'),
      '<!doctype html><html><head><title>Battle</title><meta name="battle2d-wasm" content="/battle-2d/engine/0000000000000000/index.wasm"></head><body></body></html>\n',
    );
    for(const file of ['index.js','index.wasm','index.pck'])await writeFile(join(source,file),file+'-bytes');
    const manifest=await packageWeb(source,destination);
    const expectedWasmId=manifest.files['index.wasm'].sha256.slice(0,16);
    const expectedWasmPath=`/battle-2d/engine/${expectedWasmId}/index.wasm`;
    assert.equal(manifest.wasmPath,expectedWasmPath);
    const html=await readFile(join(destination,manifest.id,'index.html'),'utf8');
    const metaMatches=html.match(/<meta name="battle2d-wasm" content="([^"]+)">/g)??[];
    assert.equal(metaMatches.length,1);
    assert.ok(html.includes(`<meta name="battle2d-wasm" content="${expectedWasmPath}">\n</head>`));
    assert.deepEqual(await checkWeb(destination),manifest);
    // Tampering with wasmPath in manifest.json must be rejected.
    const badManifest={...manifest,wasmPath:'/battle-2d/engine/ffffffffffffffff/index.wasm'};
    await writeFile(join(destination,'manifest.json'),JSON.stringify(badManifest,null,2)+'\n');
    await assert.rejects(()=>checkWeb(destination),/wasmPath/i);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('checkWeb verifies offloaded .wasm (engine path) and .pck files on CDN via HEAD when excluded locally',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-cdn-'));
  try{
    const {mkdir}=await import('node:fs/promises');
    const source=join(root,'source'),destination=join(root,'public');
    await mkdir(join(source,'packs'),{recursive:true});
    for(const file of ['index.html','index.js','index.wasm','index.pck'])await writeFile(join(source,file),file);
    await writeFile(join(source,'packs','marco.pck'),'marco-pack-bytes');
    const manifest=await packageWeb(source,destination);
    assert.ok(manifest.wasmPath);
    // Simulate .vercelignore removing heavy binaries before Vercel build.
    await rm(join(destination,manifest.id,'index.wasm'));
    await rm(join(destination,manifest.id,'index.pck'));
    await rm(join(destination,manifest.id,'packs','marco.pck'));
    await assert.rejects(()=>checkWeb(destination),/NEXT_PUBLIC_BATTLE_2D_CDN_URL/);
    const checked:string[]=[];
    const okFetch=(async(url:string)=>{
      checked.push(url);
      const rel=url===`https://pub-123.r2.dev${manifest.wasmPath}`?'index.wasm':url.split(`/battle-2d/${manifest.id}/`)[1];
      const info=manifest.files[rel];
      assert.ok(info,`unexpected CDN URL: ${url}`);
      return new Response(null,{status:200,headers:{'content-length':String(info.bytes)}});
    }) as typeof fetch;
    await checkWeb(destination,{cdnUrl:'https://pub-123.r2.dev/',fetchImpl:okFetch});
    assert.equal(checked.length,3);
    assert.ok(checked.includes(`https://pub-123.r2.dev${manifest.wasmPath}`));
    assert.ok(checked.includes(`https://pub-123.r2.dev/battle-2d/${manifest.id}/index.pck`));
    assert.ok(checked.includes(`https://pub-123.r2.dev/battle-2d/${manifest.id}/packs/marco.pck`));
    const badSizeFetch=(async()=>new Response(null,{status:200,headers:{'content-length':'999999'}})) as typeof fetch;
    await assert.rejects(()=>checkWeb(destination,{cdnUrl:'https://pub-123.r2.dev',fetchImpl:badSizeFetch}),/size mismatch/i);
    const missingFetch=(async()=>new Response(null,{status:404})) as typeof fetch;
    await assert.rejects(()=>checkWeb(destination,{cdnUrl:'https://pub-123.r2.dev',fetchImpl:missingFetch}),/missing/i);
  }finally{await rm(root,{recursive:true,force:true});}
});

test('pullWebBinaries downloads missing .wasm/.pck via wasmPath, skips verified files, and rejects sha256 mismatch',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-pull-'));
  try{
    const {mkdir}=await import('node:fs/promises');
    const source=join(root,'source'),destination=join(root,'public');
    await mkdir(join(source,'packs'),{recursive:true});
    const payloads:Record<string,Buffer>={
      'index.wasm':Buffer.from('wasm-engine-bytes'),
      'index.pck':Buffer.from('slim-index-pck-bytes'),
      'packs/mario.pck':Buffer.from('mario-pack-bytes'),
    };
    await writeFile(join(source,'index.html'),'<html><head></head><body></body></html>\n');
    await writeFile(join(source,'index.js'),'console.log(1);\n');
    for(const [rel,buf] of Object.entries(payloads))await writeFile(join(source,...rel.split('/')),buf);
    const manifest=await packageWeb(source,destination);
    assert.ok(manifest.wasmPath);

    // Delete all binaries locally to simulate a fresh git clone.
    for(const rel of Object.keys(payloads))await rm(join(destination,manifest.id,...rel.split('/')));

    const fetched:string[]=[];
    const cdn='https://t3rzo.github.io/CardGameAmici';
    const okFetch=(async(url:string)=>{
      fetched.push(url);
      if(url===`${cdn}${manifest.wasmPath}`)return new Response(new Uint8Array(payloads['index.wasm']),{status:200});
      const rel=url.split(`/battle-2d/${manifest.id}/`)[1];
      const buf=payloads[rel];
      assert.ok(buf,`unexpected pull URL: ${url}`);
      return new Response(new Uint8Array(buf),{status:200});
    }) as typeof fetch;

    const first=await pullWebBinaries(destination,{cdnUrl:cdn,fetchImpl:okFetch,log:()=>{}});
    assert.equal(first.downloaded,3);
    assert.equal(first.skipped,0);
    assert.ok(fetched.includes(`${cdn}${manifest.wasmPath}`));
    assert.ok(fetched.includes(`${cdn}/battle-2d/${manifest.id}/index.pck`));
    assert.ok(fetched.includes(`${cdn}/battle-2d/${manifest.id}/packs/mario.pck`));

    // Second run must skip all 3 already-verified binaries with zero network requests.
    fetched.length=0;
    const second=await pullWebBinaries(destination,{cdnUrl:cdn,fetchImpl:okFetch,log:()=>{}});
    assert.equal(second.downloaded,0);
    assert.equal(second.skipped,3);
    assert.equal(fetched.length,0);

    // Corrupted bytes with same length must be rejected BEFORE writing to disk.
    await rm(join(destination,manifest.id,'packs','mario.pck'));
    const badFetch=(async()=>new Response(new Uint8Array(Buffer.from('XXXXX-pack-bytes')),{status:200})) as typeof fetch;
    await assert.rejects(()=>pullWebBinaries(destination,{cdnUrl:cdn,fetchImpl:badFetch,log:()=>{}}),/sha-256 mismatch/i);
    await assert.rejects(()=>readFile(join(destination,manifest.id,'packs','mario.pck')));
  }finally{await rm(root,{recursive:true,force:true});}
});

function buildTestPck(entries:Array<{path:string;data:Buffer}>):Buffer{
  const fileBase=112;
  const header=Buffer.alloc(fileBase);
  header.write('GDPC',0,'ascii');
  header.writeUInt32LE(4,4); // pack format version 4
  header.writeUInt32LE(4,8); // major
  header.writeUInt32LE(7,12); // minor
  header.writeUInt32LE(2,16); // patch
  header.writeUInt32LE(2,20); // PACK_REL_FILEBASE
  header.writeBigUInt64LE(BigInt(fileBase),24);
  const payloads:Buffer[]=[];
  const dirParts:Buffer[]=[];
  const countBuf=Buffer.alloc(4);
  countBuf.writeUInt32LE(entries.length,0);
  dirParts.push(countBuf);
  let relOffset=0;
  for(const entry of entries){
    const rawPath=Buffer.from(entry.path,'utf8');
    const paddedLen=(rawPath.length+3)&~3;
    const pathBuf=Buffer.alloc(paddedLen);
    rawPath.copy(pathBuf);
    const meta=Buffer.alloc(4+paddedLen+8+8+16+4);
    meta.writeUInt32LE(paddedLen,0);
    pathBuf.copy(meta,4);
    meta.writeBigUInt64LE(BigInt(relOffset),4+paddedLen);
    meta.writeBigUInt64LE(BigInt(entry.data.length),4+paddedLen+8);
    dirParts.push(meta);
    payloads.push(entry.data);
    relOffset+=entry.data.length;
  }
  const dirOffset=fileBase+relOffset;
  header.writeBigUInt64LE(BigInt(dirOffset),32);
  return Buffer.concat([header,...payloads,...dirParts]);
}

test('strict GDPC validation accepts valid index.pck and rejects 0-byte or corrupted project.binary',async()=>{
  const root=await mkdtemp(join(tmpdir(),'godot-gdpc-'));
  try{
    const {mkdir}=await import('node:fs/promises');
    const validSettings=Buffer.concat([Buffer.from('ECFG','ascii'),Buffer.alloc(24,1)]);
    const validIndexPck=buildTestPck([
      {path:'project.binary',data:validSettings},
      {path:'main.gdc',data:Buffer.from('GDSCe0000000')},
    ]);
    const source=join(root,'source'),destination=join(root,'public');
    await mkdir(join(source,'packs'),{recursive:true});
    await writeFile(join(source,'index.html'),'<html><head></head><body></body></html>\n');
    await writeFile(join(source,'index.js'),'console.log(1);\n');
    await writeFile(join(source,'index.wasm'),Buffer.from('wasm'));
    await writeFile(join(source,'index.pck'),validIndexPck);
    const manifest=await packageWeb(source,destination,{strictPck:true});
    assert.deepEqual(await checkWeb(destination,{strictPck:true}),manifest);

    // 0-byte project.binary in index.pck must be rejected by both packageWeb and checkWeb.
    const zeroIndexPck=buildTestPck([{path:'project.binary',data:Buffer.alloc(0)}]);
    await writeFile(join(source,'index.pck'),zeroIndexPck);
    await assert.rejects(()=>packageWeb(source,join(root,'bad1'),{strictPck:true}),/zero-byte entry "project\.binary"/i);
    await writeFile(join(destination,manifest.id,'index.pck'),zeroIndexPck);
    const updatedManifest={...manifest,files:{...manifest.files,'index.pck':{sha256:(await import('node:crypto')).createHash('sha256').update(zeroIndexPck).digest('hex'),bytes:zeroIndexPck.length}}};
    updatedManifest.id=(await import('node:crypto')).createHash('sha256').update(JSON.stringify(updatedManifest.files)).digest('hex').slice(0,16);
    updatedManifest.entry=`/battle-2d/${updatedManifest.id}/index.html`;
    const badCheckDir=join(root,'bad-check');
    await mkdir(join(badCheckDir,updatedManifest.id),{recursive:true});
    for(const name of ['index.html','index.js','index.wasm']){
      await writeFile(join(badCheckDir,updatedManifest.id,name),await readFile(join(destination,manifest.id,name)));
    }
    await writeFile(join(badCheckDir,updatedManifest.id,'index.pck'),zeroIndexPck);
    await writeFile(join(badCheckDir,'manifest.json'),JSON.stringify(updatedManifest,null,2)+'\n');
    await assert.rejects(()=>checkWeb(badCheckDir,{strictPck:true}),/zero-byte entry "project\.binary"/i);

    // Non-ECFG project.binary in index.pck must be rejected.
    const badHeaderPck=buildTestPck([{path:'project.binary',data:Buffer.from('BAD!0123456789ABCDEF')}]);
    await writeFile(join(source,'index.pck'),badHeaderPck);
    await assert.rejects(()=>packageWeb(source,join(root,'bad2'),{strictPck:true}),/missing ECFG header/i);

    // 0-byte project.binary inside packs/dummy.pck must be rejected.
    await writeFile(join(source,'index.pck'),validIndexPck);
    await writeFile(join(source,'packs','dummy.pck'),buildTestPck([{path:'project.binary',data:Buffer.alloc(0)}]));
    await assert.rejects(()=>packageWeb(source,join(root,'bad3'),{strictPck:true}),/dummy\.pck.*zero-byte entry "project\.binary"/i);
  }finally{await rm(root,{recursive:true,force:true});}
});
