import { basename } from 'node:path';
import { packageWeb,checkWeb } from './package_core.mjs';
export { packageWeb,checkWeb } from './package_core.mjs';
async function main(){
  const option=(name:string,fallback:string)=>{const i=process.argv.indexOf(name);return i<0?fallback:process.argv[i+1];};
  const destination=option('--destination','public/battle-2d');
  const result=process.argv.includes('--check')?await checkWeb(destination,{strictPck:true}):await packageWeb(option('--source','godot/build/integrated'),destination,{strictPck:true});
  console.log(`Godot runtime ${result.id}: ${Object.keys(result.files).length} files verified`);
}
if(basename(process.argv[1]??'')==='package_web.mts')main().catch(error=>{console.error(error.message);process.exitCode=1;});
