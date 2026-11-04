import { createHash } from 'node:crypto';
import { readFile,writeFile,readdir,mkdir,copyFile,lstat } from 'node:fs/promises';
import { basename,join } from 'node:path';

const required=['index.html','index.js','index.wasm','index.pck'];
const allowed=new Set([...required,'index.audio.worklet.js','index.audio.position.worklet.js','index.icon.png','index.apple-touch-icon.png','index.png']);
interface Manifest {version:1;id:string;entry:string;files:Record<string,{sha256:string;bytes:number}>}
const digest=(bytes:Uint8Array|string)=>createHash('sha256').update(bytes).digest('hex');
export async function packageWeb(source:string,destination:string):Promise<Manifest>{
  const names=(await readdir(source)).filter(n=>allowed.has(n)).sort();
  if(required.some(n=>!names.includes(n)))throw new Error('Missing required Godot runtime file');
  const files:Manifest['files']={};
  for(const name of names){
    if(!(await lstat(join(source,name))).isFile())throw new Error('Runtime must contain regular files only');
    const bytes=await readFile(join(source,name));files[name]={sha256:digest(bytes),bytes:bytes.length};
  }
  const id=digest(JSON.stringify(files)).slice(0,16);
  const manifest:Manifest={version:1,id,entry:`/battle-2d/${id}/index.html`,files};
  await mkdir(join(destination,id),{recursive:true});
  for(const name of names)await copyFile(join(source,name),join(destination,id,name));
  await writeFile(join(destination,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  await checkWeb(destination);return manifest;
}
export async function checkWeb(destination:string):Promise<Manifest>{
  const m=JSON.parse(await readFile(join(destination,'manifest.json'),'utf8')) as Manifest;
  if(m.version!==1||!/^[a-f0-9]{16}$/.test(m.id)||m.entry!==`/battle-2d/${m.id}/index.html`||!m.files||typeof m.files!=='object'||required.some(n=>!m.files[n]))throw new Error('Invalid Godot runtime manifest');
  for(const [name,info] of Object.entries(m.files)){
    if(!allowed.has(name)||!info||typeof info!=='object')throw new Error('Invalid manifest filename');
    const file=join(destination,m.id,name);
    if(!(await lstat(file)).isFile())throw new Error('Invalid runtime file');
    const bytes=await readFile(file);
    if(bytes.length!==info.bytes||digest(bytes)!==info.sha256)throw new Error(`Godot integrity mismatch: ${name}`);
  }
  if(digest(JSON.stringify(m.files)).slice(0,16)!==m.id)throw new Error('Godot manifest integrity mismatch');
  return m;
}
async function main(){
  const option=(name:string,fallback:string)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
  const destination=option('--destination','public/battle-2d');
  const result=process.argv.includes('--check')?await checkWeb(destination):await packageWeb(option('--source','godot/build/integrated'),destination);
  console.log(`Godot runtime ${result.id}: ${Object.keys(result.files).length} files verified`);
}
if(basename(process.argv[1]??'')==='package_web.mts')main().catch(error=>{console.error(error.message);process.exitCode=1;});
