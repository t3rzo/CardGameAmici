'use client';
import { useEffect,useRef,useState } from 'react';
import runtime from '../public/battle-2d/manifest.json';
import { GodotViewLifecycle,isGodotReply,type GodotPacket,type LiveBattleSnapshot } from '../lib/godot-battle';
import './redesign/godot-battle.css';

interface Props {
  session:string;getSnapshot:()=>LiveBattleSnapshot;getNow:()=>number;
  onPauseChange:(reason:'godot-loading',paused:boolean)=>void;
  onActiveChange:(active:boolean)=>void;
}
export default function GodotBattleView(props:Props){
  const latest=useRef(props);latest.current=props;
  const frame=useRef<HTMLIFrameElement>(null);
  const life=useRef(new GodotViewLifecycle());
  const [mode,setMode]=useState(life.current.mode);
  const [token,setToken]=useState('');
  const revision=useRef(0);
  const stop=()=>{
    life.current.stop();setMode('off');
    latest.current.onActiveChange(false);latest.current.onPauseChange('godot-loading',false);
  };
  const start=()=>{
    const attempt=life.current.begin();revision.current=0;
    setToken(`${props.session}-${attempt}`);setMode('loading');
    latest.current.onActiveChange(false);latest.current.onPauseChange('godot-loading',true);
  };
  useEffect(()=>()=>{
    life.current.stop();latest.current.onPauseChange('godot-loading',false);latest.current.onActiveChange(false);
  },[]);
  useEffect(()=>{
    if(mode!=='loading'&&mode!=='ready')return;
    const attempt=life.current.attempt;
    const fail=()=>{
      if(!life.current.reply('error',attempt))return;
      setMode('error');latest.current.onActiveChange(false);latest.current.onPauseChange('godot-loading',false);
    };
    const message=(event:MessageEvent)=>{
      if(!frame.current?.contentWindow||!isGodotReply(event,{origin:location.origin,source:frame.current.contentWindow,session:token}))return;
      if(event.data.type==='error'){fail();return;}
      if(life.current.reply('ready',attempt)){
        setMode('ready');latest.current.onActiveChange(true);latest.current.onPauseChange('godot-loading',false);
      }
    };
    window.addEventListener('message',message);
    const timeout=mode==='loading'?window.setTimeout(fail,40000):undefined;
    const check=()=>{if(!document.hidden&&life.current.mode==='ready')send();};
    const send=()=>{
      if(life.current.mode!=='ready'||!frame.current?.contentWindow)return;
      try{
        const snapshot=latest.current.getSnapshot();snapshot.nowMs=latest.current.getNow();
        const packet:GodotPacket={protocol:1,type:'snapshot',session:token,revision:++revision.current,snapshot};
        frame.current.contentWindow.postMessage(packet,location.origin);
      }catch{fail();}
    };
    // The host owns time; rendering never asks the game to advance or settle.
    if(mode==='ready')send();
    const ticker=mode==='ready'?window.setInterval(send,50):undefined;
    document.addEventListener('visibilitychange',check);
    return()=>{window.removeEventListener('message',message);document.removeEventListener('visibilitychange',check);clearTimeout(timeout);clearInterval(ticker);};
  },[mode,token]);
  return <section className="rs-live-view" aria-label="Visuale del combattimento">
    <div className="rs-live-view-actions">
      {mode==='off'?<button type="button" onClick={start}>Apri Arena 2D</button>:<button type="button" onClick={stop}>Usa visuale classica</button>}
      <span>{mode==='ready'?'Arena 2D · incontro reale':mode==='loading'?'Caricamento Arena 2D… Lo scontro è in pausa.':mode==='error'?'Arena 2D non disponibile. Puoi continuare con la visuale classica.':'Visuale 2D disponibile per questo incontro.'}</span>
      {mode==='error'&&<button type="button" onClick={start}>Riprova Arena 2D</button>}
    </div>
    {(mode==='loading'||mode==='ready')&&<div className="rs-live-frame" aria-busy={mode==='loading'}>
      {mode==='loading'&&<p role="status">Preparazione dell’arena… Il primo caricamento può richiedere qualche istante.</p>}
      <iframe ref={frame} title="Arena 2D del combattimento reale" src={`${runtime.entry}#${encodeURIComponent(token)}`} style={{visibility:mode==='ready'?'visible':'hidden'}} tabIndex={-1} onError={()=>{
        if(life.current.reply('error',life.current.attempt)){setMode('error');props.onActiveChange(false);props.onPauseChange('godot-loading',false);}
      }} />
    </div>}
  </section>;
}
