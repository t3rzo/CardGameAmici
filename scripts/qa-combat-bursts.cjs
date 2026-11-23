const { mkdtemp, mkdir, readFile, writeFile } = require('node:fs/promises');
const { spawn } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const baseUrl = 'http://127.0.0.1:' + (process.env.QA_PORT || 3127);

async function main() {
  const matteoOnly=process.argv.includes('--matteo');
  const output = matteoOnly?path.resolve('art/illustrated-cast/matteo/web-retake'):
    path.resolve('art/michele-castaldo/higgsfield',process.argv.includes('--before')?'burst-review-before':'burst-review');
  await mkdir(output, { recursive:true });
  const profile = await mkdtemp(path.join(os.tmpdir(), 'cardgame-burst-'));
  const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ['--headless=new', '--no-first-run', '--remote-debugging-port=0', '--user-data-dir='+profile, '--window-size=1280,1000', 'about:blank'],
    {windowsHide:true, stdio:'ignore'});
  let socket;
  try {
    let port;
    for (let attempt=0; !port && attempt<100; attempt++) {
      try { port = Number((await readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]); }
      catch { await sleep(100); }
    }
    if (!port) throw new Error('Chrome non avviato');
    const tabs = await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    socket = new WebSocket(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{
      socket.addEventListener('open',resolve,{once:true});
      socket.addEventListener('error',reject,{once:true});
    });
    const pending = new Map(), errors = [];
    let sequence = 0, revision = 800000;
    socket.addEventListener('message',event=>{
      const msg=JSON.parse(event.data);
      if (msg.id) {
        const entry=pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(msg.error.message)); else entry.resolve(msg.result);
      } else if (msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails);
    });
    const send = (method,params={}) => new Promise((resolve,reject)=>{
      const id=++sequence;
      pending.set(id,{resolve,reject});
      socket.send(JSON.stringify({id,method,params}));
    });
    const run = async expression=>{
      const response=await send('Runtime.evaluate',{expression,returnByValue:true});
      if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails));
      return response.result.value;
    };
    const until = async (expression,max=150)=>{
      for (let attempt=0; attempt<max; attempt++) {
        if (await run(expression)) return;
        await sleep(100);
      }
      throw new Error('Arena non pronta: '+expression);
    };
    await send('Runtime.enable');
    await send('Page.navigate',{url:baseUrl+'/?card=Michele%20Castaldo'});
    await until('!!document.querySelector("iframe")?.contentDocument?.querySelector("canvas[data-startup-ms]")',400);
    await run('document.querySelector("iframe").scrollIntoView({block:"center"});true');
    const shots=[];
    let cueId=700000;
    const attack=require('../godot/assets/illustrated-cast/matteo.json').fighters.matteo.animations.attack;
    const contact=matteoOnly?(attack.contact_frame+0.1)/attack.frames.length:0;
    const matteoTimeline=matteoOnly?attack.beat_frames.map((frame,index)=>{
      const spriteProgress=(frame+0.25)/attack.frames.length;
      const progress=index===0?spriteProgress/contact*0.5:0.5+(spriteProgress-contact)/(0.999-contact)*0.5;
      return ['pacca-'+(index+1),index===1?880:640+480*progress];
    }).concat([['mani',1800]]):null;
    for (const [size,width,height] of [['desktop',1280,900],['mobile',390,844]]) {
      await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
      await run('document.querySelector("iframe").scrollIntoView({block:"center"});true');
      const matchups=matteoOnly?[['matteo','Matteo Iazzetta','enemy']]:
        [['michele','Mario Postongino','player'],['mario','Mario Postongino','enemy'],['matteo','Matteo Iazzetta','enemy'],['ugo','Mario Postongino','player'],['cesarini','Mario Postongino','player']];
      for (const [label,enemy,side] of matchups) {
        const player=['ugo','cesarini'].includes(label)?'Ugo e Cesarini':'Michele Castaldo';
        const attackId=++cueId, impactId=++cueId;
        for (const [phase,nowMs] of matteoTimeline??[['scatto',320],['contatto',880],['rientro',1350]]) {
          const mannerism=phase==='mani';
          const hp=revision-800000+20;
          const packet={protocol:1,type:'snapshot',revision:revision++,
            snapshot:{player:{name:player,hp,maxHp:100,attack:30,defense:20,speed:60},
              enemy:{name:enemy,hp:80,maxHp:100,attack:24,defense:15,speed:48},
              playerForm:'base',phase:'normal',turn:1,luck:0,skill:{name:'',cooldown:0},nowMs,paused:!mannerism,outcome:'',
              cues:mannerism?[]:[{id:attackId,kind:'attack',side,at:0,duration:1600},
                {id:impactId,kind:'impact',side:side==='player'?'enemy':'player',at:880,duration:600}]}};
          await run(`(()=>{const frame=document.querySelector('iframe'); const packet=${JSON.stringify(packet)};packet.session=decodeURIComponent(frame.contentWindow.location.hash.slice(1));frame.contentWindow.eval("dispatchEvent(new MessageEvent('message',{data:"+JSON.stringify(packet)+",source:parent,origin:location.origin}))");return true;})()`);
          await until(`document.querySelector("iframe").contentDocument.querySelector("canvas").getAttribute("aria-label")?.includes(${JSON.stringify(player+' '+hp+'/100 HP')})`);
          await sleep(mannerism?3190:180);
          const bounds=await run('(()=>{const b=document.querySelector("iframe").getBoundingClientRect();return {x:b.x,y:b.y,x2:b.right,y2:b.bottom};})()');
          const capture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
          const frame=sharp(Buffer.from(capture.data,'base64'));
          const pixels=await frame.metadata();
          const left=Math.max(0,Math.ceil(bounds.x)),top=Math.max(0,Math.ceil(bounds.y));
          const crop={left,top,width:Math.min(pixels.width,Math.floor(bounds.x2))-left,height:Math.min(pixels.height,Math.floor(bounds.y2))-top};
          const filename=`${size}-${label}-${phase}.png`;
          await frame.extract(crop).toFile(path.join(output,filename));
          shots.push(filename);
        }
      }
    }
    const result=await run('({overflow:document.documentElement.scrollWidth>innerWidth,writes:window.qa.report().writes})');
    if (result.overflow || result.writes || errors.length) throw new Error(JSON.stringify({result,errors}));
    await writeFile(path.join(output,'report.json'),JSON.stringify({...result,errors,shots},null,2)+'\n');
    console.log('COMBAT_BURSTS_WEB PASS '+shots.length+' catture');
  } finally {
    socket?.close();
    chrome.kill();
  }
}

main().catch(error=>{ console.error(error); process.exitCode=1; });
