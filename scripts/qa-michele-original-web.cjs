/** Real React/store + WebGL smoke review in an isolated, ephemeral browser. */
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const out=path.resolve('art/michele-castaldo/higgsfield/web-review');await fs.mkdir(out,{recursive:true});
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'michele-original-'));
 const browser=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1280,1000','about:blank'],{windowsHide:true,stdio:'ignore'});
 let socket;
 try{
  let port;for(let i=0;i<100;i++){try{port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await sleep(100);}}
  if(!port)throw Error('Chrome did not start');
  const tabs=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket=new WebSocket(tabs.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{socket.addEventListener('open',r,{once:true});socket.addEventListener('error',j,{once:true});});
  let id=0;const pending=new Map(),exceptions=[];
  socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const c=pending.get(m.id);pending.delete(m.id);m.error?c.reject(Error(m.error.message)):c.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails);});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
  const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const shot=async name=>{const s=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(s.data,'base64'));};
  const until=async expression=>{for(let i=0;i<150;i++){if(await evaluate(expression))return;await sleep(100);}throw Error('Timed out: '+expression);};
  const fixture=async label=>evaluate(`Array.from(document.querySelectorAll('button')).find(b=>b.textContent===${JSON.stringify(label)}).click();true`);
  await send('Runtime.enable');
  await send('Page.navigate',{url:'http://127.0.0.1:'+(process.env.QA_PORT||3127)+'/?card=Michele%20Castaldo'});
  let ready=false;for(let i=0;i<300;i++){if(await evaluate('!!document.querySelector(".rs-command-attack:not(:disabled)")')){ready=true;break;}await sleep(100);}
  if(!ready){await shot('startup-failure');throw Error('React battle did not start: '+JSON.stringify({page:await evaluate('({url:location.href,text:document.body?.innerText})'),exceptions}));}
  console.log('READY',await evaluate('Array.from(document.querySelectorAll("button")).map(b=>b.textContent).filter(t=>/2D|2d|3D|3d/.test(t))'));
  // The HTML host remains authoritative; this script never touches saved data.
  const mode=await evaluate('Array.from(document.querySelectorAll("button")).find(b=>/2D/i.test(b.textContent))?.textContent');
  if(mode)await evaluate('Array.from(document.querySelectorAll("button")).find(b=>/2D/i.test(b.textContent)).click();true');
  let loaded=false;for(let i=0;i<300;i++){if(await evaluate('!!document.querySelector("iframe")?.contentDocument?.querySelector("canvas[data-startup-ms]")')){loaded=true;break;}await sleep(100);}
  if(!loaded)throw Error('Godot WebGL did not finish startup');
  await shot('desktop-idle');
  await evaluate('document.querySelector(".rs-command-attack").click();true');await sleep(900);await shot('desktop-attack');
  await sleep(2600);
  await until('!!document.querySelector(".rs-command-attack:not(:disabled)")');
  await fixture('QA terzo');
  await evaluate('document.querySelector(".rs-command-attack").click();true');await sleep(900);await shot('desktop-il-terzo');
  await until('!!document.querySelector(".rs-command-attack:not(:disabled)")');
  await fixture('QA letale');
  await evaluate('document.querySelector(".rs-command-attack").click();true');
  await until("window.__combat.current.passives.form==='charging'");
  const founder=await evaluate('({hp:window.__combat.current.playerHp,used:window.__combat.current.passives.founderUsed})');
  if(founder.hp!==1||!founder.used)throw Error('Fondatore did not preserve exactly 1 HP');
  await sleep(250);await shot('desktop-founder');await sleep(1400);await shot('desktop-awakening');
  await until("window.__combat.current.passives.form==='ssj3'");
  if(await evaluate('window.__combat.current.playerHp')!==64)throw Error('Risveglio healing changed');
  await shot('desktop-powered-idle');
  await fixture('QA nemico debole');
  await evaluate('document.querySelector(".rs-command-attack").click();true');await sleep(1300);await shot('desktop-powered-attack');
  await until('!!document.querySelector(".rs-command-attack:not(:disabled)")');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(300);await shot('mobile-idle');
  const report=await evaluate('({canvas:document.querySelector("iframe").contentDocument.querySelector("canvas").getAttribute("aria-label"),overflow:document.documentElement.scrollWidth>innerWidth,report:window.qa.report()})');
  if(report.overflow||!report.canvas?.includes('Michele Castaldo')||report.report.writes!==0||exceptions.length)throw Error(JSON.stringify({report,exceptions}));
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate(`(()=>{const frame=document.querySelector('iframe');const packet={protocol:1,type:'snapshot',session:decodeURIComponent(frame.contentWindow.location.hash.slice(1)),revision:999999,snapshot:{player:{name:'Michele Castaldo',hp:64,maxHp:100,attack:49.8,defense:13.3,speed:100},enemy:{name:'Mario Postongino',hp:800,maxHp:1000,attack:10,defense:10,speed:1},playerForm:'ssj3',phase:'normal',turn:4,luck:0,skill:{name:'',cooldown:0},nowMs:1290,paused:true,outcome:'',cues:[{id:999999,kind:'attack',side:'player',at:0,duration:1600}]}};frame.contentWindow.eval("dispatchEvent(new MessageEvent('message',{data:"+JSON.stringify(packet)+",source:parent,origin:location.origin}))")})();true`);
  await until('document.querySelector("iframe").contentDocument.querySelector("canvas").getAttribute("aria-label")?.includes("Mario Postongino 800/1000 HP")');
  await sleep(300);await shot('powered-exact-contact');
  await fs.writeFile(path.join(out,'report.json'),JSON.stringify({loaded,founder,risveglioHp:64,report,exceptions},null,2)+'\n');console.log('ORIGINAL_WEB PASS');
 }finally{socket?.close();browser.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
