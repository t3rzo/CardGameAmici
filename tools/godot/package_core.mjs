import { createHash } from 'node:crypto';
import { readFile,writeFile,readdir,mkdir,copyFile,lstat } from 'node:fs/promises';
import { dirname,join } from 'node:path';
const required=['index.html','index.js','index.wasm','index.pck'];
const allowed=new Set([...required,'index.audio.worklet.js','index.audio.position.worklet.js','index.icon.png','index.apple-touch-icon.png','index.png']);
const isPack=(name)=>/^packs\/[a-z0-9_-]+\.pck$/.test(name);
const isAllowed=(name)=>allowed.has(name)||isPack(name);
const isCdnBinary=(name)=>name.endsWith('.wasm')||name.endsWith('.pck');
const WASM_PATH_RE=/^\/battle-2d\/engine\/([a-f0-9]{16})\/index\.wasm$/;
const META_WASM_RE=/[ \t]*<meta\s+name="battle2d-wasm"\s+content="[^"]*"\s*\/?>\n?/gi;
const digest=(bytes)=>createHash('sha256').update(bytes).digest('hex');
export function validateGodotPck(bytes,name,options={}){
  const strictPck=Boolean(options?.strictPck);
  const isGdpc=bytes.length>=4&&bytes.subarray(0,4).toString('ascii')==='GDPC';
  if(!isGdpc){
    if(strictPck)throw new Error(`Invalid Godot PCK header (expected GDPC): ${name}`);
    return;
  }
  if(bytes.length<100)throw new Error(`Invalid Godot PCK header (truncated): ${name}`);
  const ver=bytes.readUInt32LE(4);
  const flags=bytes.readUInt32LE(20);
  const fileBase=Number(bytes.readBigUInt64LE(24));
  const dirOffset=ver>=3?Number(bytes.readBigUInt64LE(32)):96;
  if(!Number.isSafeInteger(fileBase)||fileBase<0||fileBase>bytes.length||!Number.isSafeInteger(dirOffset)||dirOffset<0||dirOffset+4>bytes.length){
    throw new Error(`Invalid Godot PCK header bounds: ${name}`);
  }
  const fileCount=bytes.readUInt32LE(dirOffset);
  let pos=dirOffset+4;
  let hasProjectBinary=false;
  for(let i=0;i<fileCount;i++){
    if(pos+4>bytes.length)throw new Error(`Truncated Godot PCK directory: ${name}`);
    const plen=bytes.readUInt32LE(pos);pos+=4;
    if(plen<=0||pos+plen+36>bytes.length)throw new Error(`Truncated Godot PCK entry: ${name}`);
    const entryPath=bytes.subarray(pos,pos+plen).toString('utf8').replace(/\0+$/,'');pos+=plen;
    const relOffset=Number(bytes.readBigUInt64LE(pos));pos+=8;
    const size=Number(bytes.readBigUInt64LE(pos));pos+=8;
    pos+=20; // 16-byte MD5 + 4-byte entry flags
    if(!Number.isSafeInteger(relOffset)||relOffset<0||!Number.isSafeInteger(size)||size<0){
      throw new Error(`Invalid Godot PCK entry bounds in ${name}: "${entryPath}"`);
    }
    const absOffset=(flags&2)?fileBase+relOffset:relOffset;
    if(size===0)throw new Error(`Corrupted Godot PCK ${name}: zero-byte entry "${entryPath}"`);
    if(absOffset<0||absOffset+size>bytes.length)throw new Error(`Truncated Godot PCK ${name}: entry "${entryPath}" exceeds archive size`);
    const cleanPath=entryPath.replace(/^res:\/\//,'');
    if(cleanPath==='project.binary'){
      hasProjectBinary=true;
      if(size<16||bytes.subarray(absOffset,absOffset+4).toString('ascii')!=='ECFG'){
        throw new Error(`Corrupted Godot PCK ${name}: project.binary missing ECFG header`);
      }
    }
  }
  if(name==='index.pck'&&!hasProjectBinary){
    throw new Error(`Corrupted Godot PCK ${name}: missing project.binary`);
  }
}
function normalizeCdnUrl(raw){
  if(!raw)return '';
  const trimmed=String(raw).trim().replace(/\/+$/,'');
  if(!trimmed)return '';
  const parsed=new URL(trimmed);
  if(!/^(https:\/\/[^/?#]+|http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?)$/i.test(parsed.origin)||parsed.search||parsed.hash){
    throw new Error(`Invalid NEXT_PUBLIC_BATTLE_2D_CDN_URL: ${raw}`);
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/,'')}`;
}
function injectWasmMeta(htmlText,wasmPath){
  const cleaned=htmlText.replace(META_WASM_RE,'');
  if(!/<\/head>/i.test(cleaned))return cleaned;
  const tag=`<meta name="battle2d-wasm" content="${wasmPath}">\n`;
  return cleaned.replace(/(<\/head>)/i,`${tag}$1`);
}
async function verifyRemoteBinary(cdnBase,id,name,expectedBytes,fetchImpl,wasmPath){
  const url=name==='index.wasm'&&wasmPath?`${cdnBase}${wasmPath}`:`${cdnBase}/battle-2d/${id}/${name}`;
  const res=await fetchImpl(url,{method:'HEAD',headers:{'accept-encoding':'identity'},signal:AbortSignal.timeout(15000)});
  if(!res.ok){
    throw new Error(`Godot CDN asset missing (${res.status}): ${url} — run "npm run battle2d:publish" (or "npm run battle2d:upload") before deploying`);
  }
  const encoding=(res.headers.get('content-encoding')||'').toLowerCase();
  const lenHeader=res.headers.get('content-length');
  if((!encoding||encoding==='identity')&&lenHeader!==null&&Number(lenHeader)!==expectedBytes){
    throw new Error(`Godot CDN size mismatch for ${name}: expected ${expectedBytes}, got ${lenHeader} (${url})`);
  }
}
export async function packageWeb(source,destination,options={}){
  const strictPck=Boolean(options?.strictPck);
  const names=(await readdir(source)).filter(n=>allowed.has(n)).sort();
  if(required.some(n=>!names.includes(n)))throw new Error('Missing required Godot runtime file');
  try{
    const packsDir=join(source,'packs');
    if((await lstat(packsDir)).isDirectory()){
      for(const pack of (await readdir(packsDir)).sort()){
        const rel=`packs/${pack}`;
        if(isPack(rel))names.push(rel);
      }
    }
  }catch(error){
    if(error?.code!=='ENOENT')throw error;
  }
  const wasmSrcPath=join(source,'index.wasm');
  if(!(await lstat(wasmSrcPath)).isFile())throw new Error('Runtime must contain regular files only');
  const wasmId=digest(await readFile(wasmSrcPath)).slice(0,16);
  const wasmPath=`/battle-2d/engine/${wasmId}/index.wasm`;
  const files={};
  const canonicalText=new Map();
  for(const name of names){
    const srcPath=join(source,...name.split('/'));
    if(!(await lstat(srcPath)).isFile())throw new Error('Runtime must contain regular files only');
    let bytes=await readFile(srcPath);
    if(name.endsWith('.html')||name.endsWith('.js')){
      let text=bytes.toString('utf8').replace(/\r\n?/g,'\n');
      if(name==='index.html')text=injectWasmMeta(text,wasmPath).trimEnd()+'\n';
      bytes=Buffer.from(text);canonicalText.set(name,bytes);
    }
    if(name.endsWith('.pck'))validateGodotPck(bytes,name,{strictPck});
    files[name]={sha256:digest(bytes),bytes:bytes.length};
  }
  const id=digest(JSON.stringify(files)).slice(0,16);
  const manifest={version:1,id,entry:`/battle-2d/${id}/index.html`,wasmPath,files};
  await mkdir(join(destination,id),{recursive:true});
  for(const name of names){
    const dstPath=join(destination,id,...name.split('/'));
    await mkdir(dirname(dstPath),{recursive:true});
    if(canonicalText.has(name))await writeFile(dstPath,canonicalText.get(name));
    else await copyFile(join(source,...name.split('/')),dstPath);
  }
  await writeFile(join(destination,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  await checkWeb(destination,{strictPck});return manifest;
}
export async function checkWeb(destination,options={}){
  const m=JSON.parse(await readFile(join(destination,'manifest.json'),'utf8'));
  if(m.version!==1||!/^[a-f0-9]{16}$/.test(m.id)||m.entry!==`/battle-2d/${m.id}/index.html`||!m.files||typeof m.files!=='object'||required.some(n=>!m.files[n]))throw new Error('Invalid Godot runtime manifest');
  if(digest(JSON.stringify(m.files)).slice(0,16)!==m.id)throw new Error('Godot manifest integrity mismatch');
  let wasmPath='';
  if(m.wasmPath!==undefined){
    const match=typeof m.wasmPath==='string'?m.wasmPath.match(WASM_PATH_RE):null;
    const expectedWasmId=typeof m.files['index.wasm']?.sha256==='string'?m.files['index.wasm'].sha256.slice(0,16):'';
    if(!match||match[1]!==expectedWasmId)throw new Error('Invalid Godot manifest wasmPath');
    wasmPath=m.wasmPath;
  }
  const cdnBase=normalizeCdnUrl(options?.cdnUrl);
  const strictPck=Boolean(options?.strictPck);
  const fetchImpl=options?.fetchImpl??globalThis.fetch;
  const remoteChecks=[];
  for(const [name,info] of Object.entries(m.files)){
    if(!isAllowed(name)||!info||typeof info!=='object')throw new Error('Invalid manifest filename');
    const file=join(destination,m.id,...name.split('/'));
    let stat;
    try{stat=await lstat(file);}catch(error){
      if(error?.code==='ENOENT'&&isCdnBinary(name)){
        if(cdnBase){
          remoteChecks.push({name,bytes:info.bytes});
          continue;
        }
        throw new Error(`Missing Godot binary ${name}. If deploying with .vercelignore, set NEXT_PUBLIC_BATTLE_2D_CDN_URL and run "npm run battle2d:publish" first.`);
      }
      throw error;
    }
    if(!stat.isFile())throw new Error('Invalid runtime file');
    const bytes=await readFile(file);
    if(bytes.length!==info.bytes||digest(bytes)!==info.sha256)throw new Error(`Godot integrity mismatch: ${name}`);
    if(name.endsWith('.pck'))validateGodotPck(bytes,name,{strictPck});
  }
  if(remoteChecks.length)await Promise.all(remoteChecks.map(({name,bytes})=>verifyRemoteBinary(cdnBase,m.id,name,bytes,fetchImpl,wasmPath)));
  return m;
}
