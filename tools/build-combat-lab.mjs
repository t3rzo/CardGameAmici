import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
await build({absWorkingDir:root,entryPoints:['prototype/combat-lab.ts'],bundle:true,format:'esm',platform:'browser',target:'es2020',outfile:'public/combat-lab/lab.js'});
console.log('Combat lab built: /combat-lab/index.html');
