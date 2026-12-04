/** Real React/store + WebGL smoke review in an isolated, ephemeral browser. */
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const out=path.resolve('art/ugo-cesarini/higgsfield/web-review');await fs.mkdir(out,{recursive:true});
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'duo-original-'));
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
  await send('Page.navigate',{url:'http://127.0.0.1:'+(process.env.QA_PORT||3140)+'/?card=Ugo%20e%20Cesarini'});
  let ready=false;for(let i=0;i<300;i++){if(await evaluate('!!document.querySelector(".rs-command-attack:not(:disabled)")')){ready=true;break;}await sleep(100);}
  if(!ready){await shot('startup-failure');throw Error('React battle did not start: '+JSON.stringify({page:await evaluate('({url:location.href,text:document.body?.innerText})'),exceptions}));}
  console.log('READY',await evaluate('Array.from(document.querySelectorAll("button")).map(b=>b.textContent).filter(t=>/2D|2d|3D|3d/.test(t))'));
  const mode=await evaluate('Array.from(document.querySelectorAll("button")).find(b=>/2D/i.test(b.textContent))?.textContent');
  if(mode)await evaluate('Array.from(document.querySelectorAll("button")).find(b=>/2D/i.test(b.textContent)).click();true');
  await until('!!document.querySelector("iframe")?.contentDocument?.querySelector("canvas[data-startup-ms]")');
  await shot('desktop-idle');
  for(let n=0;n<2;n++){await until('!!document.querySelector(".rs-command-attack:not(:disabled)")');await evaluate('document.querySelector(".rs-command-attack").click();true');await sleep(2500);await shot('desktop-attack-'+n);await until('!!document.querySelector(".rs-command-attack:not(:disabled)")');}
  const initial=await evaluate('({ugo:window.__combat.current.ugo,report:window.qa.report()})');
  await fixture('QA Ugo dominio');await evaluate('document.querySelector(".rs-command-attack").click();true');await sleep(2200);await shot('desktop-domain');
  await until('!!document.querySelector(".rs-command-attack:not(:disabled)")');
  const after=await evaluate('({ugo:window.__combat.current.ugo,report:window.qa.report()})');
  if(after.report.writes!==0)throw Error('Fixture unexpectedly persisted data');
  const cases=[['pair','normal',2900,{kind:'slot',duration:3000,reels:[4,4,9],result:'pair'}],['miss','normal',2900,{kind:'slot',duration:3000,reels:[1,4,9],result:'miss'}],['jackpot','jackpot',500,{kind:'jackpot',duration:2000,heal:80}],['regen','jackpot',150,{kind:'regen',duration:250,heal:20}],['coin-heads','jackpot',380,{kind:'coin',duration:450,heads:true}],['coin-tails','normal',380,{kind:'coin',duration:450,heads:false}],['rest','rest',100,{}]];
  let revision=999900;
  for(const [name,phase,now,cue]of cases){
   const snapshot={player:{name:'Ugo e Cesarini',hp:100,maxHp:200,attack:50,defense:30,speed:60},enemy:{name:'Mario Postongino',hp:800,maxHp:1000,attack:10,defense:10,speed:1},playerForm:'base',phase,turn:4,luck:65,skill:{name:'',cooldown:0},nowMs:now,paused:true,outcome:'',cues:cue.kind?[{id:revision,at:0,...cue}]:[]};
   const packet={protocol:1,type:'snapshot',revision:revision++,snapshot};
   await evaluate('(()=>{const frame=document.querySelector("iframe");const p='+JSON.stringify(packet)+';p.session=decodeURIComponent(frame.contentWindow.location.hash.slice(1));frame.contentWindow.eval("dispatchEvent(new MessageEvent(\"+JSON.stringify("message")+\",{data:\"+JSON.stringify(p)+\",source:parent,origin:location.origin}))")})();true');
   await until('document.querySelector("iframe").contentDocument.querySelector("canvas").getAttribute("aria-label")?.includes('+JSON.stringify('100/200 HP; Mario Postongino 800/1000 HP; '+phase)+')');
   await sleep(180);await shot('desktop-'+name);
  }
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await sleep(300);await shot('mobile-duo');
  const report=await evaluate('({canvas:document.querySelector("iframe").contentDocument.querySelector("canvas").getAttribute("aria-label"),overflow:document.documentElement.scrollWidth>innerWidth,report:window.qa.report()})');
  if(report.overflow||!report.canvas?.includes('Ugo e Cesarini')||exceptions.length||report.report.writes!==0)throw Error(JSON.stringify({report,exceptions}));
  await fs.writeFile(path.join(out,'report.json'),JSON.stringify({initial,after,report,exceptions,saveWrites:report.report.writes},null,2)+'\n');console.log('ORIGINAL_DUO_WEB PASS');
 }finally{socket?.close();browser.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
