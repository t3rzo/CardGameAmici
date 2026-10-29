/** Fixture locale: componenti reali, store in memoria, statistiche/nemico/skill controllati.
 * node scripts/qa-michele.cjs (QA_PORT opzionale). Non usare per misurare il bilanciamento.
 */
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),out=fs.mkdtempSync(path.join(require('os').tmpdir(),'cardgame-michele-'));const port=Number(process.env.QA_PORT||3127);
fs.writeFileSync(out+'/provider.jsx',`
import React,{createContext,useContext,useEffect,useState} from 'react';
import {createGameStore} from '${root}/lib/game/store';
import {newGameSave} from '${root}/lib/save';import {SAVE_KEY} from '${root}/lib/storage';
const params=new URLSearchParams(location.search),name=params.get('card')||'Michele Castaldo';
Math.random=()=>.99;
window.qa={player:{attack:30,health:100,defense:10,speed:100,critChance:0},enemy:{nome:'Mario Postongino',img:'Mario Postongino.png',lvl:1,xpDrop:35,ffMin:10,ffMax:10,stats:{attack:30,health:1000,defense:10,speed:1}},skills:(params.get('skills')||'potere_furia,scudo_duramento').split(',')};
const seed=newGameSave(1800000000000);seed.player={level:8,xp:250};seed.collection={[name]:{collectedAt:1,level:1,xp:0},'Antonio Marino':{collectedAt:2,level:1,xp:0}};seed.currency.fragments=1000;seed.inventory.items=['Pugnale da Cucina'];seed.equipment={[name]:{weapon:'Pugnale da Cucina'}};
const data=new Map([[SAVE_KEY,JSON.stringify(seed)]]);let writes=0;const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{writes++;data.set(k,v)}};
const store=createGameStore(storage,{clock:()=>1800000000000});const C=createContext(null);
window.qa.report=()=>({writes,save:store.getState(),persisted:JSON.parse(data.get(SAVE_KEY))});
export function QAProvider({children}){const[state,setState]=useState(store.getState()),[route,navigate]=useState(params.has('detail')?'/gallery?author='+encodeURIComponent(name):params.has('view')?'/'+params.get('view'):'/battle');useEffect(()=>store.subscribe(setState),[]);window.qa.navigate=navigate;return <C.Provider value={{game:{...state,...store,ready:true,saving:true,snapshot:()=>store.getState(),notify:()=>{}},route,navigate,name}}><details id="qa-controls" style={{padding:12,background:'#eef',color:'#112'}}><summary>Controlli QA · solo memoria</summary>
<button onClick={()=>{window.qa.enemy.stats.attack=10;window.__forceRender()}}>QA nemico debole</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=60;b.enemyHp=1;b.trap=.5;window.qa.enemy.stats.attack=30;window.__forceRender()}}>QA vittoria riflessa</button>
<button onClick={()=>{window.__combat.current.enemyHp=1;window.__forceRender()}}>QA vittoria</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=1;if(b.passives)b.passives.founderUsed=true;window.qa.enemy.stats.attack=100;window.__forceRender()}}>QA sconfitta</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=10;window.qa.enemy.stats.attack=100;window.__forceRender()}}>QA letale</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=10;b.enemyHp=30;b.trap=.5;window.qa.enemy.stats.attack=100;window.__forceRender()}}>QA riflesso letale</button>
<button onClick={()=>{window.__combat.current.passives.founderUsed=true;window.__forceRender()}}>QA consuma Fondatore</button>
<button onClick={()=>{const b=window.__combat.current;b.skillIdx=1;b.cooldown=0;b.passives.attacks=2;window.qa.enemy.stats.attack=6;window.__forceRender()}}>QA Scudo</button>
<button onClick={()=>{const b=window.__combat.current;b.passives.attacks=2;window.qa.enemy.stats.attack=6;window.__forceRender()}}>QA terzo</button>
<button onClick={()=>{const native=window.matchMedia.bind(window);window.matchMedia=query=>{const media=native(query);return query.includes('prefers-reduced-motion: reduce')?new Proxy(media,{get(target,key){if(key==='matches')return true;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value}}):media};const style=document.createElement('style');style.textContent=Array.from(document.styleSheets).flatMap(s=>{try{return Array.from(s.cssRules)}catch{return []}}).filter(r=>r.conditionText?.replaceAll(' ','').includes('prefers-reduced-motion:reduce')).map(r=>Array.from(r.cssRules).map(x=>x.cssText).join('')).join('');document.head.append(style)}}>QA movimento ridotto</button>
{name==='Antonio Marino'&&<>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=40;b.enemyHp=600;window.qa.player.attack=30;window.qa.enemy.stats.attack=20;window.__forceRender()}}>QA Antonio sotto soglia</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=44;b.enemyHp=600;window.qa.enemy.stats.attack=20;window.__forceRender()}}>QA Antonio soglia esatta</button>
<button onClick={()=>{window.qa.enemy.stats.attack=3;window.__forceRender()}}>QA Antonio nemico debole</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=1;b.enemyHp=10;b.cooldown=0;b.skillIdx=1;b.antonio={...b.antonio,reinforcements:'spent',turnsRemaining:0,reinforcedTurn:false,bleedReady:false,bleedTurns:1};window.qa.enemy.stats.attack=100;window.__forceRender()}}>QA Antonio doppio KO sangue</button>
</>}{name==='Stepan e Cesarini'&&<>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=60;b.enemyHp=200;b.stepan={attacks:0,reunionUsed:false};window.qa.player.attack=106;window.qa.replyDelay=15000;window.__forceRender()}}>QA esempio Rimpatriata</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=19;b.enemyHp=130;b.stepan={attacks:0,reunionUsed:false};window.qa.player.attack=106;window.__forceRender()}}>QA doppio KO confusione</button>
<button onClick={()=>{const b=window.__combat.current;b.playerHp=100;b.enemyHp=1000;window.qa.enemy.stats.attack=3;window.qa.replyDelay=700;window.__forceRender()}}>QA sequenza confusione</button>
</>}<button onClick={()=>navigate('/hub')}>QA esci</button><button onClick={()=>store.toggleCard({name})}>QA revoca</button>
</details>{children}<output hidden id="qa-store">{JSON.stringify(window.qa.report())}</output></C.Provider>}
export function useGame(){return useContext(C).game}export function useQARoute(){return useContext(C)}
`);
fs.writeFileSync(out+'/entry.jsx',`
import React from 'react';import {createRoot} from 'react-dom/client';import {QAProvider,useQARoute} from '${root}/components/GameProvider';import Battle from '${root}/components/Battle';import Gallery from '${root}/components/Gallery';import Collection from '${root}/components/CollectionView';import Adapter from '${root}/components/redesign/NextAdapter';import Frame from '${root}/components/redesign/CatalogFrame';
import '${root}/app/styles/main.css';import '${root}/app/styles/game.css';import '${root}/app/styles/gacha.css';
function App(){const{route,name}=useQARoute();const url=new URL(route,location.origin);return url.pathname==='/battle'?<Battle cardName={url.searchParams.get('card')||name} zoneId="foresta"/>:url.pathname==='/gallery'?<Gallery author={url.searchParams.get('author')||''}/>:url.pathname==='/collection'?<Collection/>:url.pathname==='/summon'?<Adapter screen="summon"/>:<Frame><h1>Uscita QA</h1></Frame>}
createRoot(document.getElementById('root')).render(<QAProvider><App/></QAProvider>);
`);
fs.writeFileSync(out+'/index.html','<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Unbounded:wght@400;500;600;700;800&display=swap"><link rel="stylesheet" href="/app.css"><title>Personaggi e passive · QA in memoria</title></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
const esbuild=require(root+'/node_modules/esbuild');

esbuild.build({entryPoints:[out+'/entry.jsx'],bundle:true,outfile:out+'/app.js',platform:'browser',jsx:'automatic',tsconfig:root+'/tsconfig.json',nodePaths:[root+'/node_modules'],plugins:[{name:'in-memory-qa',setup(b){
b.onLoad({filter:/\/components\/GameProvider\.tsx$/},()=>({loader:'jsx',contents:fs.readFileSync(out+'/provider.jsx','utf8'),resolveDir:root}));
b.onLoad({filter:/\/components\/Battle\.tsx$/},a=>({loader:'tsx',resolveDir:root+'/components',contents:fs.readFileSync(a.path,'utf8').replace('enemy: pickEnemy(zone)','enemy: window.qa.enemy').replace('playerBattleStats(card, game.equipmentOwnership)','window.qa.player').replace('CARD_SKILLS[name] ?? randomSkillKeys()','window.qa.skills').replace('      {b.current.passives && <link','      <output hidden id="qa-combat">{JSON.stringify(b.current)}</output>\n      {b.current.passives && <link').replace('later(enemyTurn, 700)', 'later(enemyTurn, window.qa.replyDelay ?? 700)').replace('  const skill: SkillDef','  window.__combat = b; window.__forceRender = render;\n  const skill: SkillDef')}));
b.onLoad({filter:/\/lib\/transformation-audio\.ts$/},a=>({loader:'ts',resolveDir:root+'/lib',contents:fs.readFileSync(a.path,'utf8').replace('if (!disposed) sample = buffer;',"if (!disposed) { sample = buffer; document.documentElement.dataset.qaKiDecoded = String(buffer.duration); }").replace('source.start(t); source.stop(t + duration);',"document.documentElement.dataset.qaKiPlayed = 'sample'; source.start(t); source.stop(t + duration); ")}));
b.onLoad({filter:/\/lib\/scene-audio\.ts$/},a=>({loader:'ts',resolveDir:root+'/lib',contents:fs.readFileSync(a.path,'utf8').replace('if (!disposed) buffers.set(key, buffer);',"if (!disposed) { buffers.set(key, buffer); const decoded = JSON.parse(document.documentElement.dataset.qaSfxDecoded || '{}'); decoded[key] = buffer.duration; document.documentElement.dataset.qaSfxDecoded = JSON.stringify(decoded); }").replace('source.start(audio.currentTime);',"document.documentElement.dataset.qaSfxPlayed = JSON.stringify([...JSON.parse(document.documentElement.dataset.qaSfxPlayed || '[]'), key]); source.start(audio.currentTime);").replace('try { active.stop(); }',"try { active.stop(); document.documentElement.dataset.qaSfxStops = String(Number(document.documentElement.dataset.qaSfxStops || 0) + 1); }")}));
b.onResolve({filter:/^next\/navigation$/},()=>({path:'nav',namespace:'qa'}));
b.onLoad({filter:/.*/,namespace:'qa'},()=>({loader:'jsx',resolveDir:root,contents:`import {useQARoute} from '${root}/components/GameProvider';export function useRouter(){return {push:useQARoute().navigate}}`}));
b.onResolve({filter:/^next\/(image|link)$/},a=>({path:a.path,namespace:'visual'}));
b.onLoad({filter:/.*/,namespace:'visual'},a=>({loader:'jsx',resolveDir:root,contents:a.path==='next/image'?`export function getImageProps({src,alt,width,height}){return {props:{src,alt,width,height}}}`:`import React from 'react';import {useQARoute} from '${root}/components/GameProvider';export default function Link({href,children,...p}){const{navigate}=useQARoute();return <a {...p} href={href} onClick={e=>{e.preventDefault();navigate(href)}}>{children}</a>}`}));
}}]}).then(()=>{const http=require('http');http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);let file=['/app.js','/app.css'].includes(name)?out+name:name.startsWith('/images/')||name.startsWith('/fonts/')||name.startsWith('/audio/')||name==='/placeholder.svg'?root+'/public'+name:out+'/index.html';try{res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.m4a':'audio/mp4','.mp3':'audio/mpeg'})[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file))}catch{res.statusCode=404;res.end('Not found')}}).listen(port,'127.0.0.1',()=>console.log('QA solo memoria http://127.0.0.1:'+port+' · '+out));
}).catch(error=>{console.error(error);process.exit(1)});
