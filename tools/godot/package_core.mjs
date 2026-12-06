import { createHash } from 'node:crypto';
import { readFile,writeFile,readdir,mkdir,copyFile,lstat } from 'node:fs/promises';
import { dirname,join } from 'node:path';
const required=['index.html','index.js','index.wasm','index.pck'];
const allowed=new Set([...required,'index.audio.worklet.js','index.audio.position.worklet.js','index.icon.png','index.apple-touch-icon.png','index.png']);
const isPack=(name)=>/^packs\/[a-z0-9_-]+\.pck$/.test(name);
const isAllowed=(name)=>allowed.has(name)||isPack(name);
const digest=(bytes)=>createHash('sha256').update(bytes).digest('hex');
export async function packageWeb(source,destination){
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
  const files={};
  const canonicalText=new Map();
  for(const name of names){
    const srcPath=join(source,...name.split('/'));
    if(!(await lstat(srcPath)).isFile())throw new Error('Runtime must contain regular files only');
    let bytes=await readFile(srcPath);
    if(name.endsWith('.html')||name.endsWith('.js')){
      let text=bytes.toString('utf8').replace(/\r\n?/g,'\n');
      if(name==='index.html')text=text.trimEnd()+'\n';
      bytes=Buffer.from(text);canonicalText.set(name,bytes);
    }
    files[name]={sha256:digest(bytes),bytes:bytes.length};
  }
  const id=digest(JSON.stringify(files)).slice(0,16);
  const manifest={version:1,id,entry:`/battle-2d/${id}/index.html`,files};
  await mkdir(join(destination,id),{recursive:true});
  for(const name of names){
    const dstPath=join(destination,id,...name.split('/'));
    await mkdir(dirname(dstPath),{recursive:true});
    if(canonicalText.has(name))await writeFile(dstPath,canonicalText.get(name));
    else await copyFile(join(source,...name.split('/')),dstPath);
  }
  await writeFile(join(destination,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  await checkWeb(destination);return manifest;
}
export async function checkWeb(destination){
  const m=JSON.parse(await readFile(join(destination,'manifest.json'),'utf8'));
  if(m.version!==1||!/^[a-f0-9]{16}$/.test(m.id)||m.entry!==`/battle-2d/${m.id}/index.html`||!m.files||typeof m.files!=='object'||required.some(n=>!m.files[n]))throw new Error('Invalid Godot runtime manifest');
  for(const [name,info] of Object.entries(m.files)){
    if(!isAllowed(name)||!info||typeof info!=='object')throw new Error('Invalid manifest filename');
    const file=join(destination,m.id,...name.split('/'));
    if(!(await lstat(file)).isFile())throw new Error('Invalid runtime file');
    const bytes=await readFile(file);
    if(bytes.length!==info.bytes||digest(bytes)!==info.sha256)throw new Error(`Godot integrity mismatch: ${name}`);
  }
  if(digest(JSON.stringify(m.files)).slice(0,16)!==m.id)throw new Error('Godot manifest integrity mismatch');
  return m;
}
