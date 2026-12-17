import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('active context loss reports a recoverable frame error before the engine reload alert',async()=>{
  const listeners:Array<(event:any)=>void>=[],messages:unknown[]=[];let alerts=0;
  const canvas={dataset:{} as Record<string,string>,addEventListener:(type:string,fn:(e:any)=>void)=>{if(type==='webglcontextlost')listeners.push(fn);}};
  const status={hidden:false,remove(){}};const message={textContent:''};const retry={hidden:true,onclick:null};
  class Engine{
    static getMissingFeatures(){return [];}
    startGame(){listeners.push(()=>{alerts++;});return Promise.resolve();}
  }
  const shell=readFileSync('godot/platform/web_shell.html','utf8');
  const code=[...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].replace('$GODOT_CONFIG','{}');
  runInNewContext(code,{Engine,performance:{now:()=>0},window:{},parent:{postMessage:(value:unknown)=>messages.push(value)},location:{hash:'#encounter-1',origin:'https://qa.example'},document:{getElementById:(id:string)=>({canvas,status,message,retry}[id]),body:{appendChild(){}}},addEventListener(){},console});
  await Promise.resolve();
  let stopped=false,prevented=false;
  const event={stopImmediatePropagation(){stopped=true;},preventDefault(){prevented=true;}};
  for(const listener of listeners){listener(event);if(stopped)break;}
  assert.equal(alerts,0,'a context-loss reload alert would abandon the real encounter');
  assert.equal(prevented,true);
  assert.deepEqual(JSON.parse(JSON.stringify(messages)),[{protocol:1,type:'error',session:'encounter-1'}]);
});

test('web shell routes .wasm and .pck fetches to validated CDN while keeping worklets same-origin',async()=>{
  const calls:Array<{url:string;init:any}>=[];
  const canvas={dataset:{} as Record<string,string>,addEventListener(){}};
  const status={hidden:false,remove(){}};const message={textContent:''};const retry={hidden:true,onclick:null};
  class Engine{
    static getMissingFeatures(){return [];}
    startGame(){return Promise.resolve();}
  }
  const baseFetch=(url:string,init?:any)=>{calls.push({url,init});return Promise.resolve({ok:true});};
  const win:any={fetch:baseFetch};
  const shell=readFileSync('godot/platform/web_shell.html','utf8');
  const code=[...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].replace('$GODOT_CONFIG','{}');
  runInNewContext(code,{
    Engine,URL,URLSearchParams,performance:{now:()=>0},window:win,parent:{postMessage(){}},
    location:{hash:'#s1',origin:'https://gachamico.vercel.app',pathname:'/battle-2d/aa2a07dca2fc7cc9/index.html',href:'https://gachamico.vercel.app/battle-2d/aa2a07dca2fc7cc9/index.html?cdn=https%3A%2F%2Fpub-123.r2.dev#s1',search:'?cdn=https%3A%2F%2Fpub-123.r2.dev'},
    document:{getElementById:(id:string)=>({canvas,status,message,retry}[id]),body:{appendChild(){}}},
    addEventListener(){},console,
  });
  assert.equal(win.__BATTLE_2D_ASSET_BASE__,'https://pub-123.r2.dev/battle-2d/aa2a07dca2fc7cc9/');
  await win.fetch('index.wasm',{credentials:'same-origin'});
  await win.fetch('packs/marco.pck');
  await win.fetch('index.audio.worklet.js');
  await win.fetch('/api/multiplayer/rooms');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[
    {url:'https://pub-123.r2.dev/battle-2d/aa2a07dca2fc7cc9/index.wasm',init:{credentials:'omit'}},
    {url:'https://pub-123.r2.dev/battle-2d/aa2a07dca2fc7cc9/packs/marco.pck',init:{credentials:'omit'}},
    {url:'index.audio.worklet.js'},
    {url:'/api/multiplayer/rooms'},
  ]);
});

test('web shell ignores untrusted non-https cdn parameter',async()=>{
  const calls:string[]=[];
  const canvas={dataset:{} as Record<string,string>,addEventListener(){}};
  const status={hidden:false,remove(){}};const message={textContent:''};const retry={hidden:true,onclick:null};
  class Engine{
    static getMissingFeatures(){return [];}
    startGame(){return Promise.resolve();}
  }
  const win:any={fetch:(url:string)=>{calls.push(url);return Promise.resolve({ok:true});}};
  const shell=readFileSync('godot/platform/web_shell.html','utf8');
  const code=[...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].replace('$GODOT_CONFIG','{}');
  runInNewContext(code,{
    Engine,URL,URLSearchParams,performance:{now:()=>0},window:win,parent:{postMessage(){}},
    location:{hash:'#s1',origin:'https://gachamico.vercel.app',pathname:'/battle-2d/aa2a07dca2fc7cc9/index.html',href:'https://gachamico.vercel.app/battle-2d/aa2a07dca2fc7cc9/index.html?cdn=http%3A%2F%2Fevil.example#s1',search:'?cdn=http%3A%2F%2Fevil.example'},
    document:{getElementById:(id:string)=>({canvas,status,message,retry}[id]),body:{appendChild(){}}},
    addEventListener(){},console,
  });
  assert.equal(win.__BATTLE_2D_ASSET_BASE__,'');
  await win.fetch('index.wasm');
  assert.deepEqual(calls,['index.wasm']);
});

test('web shell routes index.wasm to content-addressed engine path when battle2d-wasm meta tag is valid',async()=>{
  const calls:Array<{url:string;init:any}>=[];
  const canvas={dataset:{} as Record<string,string>,addEventListener(){}};
  const status={hidden:false,remove(){}};const message={textContent:''};const retry={hidden:true,onclick:null};
  class Engine{
    static getMissingFeatures(){return [];}
    startGame(){return Promise.resolve();}
  }
  const baseFetch=(url:string,init?:any)=>{calls.push({url,init});return Promise.resolve({ok:true});};
  const win:any={fetch:baseFetch};
  const shell=readFileSync('godot/platform/web_shell.html','utf8');
  const code=[...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].replace('$GODOT_CONFIG','{}');
  runInNewContext(code,{
    Engine,URL,URLSearchParams,performance:{now:()=>0},window:win,parent:{postMessage(){}},
    location:{hash:'#s1',origin:'https://gachamico.vercel.app',pathname:'/battle-2d/82b0ad0b36894300/index.html',href:'https://gachamico.vercel.app/battle-2d/82b0ad0b36894300/index.html?cdn=https%3A%2F%2Ft3rzo.github.io%2FCardGameAmici#s1',search:'?cdn=https%3A%2F%2Ft3rzo.github.io%2FCardGameAmici'},
    document:{
      getElementById:(id:string)=>({canvas,status,message,retry}[id]),
      querySelector:(sel:string)=>sel==='meta[name="battle2d-wasm"]'?{content:'/battle-2d/engine/fc74679e3b97f768/index.wasm'}:null,
      body:{appendChild(){}},
    },
    addEventListener(){},console,
  });
  await win.fetch('index.wasm',{credentials:'same-origin'});
  await win.fetch('index.pck');
  await win.fetch('packs/michele.pck');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[
    {url:'https://t3rzo.github.io/CardGameAmici/battle-2d/engine/fc74679e3b97f768/index.wasm',init:{credentials:'omit'}},
    {url:'https://t3rzo.github.io/CardGameAmici/battle-2d/82b0ad0b36894300/index.pck',init:{credentials:'omit'}},
    {url:'https://t3rzo.github.io/CardGameAmici/battle-2d/82b0ad0b36894300/packs/michele.pck',init:{credentials:'omit'}},
  ]);
});

test('web shell ignores malformed battle2d-wasm meta content and preserves local dev fallback without cdn',async()=>{
  const calls:Array<{url:string;init:any}>=[];
  const canvas={dataset:{} as Record<string,string>,addEventListener(){}};
  const status={hidden:false,remove(){}};const message={textContent:''};const retry={hidden:true,onclick:null};
  class Engine{
    static getMissingFeatures(){return [];}
    startGame(){return Promise.resolve();}
  }
  const shell=readFileSync('godot/platform/web_shell.html','utf8');
  const code=[...shell.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1].replace('$GODOT_CONFIG','{}');
  // Malformed meta falls back to runtimeDir index.wasm on CDN
  const winBad:any={fetch:(url:string,init?:any)=>{calls.push({url,init});return Promise.resolve({ok:true});}};
  runInNewContext(code,{
    Engine,URL,URLSearchParams,performance:{now:()=>0},window:winBad,parent:{postMessage(){}},
    location:{hash:'#s1',origin:'https://gachamico.vercel.app',pathname:'/battle-2d/82b0ad0b36894300/index.html',href:'https://gachamico.vercel.app/battle-2d/82b0ad0b36894300/index.html?cdn=https%3A%2F%2Ft3rzo.github.io%2FCardGameAmici#s1',search:'?cdn=https%3A%2F%2Ft3rzo.github.io%2FCardGameAmici'},
    document:{
      getElementById:(id:string)=>({canvas,status,message,retry}[id]),
      querySelector:(sel:string)=>sel==='meta[name="battle2d-wasm"]'?{content:'https://evil.example/index.wasm'}:null,
      body:{appendChild(){}},
    },
    addEventListener(){},console,
  });
  await winBad.fetch('index.wasm');
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[
    {url:'https://t3rzo.github.io/CardGameAmici/battle-2d/82b0ad0b36894300/index.wasm',init:{credentials:'omit'}},
  ]);
  // Local dev (no ?cdn=) keeps native fetch untouched even when valid meta is present
  const localCalls:string[]=[];
  const winLocal:any={fetch:(url:string)=>{localCalls.push(url);return Promise.resolve({ok:true});}};
  runInNewContext(code,{
    Engine,URL,URLSearchParams,performance:{now:()=>0},window:winLocal,parent:{postMessage(){}},
    location:{hash:'#s1',origin:'http://localhost:3000',pathname:'/battle-2d/82b0ad0b36894300/index.html',href:'http://localhost:3000/battle-2d/82b0ad0b36894300/index.html#s1',search:''},
    document:{
      getElementById:(id:string)=>({canvas,status,message,retry}[id]),
      querySelector:(sel:string)=>sel==='meta[name="battle2d-wasm"]'?{content:'/battle-2d/engine/fc74679e3b97f768/index.wasm'}:null,
      body:{appendChild(){}},
    },
    addEventListener(){},console,
  });
  await winLocal.fetch('index.wasm');
  assert.deepEqual(localCalls,['index.wasm']);
});
