/** Isolated local browser test. No personal browser profile or game save is used. */
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'passive-browser-'));
 const browser=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1280,1000','about:blank'],{windowsHide:true,stdio:'ignore'});
 let socket;
 try{
  let port;
  for(let i=0;i<100;i++){try{port=Number((await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);break;}catch{await sleep(100);}}
  if(!port)throw Error('Isolated Chrome did not expose a debugging port');
  const pages=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  let id=0;const pending=new Map();
  socket.addEventListener('message',event=>{const msg=JSON.parse(event.data);if(msg.id){const cb=pending.get(msg.id);pending.delete(msg.id);msg.error?cb.reject(Error(msg.error.message)):cb.resolve(msg.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});socket.send(JSON.stringify({id:key,method,params}));});
  const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,returnByValue:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
  await send('Page.navigate',{url:'http://127.0.0.1:'+(process.env.QA_PORT||3219)+'/qa-roster.html'});
  let loaded=false;
  for(let i=0;i<100;i++){if(await evaluate('!!document.querySelector("#run")')){loaded=true;break;}await sleep(100);}
  if(!loaded)throw Error('Local QA dashboard did not load: '+await evaluate('location.href+" "+document.body?.innerText'));
  await evaluate('document.querySelector("#run").click();true');
  let status='',finished=false;
  for(let i=0;i<600;i++){
   await sleep(500);const next=await evaluate('document.querySelector("#status").textContent');
   if(next!==status){console.log(next);status=next;}
   if(status.startsWith('Finished:')){finished=true;break;}
  }
  const result=await evaluate('({status:document.querySelector("#status").textContent,rows:document.querySelector("#results").innerText,errors:document.querySelector("#errors").textContent})');
  console.log(JSON.stringify(result,null,2));
  if(process.env.QA_SCREENSHOT){const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});await fs.writeFile(process.env.QA_SCREENSHOT,Buffer.from(shot.data,'base64'));}
  if(!finished||!/^Finished: (\d+)\/\1 · 0 failed$/.test(result.status))process.exitCode=1;
  if(finished&&!process.exitCode){
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
   await send('Page.navigate',{url:'http://127.0.0.1:'+(process.env.QA_PORT||3219)+'/?card=Bruno%20Silvati&balance=sparring'});
   for(let turn=1;turn<=2;turn++){
    let ready=false;for(let i=0;i<200;i++){if(await evaluate('!!document.querySelector(".rs-command-attack:not(:disabled)")')){ready=true;break;}await sleep(50);}
    if(!ready)throw Error('Mobile Bruno attack never became ready');
    await evaluate('document.querySelector(".rs-command-attack").scrollIntoView({block:"center"});document.querySelector(".rs-command-attack").click();true');
    for(let i=0;i<200;i++){if(await evaluate('(window.__combat?.current.roster?.responses??0)>='+turn))break;await sleep(50);}
   }
   for(let i=0;i<40;i++){if(await evaluate('!!document.querySelector(".rs-passive-feedback[data-kind=counter]")'))break;await sleep(20);}
   const visual=await evaluate('({label:document.querySelector(".rs-passive-feedback-label")?.textContent,overflow:document.documentElement.scrollWidth>innerWidth,actions:window.__combat.current.roster.attacks,responses:window.__combat.current.roster.responses})');
   if(!visual.label?.includes('Immobile')||!visual.label?.includes('Riposta')||visual.overflow)throw Error('Mobile counter feedback failed: '+JSON.stringify(visual));
   if(process.argv[2]){const shot=await send('Page.captureScreenshot',{format:'png'});await fs.writeFile(process.argv[2],Buffer.from(shot.data,'base64'));}
   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   visual.reducedMotion=await evaluate('getComputedStyle(document.querySelector(".rs-passive-feedback-emblem")).animationName');
   if(visual.reducedMotion!=='none')throw Error('Reduced motion animation remained active');
   result.visual=visual;
   console.log(JSON.stringify({visual}));
  }
  await fs.writeFile(path.join(process.cwd(),'docs/roster-browser-result-2026-11-15.json'),JSON.stringify(result,null,2)+'\n');
  await send('Browser.close');
 }finally{
  socket?.close();if(browser.exitCode===null)browser.kill();
  // Keep temporary browser data isolated in the OS temp directory; no personal files touched.
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
