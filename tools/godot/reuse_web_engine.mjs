// Reuse the existing, verified 4.7.2 engine shell when export templates are absent.
// The project PCK must be freshly exported by the same Godot version first.
import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
const publicRoot='public/battle-2d', target='godot/build/integrated';
const manifest=JSON.parse(await readFile(join(publicRoot,'manifest.json'),'utf8'));
const source=join(publicRoot,manifest.id);
const previous=await readFile(join(source,'index.pck'));
const current=await readFile(join(target,'index.pck'));
for(const offset of [0,4,8,12,16]){
  if(previous.readUInt32LE(offset)!==current.readUInt32LE(offset))throw Error('Godot engine/PCK version mismatch');
}
await mkdir(target,{recursive:true});
for(const name of Object.keys(manifest.files)){
  if(name!=='index.pck'&&name!=='index.html'&&!name.startsWith('packs/'))await copyFile(join(source,name),join(target,name));
}
const html=(await readFile(join(source,'index.html'),'utf8')).replace(/("index\.pck":)\d+/,(_,key)=>key+current.length);
if(!html.includes('"index.pck":'+current.length))throw Error('PCK size was not updated');
await writeFile(join(target,'index.html'),html);
console.log('Reused matching engine shell; fresh PCK '+current.length+' bytes');
