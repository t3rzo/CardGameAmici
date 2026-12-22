'use client';
import { useEffect,useRef,useState } from 'react';
import runtime from '../public/battle-2d/manifest.json';
import { buildBattle2dIframeSrc } from '../lib/battle2d-cdn';
import { GodotViewLifecycle,isGodotReply,type GodotPacket,type LiveBattleSnapshot } from '../lib/godot-battle';
import './redesign/godot-battle.css';

interface Props {
  session:string;cardName:string;enemyName?:string;ghostMode?:boolean;eyebrowLabel?:string;immersive?:boolean;getSnapshot:()=>LiveBattleSnapshot;getNow:()=>number;
  /** Contatore opzionale incrementato ad ogni cambio stato/cue per invio event-driven immediato. */
  stateVersion?:number;
  onPauseChange:(reason:'godot-loading',paused:boolean)=>void;
  onActiveChange:(active:boolean)=>void;
}
function snapshotSignature(s:LiveBattleSnapshot):string{
  const cueSig=s.cues.map(c=>`${c.id}:${c.kind}:${c.at}:${c.duration}:${c.introMs??0}:${c.heads===undefined?'':c.heads?1:0}:${c.reels?c.reels.join(','):''}:${c.result??''}`).join(';');
  return `${s.scene.zoneId}|${s.scene.isBoss?1:0}|${s.player.name}|${s.player.hp}|${s.player.attack}|${s.player.defense}|${s.enemy.name}|${s.enemy.hp}|${s.phase}|${s.turn}|${s.luck}|${s.paused}|${s.outcome}|${s.playerForm??'base'}|${s.enemyForm??'base'}|${s.canineActive?1:0}|${s.playerGuarding?1:0}|${s.enemyGuarding?1:0}|${s.enemyTelegraph?1:0}|${s.enemyDormant?1:0}|${cueSig}`;
}
export default function GodotBattleView(props:Props){
  const latest=useRef(props);latest.current=props;
  const frame=useRef<HTMLIFrameElement>(null);
  const life=useRef(new GodotViewLifecycle(true));
  const [mode,setMode]=useState(life.current.mode);
  const [token,setToken]=useState(`${props.session}-${life.current.attempt}`);
  const revision=useRef(0);
  const lastSignature=useRef('');
  const sendNowRef=useRef<((force?:boolean)=>void)|null>(null);
  const start=()=>{
    const attempt=life.current.begin();revision.current=0;lastSignature.current='';
    setToken(`${props.session}-${attempt}`);setMode('loading');
    latest.current.onActiveChange(false);latest.current.onPauseChange('godot-loading',true);
  };
  useEffect(()=>{
    // StrictMode replays setup after cleanup; never reuse a disposed attempt.
    if(life.current.mode==='off')start();
    else latest.current.onPauseChange('godot-loading',true);
    return()=>{
      life.current.stop();latest.current.onPauseChange('godot-loading',false);latest.current.onActiveChange(false);
    };
  },[]);
  useEffect(()=>{
    if(mode==='ready')sendNowRef.current?.(false);
  },[mode,props.stateVersion]);
  useEffect(()=>{
    if(mode!=='loading'&&mode!=='ready')return;
    const attempt=life.current.attempt;
    const reducedEffects=window.matchMedia('(prefers-reduced-motion: reduce)');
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
    const send=(force=false)=>{
      if(life.current.mode!=='ready'||!frame.current?.contentWindow)return;
      try{
        const snapshot=latest.current.getSnapshot();
        const sig=snapshotSignature(snapshot);
        if(!force&&sig===lastSignature.current)return;
        lastSignature.current=sig;
        snapshot.nowMs=latest.current.getNow();
        snapshot.reducedEffects=reducedEffects.matches;
        const packet:GodotPacket={protocol:1,type:'snapshot',session:token,revision:++revision.current,snapshot};
        frame.current.contentWindow.postMessage(packet,location.origin);
      }catch{fail();}
    };
    sendNowRef.current=send;
    const check=()=>{if(!document.hidden&&life.current.mode==='ready')send(true);};
    // Event-driven diff push: invio immediato su cambio stato, controllo leggero a 200ms solo per sincronizzare cue attivi.
    if(mode==='ready')send(true);
    const ticker=mode==='ready'?window.setInterval(()=>send(false),200):undefined;
    document.addEventListener('visibilitychange',check);
    return()=>{sendNowRef.current=null;window.removeEventListener('message',message);document.removeEventListener('visibilitychange',check);clearTimeout(timeout);clearInterval(ticker);};
  },[mode,token]);
  const duo=props.cardName==='Ugo e Cesarini';
  const eyebrow=props.eyebrowLabel??(props.ghostMode?'ARENA FANTASMA · 1V1':duo?'UNA CARTA · DUE ALLEATI':'COMBATTIMENTO A TURNI');
  const heading=(props.ghostMode||props.eyebrowLabel)&&props.enemyName?`${props.cardName} vs ${props.enemyName}`:props.cardName;
  return <section className={`rs-live-view${props.immersive?' is-immersive':''}`} data-duo={duo} aria-label="Visuale del combattimento">
    {props.immersive ? (
      <span className="rs-live-status rs-sr-only" role="status" data-mode={mode}>{mode}</span>
    ) : (
      <div className="rs-live-view-actions">
        <div className="rs-live-profile"><span className="rs-live-eyebrow">{eyebrow}</span><strong>{heading}</strong></div>
        <span className="rs-live-status" role="status" data-mode={mode}>{mode==='ready'?(duo?'Attacchi alternati · passive condivise':'Attacco normale · passive automatiche'):mode==='loading'?'Preparazione dell’arena… Lo scontro è in pausa.':'Arena non disponibile. Puoi continuare con la visuale classica.'}</span>
        {mode==='error'&&<button type="button" onClick={start}>Riprova Arena 2D</button>}
      </div>
    )}
    {(mode==='loading'||mode==='ready')&&<div className="rs-live-frame" aria-busy={mode==='loading'}>
      {mode==='loading'&&<p role="status">Preparazione dell’arena… Il primo caricamento può richiedere qualche istante.</p>}
      <iframe ref={frame} title="Arena 2D del combattimento reale" src={buildBattle2dIframeSrc(runtime.entry,token)} style={{visibility:mode==='ready'?'visible':'hidden'}} tabIndex={-1} onError={()=>{
        if(life.current.reply('error',life.current.attempt)){setMode('error');props.onActiveChange(false);props.onPauseChange('godot-loading',false);}
      }} />
    </div>}
  </section>;
}
