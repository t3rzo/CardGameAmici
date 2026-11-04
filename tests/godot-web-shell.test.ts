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
