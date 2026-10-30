'use client';

import { useEffect, useRef } from 'react';
import { createUgoCosmeticRandom, createUgoFxPool, projectUgoPoint, ugoEventProgress, ugoReelDigit, UGO_REEL_STOPS, UGO_DOMAIN_MS, ugoDomainAlpha, ugoDiceOpacity, ugoLatestDiceEvent, ugoBanknotePose, type UgoVisualEvent, type UgoVector } from '../lib/ugo-fx';

interface Props {
  events: readonly UgoVisualEvent[];
  phase: 'normal' | 'domain' | 'jackpot' | 'rest';
  charge: number; luck: number; turns: number; turn?: number; getTime: () => number; over: boolean;
}
const TAU = Math.PI * 2;
const COLORS = ['#8af5ff', '#bd8bff', '#ffdc82', '#ff9bb7', '#efffff'] as const;
const GREEN = ['#8effa8', '#25e59c', '#ddff8d', '#baffcf', '#f1fff3'] as const;
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;
const CUBE = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]] as const;
const FACES = [[4,5,6,7],[1,0,3,2],[0,4,7,3],[5,1,2,6],[0,1,5,4],[7,6,2,3]] as const;
const FACE_VALUES = [[1,6,3,4,2,5],[2,5,3,4,6,1],[3,4,6,1,2,5],[4,3,1,6,2,5],[5,2,3,4,1,6],[6,1,4,3,2,5]] as const;
const PIPS = [[], [[0,0]], [[-.43,-.43],[.43,.43]], [[-.43,-.43],[0,0],[.43,.43]], [[-.43,-.43],[.43,-.43],[-.43,.43],[.43,.43]], [[-.43,-.43],[.43,-.43],[0,0],[-.43,.43],[.43,.43]], [[-.43,-.48],[.43,-.48],[-.43,0],[.43,0],[-.43,.48],[.43,.48]]] as const;
const ease = (t: number) => 1 - Math.pow(1 - t, 4);
const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

/** A viewport presentation never changes the event or its virtual encounter clock. */
export function ugoCinematicEvent(events: readonly UgoVisualEvent[], now: number): UgoVisualEvent | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (now < event.at || now >= event.at + event.duration) continue;
    if (event.kind === 'domain' || event.kind === 'slot' || event.kind === 'jackpot' || event.kind === 'coin' || event.kind === 'death') return event;
  }
  return null;
}

/** Idle arenas have no worker loop; a React commit or a visibility/layout event wakes them. */
export function ugoNeedsFrames(events: readonly UgoVisualEvent[], phase: Props['phase'], now: number, visible: boolean, over: boolean, hidden = false, reducedMotion = false) {
  if (hidden) return false;
  if (ugoCinematicEvent(events, now)) return true;
  if (!visible) return false;
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (now >= event.at && now < event.at + event.duration) return true;
  }
  return !over && !reducedMotion && (phase === 'domain' || phase === 'jackpot');
}

/** Entirely cosmetic renderer. Nothing here can roll a combat result or advance a turn. */
export default function UgoFeverCanvas(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  const wake = useRef<(() => void) | null>(null);
  live.current = props;
  // Runs after every commit: the event ring may keep its array identity.
  useEffect(() => { wake.current?.(); });

  useEffect(() => {
    const canvas = canvasRef.current;
    let ctx = canvas?.getContext('2d', { alpha: true });
    if (!canvas || !ctx) return;
    // Body attachment escapes arena clipping and sibling HUD stacking contexts.
    const cinematicCanvas = document.createElement('canvas');
    const cinematicContext = cinematicCanvas.getContext('2d', { alpha: true });
    if (!cinematicContext) return;
    cinematicCanvas.className = 'rs-ugo-cinematic';
    cinematicCanvas.setAttribute('aria-hidden', 'true');
    cinematicCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:120;pointer-events:none;display:none;contain:strict';
    document.body.appendChild(cinematicCanvas);
    const hands = document.createElement('video');
    hands.className='rs-ugo-hands-video';hands.setAttribute('aria-hidden','true');hands.setAttribute('playsinline','');hands.setAttribute('muted','');
    hands.muted=true;hands.defaultMuted=true;hands.playsInline=true;hands.preload='auto';
    hands.style.cssText='position:fixed;width:1px;height:1px;left:0;bottom:0;opacity:.001;pointer-events:none';
    hands.src='/video/ugo-domain-hands.mp4';document.body.appendChild(hands);
    const handsPoster = new Image();handsPoster.src='/images/ugo-domain-hands.png';
    const banknote = new Image(); banknote.src='/images/ugo-jackpot-banknote.svg';
    let handsEvent=-1,handsTried=false,handsPlayPending=false;
    const arenaContext = ctx;
    let cinematic = false;
    interface Surface {
      node: HTMLCanvasElement; context: CanvasRenderingContext2D; width: number; height: number; dpr: number;
      x: number; y: number; pw: number; ph: number; scene: CanvasGradient | null; gold: CanvasGradient | null; reel: CanvasGradient | null;
      title: string; subtitle: string; big: string; digits: string; label: string; domainFont:string; domainSubFont:string; domainSize:number; domainLeft:number; domainRight:number;
    }
    const makeSurface = (node: HTMLCanvasElement, context: CanvasRenderingContext2D): Surface => ({node, context, width:0,height:0,dpr:0,x:0,y:0,pw:0,ph:0,scene:null,gold:null,reel:null,title:'',subtitle:'',big:'',digits:'',label:'',domainFont:'',domainSubFont:'',domainSize:0,domainLeft:0,domainRight:0});
    const arena = makeSurface(canvas, arenaContext), screen = makeSurface(cinematicCanvas, cinematicContext);
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pool = createUgoFxPool();
    const random = createUgoCosmeticRandom(0x55474f);
    const points: UgoVector[] = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0 }));
    const pip: UgoVector = { x: 0, y: 0, z: 0 };
    const order = new Int8Array(6), depth = new Float32Array(6);
    const fonts: string[] = [];
    let frame = 0, disposed = false, visible = true, width = 1, height = 1;
    let lastFrame = -Infinity, seenId = -1, playerX = 0, playerY = 0, playerW = 0, playerH = 0;
    let sceneGlow: CanvasGradient, goldGlow: CanvasGradient, reelSurface: CanvasGradient;
    let titleFont = '', subtitleFont = '', bigFont = '', reelFont = '', labelFont = '';
    let wide = false;

    function pauseHands(){hands.pause();handsEvent=-1;handsTried=false;}
    function startHands(event:UgoVisualEvent,elapsed:number){
      if(media.matches||document.hidden||disposed)return;
      if(handsEvent!==event.id){handsEvent=event.id;handsTried=false;}
      if(handsTried||handsPlayPending)return;
      handsTried=true;
      if(Number.isFinite(hands.duration)&&hands.duration>0){
        const desired=Math.min(hands.duration-.03,Math.max(0,elapsed/UGO_DOMAIN_MS*hands.duration));
        hands.playbackRate=hands.duration/(UGO_DOMAIN_MS/1000);
        if(Math.abs(hands.currentTime-desired)>.12)hands.currentTime=desired;
      }
      handsPlayPending=true;
      void hands.play().then(()=>{
        if(disposed||document.hidden||media.matches||handsEvent!==event.id)hands.pause();
      }).catch(()=>undefined).finally(()=>{handsPlayPending=false;if(!disposed)sync();});
    }
    function text(value: string, x: number, y: number, font: string, color = '#edfcff', outline = 5) {
      ctx!.font = font; ctx!.textAlign = 'center'; ctx!.textBaseline = 'middle'; ctx!.lineJoin = 'round';
      ctx!.lineWidth = outline; ctx!.strokeStyle = '#08091b'; ctx!.strokeText(value, x, y);
      ctx!.fillStyle = color; ctx!.fillText(value, x, y);
    }
    function line(x1: number, y1: number, x2: number, y2: number, color: string, thickness = 1) {
      ctx!.strokeStyle = color; ctx!.lineWidth = thickness; ctx!.beginPath(); ctx!.moveTo(x1,y1); ctx!.lineTo(x2,y2); ctx!.stroke();
    }
    function ring(x: number, y: number, radius: number, color: string, alpha: number, squash = 1) {
      ctx!.globalAlpha = clamp(alpha); ctx!.strokeStyle = color; ctx!.lineWidth = 2;
      ctx!.beginPath(); ctx!.ellipse(x, y, Math.max(1,radius), Math.max(1,radius * squash), 0, 0, TAU); ctx!.stroke();
    }
    function emit(event: UgoVisualEvent) {
      if(event.kind==='domain'){for(const p of pool.particles)p.active=false;for(const t of pool.texts)t.active=false;return;}
      const crit = event.kind === 'crit', hit = event.kind === 'hit';
      const death = event.kind === 'death', regen = event.kind === 'regen';
      const count = media.matches ? 0 : death ? 100 : crit ? 76 : event.kind === 'jackpot' ? 0 : regen ? 26 : hit ? 18 : 0;
      for (let i = 0; i < count; i++) {
        const p = pool.particle(event.at, death ? Math.min(1100,event.duration) : crit ? 600 : regen ? 250 : hit ? 350 : 1800);
        const angle = random() * TAU;
        p.x = death || regen || hit || crit ? playerX : width / 2;
        p.y = death || regen || hit || crit ? playerY : height * .38;
        p.vx = Math.cos(angle) * (death ? 190 : crit ? 160 : regen ? 50 : 220) * (.25 + random());
        p.vy = Math.sin(angle) * (regen ? 70 : 190) - (regen ? 100 : crit ? 120 : 60);
        p.size = death ? 8 + random() * 20 : crit ? 3 + random() * 6 : 2 + random() * 4;
        p.color = regen ? 0 : death ? 1 : i % COLORS.length; p.rotation = random() * TAU; p.spin = (random() - .5) * 12;
        p.shape = death ? 3 : crit || event.kind === 'jackpot' ? 1 : 0;
      }
      if (hit || crit) {
        const atk = pool.text(event.at, crit ? 600 : 350, 'ATK +' + (event.atkGain ?? 3) + '%');
        atk.x = playerX; atk.y = playerY - playerH * .24; atk.color = crit ? 2 : 0; atk.size = wide ? 26 : 19; atk.elastic = crit;
        for (let step = 0; step < 8; step++) atk.rolling.push('ATK +' + Math.floor((event.atkGain ?? 3) * step / 7) + '%');
        const luck = pool.text(event.at + (crit ? 45 : 0), crit ? 555 : 350, 'FORTUNA +' + (event.luckGain ?? (crit ? 6 : 3)));
        luck.x = playerX; luck.y = atk.y + (wide ? 36 : 30); luck.color = 1; luck.size = wide ? 22 : 16; luck.elastic = crit;
        for (let step = 0; step < 8; step++) luck.rolling.push('FORTUNA +' + Math.floor((event.luckGain ?? (crit ? 6 : 3)) * step / 7));
        if ((event.heal ?? 0) > 0) {
          const heal = pool.text(event.at + 90, 510, '+' + event.heal + ' HP');
          heal.x = playerX; heal.y = luck.y + 30; heal.color = 0; heal.size = wide ? 22 : 17; heal.elastic = crit;
        }
      }
      if (regen) {
        const t = pool.text(event.at, 250, '+' + (event.heal ?? 0) + ' HP');
        t.x = playerX; t.y = playerY - playerH * .13; t.color = 0; t.size = wide ? 30 : 22; t.elastic = false;
      }
    }
    function world(time: number, phase: Props['phase'], charge: number) {
      const jackpot = phase === 'jackpot', domain = phase === 'domain';
      if (!jackpot && !domain && charge === 0) return;
      ctx!.save();
      const t = media.matches ? 0 : time / 1000;
      if (domain || jackpot) {
        ctx!.globalAlpha = jackpot ? .22 : .16; ctx!.fillStyle = jackpot ? goldGlow : sceneGlow; ctx!.fillRect(0,0,width,height);
        // Pachinko rails: perspective, staggered pins and inset luminous gates.
        for (let side = -1; side <= 1; side += 2) {
          const edge = width / 2 + side * width * .46;
          ctx!.globalAlpha = .5;
          line(edge, 0, edge - side * width * .11, height, jackpot ? '#95ff62' : '#16d67d', 3);
          line(edge - side * 9, 0, edge - side * (width * .11 + 9), height, jackpot ? '#e6ffb2' : '#81ffb5');
          for (let n = 0; n < 18; n++) {
            const y = (n / 18 * height + t * 24) % height;
            const x = edge - side * (y / height * width * .11 + 7 + n % 2 * 11);
            ctx!.globalAlpha = .18 + .38 * Math.pow((Math.sin(n * .8 + t * 1.5) + 1) * .5, 3);
            ctx!.fillStyle = jackpot ? '#deff9e' : '#81ffa1'; ctx!.beginPath(); ctx!.arc(x,y,2.5,0,TAU); ctx!.fill();
          }
        }
      }
      if (charge > 0 && !domain && !jackpot) {
        ring(playerX, playerY + playerH * .46, playerW * .57, '#83f5ff', .35, .18);
        if (charge > 1) ring(playerX,playerY + playerH * .46,playerW * .65,'#bf9bff',.3,.18);
      }
      ctx!.restore();
    }
    function die(event: UgoVisualEvent, elapsed: number, reduced: boolean) {
      const p = ugoEventProgress(event, live.current.getTime());
      const face = clamp(event.face ?? 1, 1, 6), positive = face % 2 === 0;
      const stale=event.turn!==undefined&&live.current.turn!==undefined&&event.turn!==live.current.turn;
      const color = stale?'#c6cad4':positive ? '#88f5ff' : '#ff9ab3';
      const fade = ugoDiceOpacity(elapsed);
      const slam = clamp((elapsed - 150) / 130);
      const settle = ease(slam);
      const rx = reduced ? -.27 : elapsed < 150 ? elapsed / 150 * Math.PI * 3.2 - .27 : -.27 + (1 - settle) * Math.PI * 1.6;
      const ry = reduced ? -.34 : elapsed < 150 ? elapsed / 150 * Math.PI * 4 - .34 : -.34 + (1 - settle) * Math.PI * 2;
      const size = Math.min(width * .135, wide ? 79 : 49) * (reduced ? 1 : elapsed < 150 ? .65 + elapsed / 150 * .6 : 1.25 - settle * .25);
      const cx = width / 2, cy = height * .36 - (reduced ? 0 : Math.sin(clamp(elapsed / 280) * Math.PI) * 54);
      ctx!.save(); ctx!.globalAlpha = fade;
      ctx!.fillStyle = '#090b20e8'; ctx!.beginPath(); ctx!.roundRect(cx - Math.min(width * .45,245), height * .36 + size * 1.25, Math.min(width * .9,490), face === 6 ? 95 : 75,12); ctx!.fill();
      if (!reduced && elapsed < 280) {
        for (let trail = 3; trail > 0; trail--) {
          ctx!.globalAlpha = fade * .09 * (4 - trail); ctx!.strokeStyle = color; ctx!.lineWidth = 2;
          for (let i = 0; i < 8; i++) projectUgoPoint(points[i], CUBE[i][0],CUBE[i][1],CUBE[i][2],rx - trail * .22,ry - trail * .31,size);
          for (let f = 0; f < 6; f++) {
            ctx!.beginPath(); for (let k = 0; k < 4; k++) { const v = points[FACES[f][k]]; if (!k) ctx!.moveTo(cx + v.x, cy + v.y); else ctx!.lineTo(cx + v.x,cy + v.y); } ctx!.closePath(); ctx!.stroke();
          }
        }
      }
      if ((face === 6 || live.current.phase === 'domain') && !reduced) {
        ctx!.globalAlpha = fade * .6;
        for (let n = 0; n < 12; n++) {
          const a = n / 12 * TAU, x = cx + Math.cos(a) * size * 1.1, y = cy + Math.sin(a) * size * 1.1;
          const sway = Math.sin(elapsed * .025 + n * 1.7), tipY = y - size * (.5 + sway * .2);
          ctx!.fillStyle = n % 2 ? '#5dbdff' : '#a0f5ff'; ctx!.beginPath(); ctx!.moveTo(x - 4,y);
          ctx!.bezierCurveTo(x - 13,y - 13,x + 11 + sway * 8,tipY + 12,x + sway * 7,tipY);
          ctx!.bezierCurveTo(x + 8,tipY + 20,x + 13,y - 7,x + 4,y); ctx!.closePath(); ctx!.fill();
        }
      }
      ctx!.globalAlpha = fade;
      for (let i = 0; i < 8; i++) projectUgoPoint(points[i],CUBE[i][0],CUBE[i][1],CUBE[i][2],rx,ry,size);
      for (let f = 0; f < 6; f++) { order[f] = f; depth[f] = (points[FACES[f][0]].z + points[FACES[f][1]].z + points[FACES[f][2]].z + points[FACES[f][3]].z) / 4; }
      for (let i = 1; i < 6; i++) { const f = order[i]; let j = i - 1; while (j >= 0 && depth[order[j]] > depth[f]) { order[j+1] = order[j]; j--; } order[j+1] = f; }
      for (let i = 0; i < 6; i++) {
        const f = order[i]; if (depth[f] <= 0) continue;
        const faceVerts = FACES[f];
        ctx!.fillStyle = f === 0 ? '#15182f' : '#080b1d'; ctx!.strokeStyle = color; ctx!.lineWidth = 2;
        ctx!.shadowColor = color; ctx!.shadowBlur = 13;
        ctx!.beginPath(); for (let k = 0; k < 4; k++) { const v = points[faceVerts[k]]; if (!k) ctx!.moveTo(cx + v.x,cy + v.y); else ctx!.lineTo(cx + v.x,cy + v.y); } ctx!.closePath(); ctx!.fill(); ctx!.stroke(); ctx!.shadowBlur = 0;
        const count = FACE_VALUES[face - 1][f];
        for (let k = 0; k < PIPS[count].length; k++) {
          const u = (PIPS[count][k][0] + 1) / 2, v = (PIPS[count][k][1] + 1) / 2;
          const a = CUBE[faceVerts[0]], b = CUBE[faceVerts[1]], c = CUBE[faceVerts[2]], d = CUBE[faceVerts[3]];
          projectUgoPoint(pip, a[0]*(1-u)*(1-v)+b[0]*u*(1-v)+c[0]*u*v+d[0]*(1-u)*v, a[1]*(1-u)*(1-v)+b[1]*u*(1-v)+c[1]*u*v+d[1]*(1-u)*v, a[2]*(1-u)*(1-v)+b[2]*u*(1-v)+c[2]*u*v+d[2]*(1-u)*v,rx,ry,size);
          ctx!.fillStyle = '#eefeff'; ctx!.beginPath(); ctx!.arc(cx + pip.x,cy + pip.y,Math.max(2,size * .105 * (5 / (5-pip.z))),0,TAU); ctx!.fill();
        }
      }
      if (elapsed >= 230 || reduced) {
        ring(cx,height * .36 + size * .7,size * (1 + slam * .6),color,fade * (1-slam) * .6,.35);
        ctx!.globalAlpha = fade;
        text(stale?'ULTIMO TIRO':face === 6 ? 'CRITICAL ROLL' : positive ? 'TIRO POSITIVO' : 'TIRO NEGATIVO',cx,height * .36 + size * 1.25 + 25,titleFont,color);
        text(event.opened ? 'DOMINIO IN APERTURA' : event.failedOpening ? 'APERTURA MANCATA · CARICA 0/2' : face === 6 ? 'Il dado ha ottenuto 6' : positive ? 'La fortuna cresce' : 'La volontà non si spezza',cx,height * .36 + size * 1.25 + 53,labelFont,'#f0eaff',3);
        if (!positive && !reduced) {
          ctx!.globalAlpha = fade * .6; ctx!.fillStyle = color;
          for (let n = 0; n < 6; n++) ctx!.fillRect(cx-size*1.3+Math.sin(elapsed*.04+n*2.1)*size*1.2,cy-size+n*size*.38,6+n%3*4,2);
        }
        if (face === 6 && !reduced) {
          ctx!.strokeStyle = '#7bf6ff'; ctx!.lineWidth = 2;
          for (let n = 0; n < 14; n++) { const a = n / 14 * TAU; const r = size * (1.3 + Math.sin(elapsed*.04+n)*.2); line(cx+Math.cos(a)*r,cy+Math.sin(a)*r,cx+Math.cos(a)*(r+12),cy+Math.sin(a)*(r+21),'#80eaff',2); }
        }
      }
      ctx!.restore();
    }
    function domain(event: UgoVisualEvent, elapsed: number) {
      startHands(event,elapsed);
      const surface=cinematic?screen:arena;
      const fade=clamp((UGO_DOMAIN_MS-elapsed)/250);
      const stage=elapsed<600?'hands':elapsed<1250?'domain':elapsed<1750?'expansion':'complete';
      if(cinematicCanvas.dataset.domainStage!==stage)cinematicCanvas.dataset.domainStage=stage;
      ctx!.save();ctx!.globalAlpha=1;ctx!.fillStyle='#000';ctx!.fillRect(0,0,width,height);
      const footage=(!media.matches&&hands.readyState>=2)?hands:handsPoster;
      if(footage===hands||handsPoster.complete&&handsPoster.naturalWidth>0){
        const aspect=footage===hands?hands.videoWidth/hands.videoHeight:handsPoster.naturalWidth/handsPoster.naturalHeight;
        const fw=wide?width:width*1.5,fh=fw/aspect;
        const x=(width-fw)/2,y=height*.39-fh/2;
        ctx!.globalAlpha=fade*.88;ctx!.drawImage(footage,x,y,fw,fh);
      }
      // Only the two requested words and subtitle occupy the cinematic foreground.
      const baseline=height*.62;
      const domainAlpha=ugoDomainAlpha('domain',elapsed),expansionAlpha=ugoDomainAlpha('expansion',elapsed);
      ctx!.globalAlpha=domainAlpha;
      text('DOMAIN',surface.domainLeft,baseline,surface.domainFont,'#fff',2);
      ctx!.globalAlpha=expansionAlpha;
      text('EXPANSION',surface.domainRight,baseline,surface.domainFont,'#fff',2);
      ctx!.globalAlpha=ugoDomainAlpha('subtitle',elapsed);
      text('sindrome del giocatore sfrenato',width/2,baseline+surface.domainSize*.63+24,surface.domainSubFont,'#e2e7ee',2);
      ctx!.restore();
    }
    function slots(event: UgoVisualEvent, elapsed: number) {
      const cx = width / 2, cy = height * .4, cell = Math.min(width * .205, 132), gap = Math.max(7, cell * .09);
      const total = cell * 3 + gap * 2, left = cx - total / 2, top = cy - cell * .66;
      ctx!.save(); ctx!.fillStyle = '#02150fef'; ctx!.fillRect(0, 0, width, height);
      ctx!.globalAlpha = .9; ctx!.fillStyle = goldGlow; ctx!.fillRect(0, 0, width, height); ctx!.globalAlpha = 1;
      // Lacquered pachislot cabinet, lit marquee, metal rails and a mechanical side lever.
      ctx!.fillStyle = '#052a1c'; ctx!.strokeStyle = '#7eea89'; ctx!.lineWidth = 2;
      ctx!.beginPath(); ctx!.roundRect(left - 19, top - 24, total + 38, cell * 1.32 + 55, 15); ctx!.fill(); ctx!.stroke();
      ctx!.fillStyle = '#0f5737'; ctx!.fillRect(left - 12, top - 15, total + 24, 7);
      ctx!.fillStyle = '#93e995'; ctx!.fillRect(left - 12, top + cell * 1.32 + 13, total + 24, 4);
      for (let n = 0; n < 16; n++) {
        const on = media.matches || (n + Math.floor(elapsed / 180)) % 4 !== 0;
        ctx!.fillStyle = on ? '#ddffb1' : '#2a7649'; ctx!.beginPath(); ctx!.arc(left + n / 15 * total, top - 26, 2.4, 0, TAU); ctx!.fill();
      }
      const lever = left + total + 28;
      line(lever, cy + 17, lever + 7, cy - 23, '#a8d9b6', 5);
      ctx!.fillStyle = '#b8ff85'; ctx!.beginPath(); ctx!.arc(lever + 7, cy - 25, wide ? 9 : 6, 0, TAU); ctx!.fill();
      for (let reel = 0; reel < 3; reel++) {
        const x = left + reel * (cell + gap), actual = event.reels?.[reel] ?? 0;
        const digit = ugoReelDigit(actual, reel, elapsed), stopped = elapsed >= UGO_REEL_STOPS[reel];
        ctx!.fillStyle = reelSurface; ctx!.beginPath(); ctx!.roundRect(x, top, cell, cell * 1.32, 5); ctx!.fill();
        ctx!.save(); ctx!.beginPath(); ctx!.rect(x + 2, top + 2, cell - 4, cell * 1.32 - 4); ctx!.clip();
        const slide = stopped || media.matches ? 0 : ((elapsed / (42 + reel * 5)) % 1) * cell;
        if (!stopped && !media.matches) {
          ctx!.globalAlpha = .2;
          text(DIGITS[(digit + 9) % 10], x + cell / 2, cy + slide - cell, reelFont, '#377c45', 1);
          text(DIGITS[(digit + 1) % 10], x + cell / 2, cy + slide + cell, reelFont, '#377c45', 1);
          ctx!.globalAlpha = .95;
        }
        text(media.matches && !stopped ? '—' : DIGITS[digit], x + cell / 2, cy + slide, reelFont, stopped ? '#082c1b' : '#1f5e38', 1);
        ctx!.restore();
        ctx!.globalAlpha = .12; ctx!.fillStyle = '#032017'; ctx!.fillRect(x, top, cell, cell * .12); ctx!.fillRect(x, top + cell * 1.2, cell, cell * .12); ctx!.globalAlpha = 1;
        ctx!.fillStyle = stopped ? '#c6ff8a' : '#315d43'; ctx!.beginPath(); ctx!.arc(x + cell / 2, top + cell * 1.32 + 25, 3, 0, TAU); ctx!.fill();
      }
      text('IL DESTINO GIRA', cx, top - 68, titleFont, '#caffad', 5);
      const result = elapsed >= 2700 ? event.result === 'jackpot' ? 'JACKPOT!' : event.result === 'pair' ? 'COPPIA VINCENTE' : 'NESSUNA COMBINAZIONE' : 'Tre rulli. Una possibilità.';
      text(result, cx, top + cell * 1.32 + 72, elapsed >= 2700 ? titleFont : labelFont, event.result === 'miss' ? '#cae4d4' : '#d9ffa0', 4);
      ctx!.restore();
    }
    function jackpot(event: UgoVisualEvent, elapsed: number) {
      const p = ugoEventProgress(event, live.current.getTime()), fade = p > .84 ? (1 - p) / .16 : 1;
      const cx = width / 2, cy = height * .41, pulse = media.matches ? 1 : .88 + ease(clamp(elapsed / 320)) * .12;
      ctx!.save(); ctx!.globalAlpha = fade; ctx!.fillStyle = '#021b12f2'; ctx!.fillRect(0, 0, width, height);
      ctx!.fillStyle = goldGlow; ctx!.fillRect(0, 0, width, height);
      // Big physical notes, not generic confetti. Keep the type's centre clear.
      for (let n = 0; n < (media.matches ? 16 : wide ? 100 : 56); n++) {
        const bill = ugoBanknotePose(n, media.matches ? 1800 : elapsed + 1700, width, height);
        if (Math.abs(bill.x - cx) < width * .34 && Math.abs(bill.y - cy) < height * .13) continue;
        ctx!.save(); ctx!.translate(bill.x, bill.y); ctx!.rotate(bill.rotation); ctx!.scale(1, media.matches ? 1 : bill.squash); ctx!.globalAlpha = fade * Math.min(.9, bill.opacity + .15);
        const bw = bill.width * (wide ? 1.7 : 1.1);
        if (banknote.complete && banknote.naturalWidth) ctx!.drawImage(banknote, -bw / 2, -bw * .227, bw, bw * .455);
        ctx!.restore();
      }
      // Controlled radial manga strokes: no flashing blanket over the screen.
      for (let n = 0; n < 42; n++) {
        const a = n / 42 * TAU, r = Math.min(width, height) * (.3 + n % 3 * .015);
        const motion = media.matches ? 0 : p * 26;
        ctx!.globalAlpha = fade * (.16 + n % 3 * .07);
        line(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .7, cx + Math.cos(a) * (r + 36 + motion), cy + Math.sin(a) * (r + 36 + motion) * .7, GREEN[n % GREEN.length], n % 3 + 1);
      }
      ctx!.globalAlpha = fade; ctx!.save(); ctx!.translate(cx, cy); ctx!.rotate(-.065); ctx!.scale(pulse, pulse);
      for (let depth = 7; depth > 0; depth--) text('JACKPOT!', depth * .7, depth * 1.6, bigFont, '#105632', 7);
      text('JACKPOT!', 0, 0, bigFont, '#d6ff82', 8);
      ctx!.restore();
      const titleSize = Math.min(180, width * .2);
      text('LA FEBBRE È VERDE', cx, cy + titleSize * .65 + 16, titleFont, '#d6ffdc', 4);
      text('POTENZA · REGEN · FORTUNA', cx, cy + titleSize * .65 + 54, labelFont, '#a5efb8', 3);
      ctx!.restore();
    }
    function coin(event: UgoVisualEvent, elapsed: number) {
      const cx=width/2, cy=height*.36, r=Math.min(width*.16,73), p=ugoEventProgress(event,live.current.getTime());
      const lift=media.matches?0:Math.sin(clamp(elapsed/450)*Math.PI)*65;
      const squash=media.matches||elapsed>=300?1:Math.max(.08,Math.abs(Math.cos(elapsed*.055)));
      ctx!.save(); ctx!.fillStyle='#080b20d9'; ctx!.fillRect(0,0,width,height);
      ctx!.translate(cx,cy-lift); ctx!.scale(squash,1);
      ctx!.shadowColor='#ffcf7a'; ctx!.shadowBlur=22;
      ctx!.fillStyle='#d99439'; ctx!.beginPath(); ctx!.ellipse(0,5,r,r,0,0,TAU); ctx!.fill();
      ctx!.fillStyle='#ffe4a3'; ctx!.beginPath(); ctx!.arc(0,0,r,0,TAU); ctx!.fill(); ctx!.shadowBlur=0;
      ctx!.strokeStyle='#b97835'; ctx!.lineWidth=2; ctx!.beginPath(); ctx!.arc(0,0,r*.82,0,TAU); ctx!.stroke();
      for(let i=0;i<24;i++){const a=i/24*TAU;line(Math.cos(a)*r*.88,Math.sin(a)*r*.88,Math.cos(a)*r*.95,Math.sin(a)*r*.95,'#a86c32',2);}
      text(elapsed>=300||media.matches?(event.heads?'T':'C'):'?',0,0,bigFont,'#fff1bb',3); ctx!.restore();
      if(elapsed>=300||media.matches){
        ctx!.save();
        text(event.heads?'TESTA':'CROCE',cx,cy+r+38,titleFont,event.heads?'#ffe09c':'#e0b6ff');
        text(event.heads?'ULTIMA SCOMMESSA':'FORTUNA −40 · DIFESA −15%',cx,cy+r+70,labelFont,'#f2e8ff',3);
        if(!event.heads&&!media.matches){ctx!.globalAlpha=clamp((p-.66)*3);line(cx-r*.4,cy-r*.5,cx+r*.06,cy+r*.1,'#24142c',4);line(cx+r*.06,cy+r*.1,cx-r*.15,cy+r*.6,'#24142c',4);}
        ctx!.restore();
      }
    }
    function smallEvent(event: UgoVisualEvent, elapsed: number) {
      if(event.kind==='pulse') { ring(playerX,playerY,playerW*(.45+elapsed/event.duration*.2),'#9efaff',(1-elapsed/event.duration)*.6,.8);ctx!.globalAlpha=1;return; }
      if(event.kind==='hit'||event.kind==='crit'){
        const p=clamp(elapsed/event.duration),crit=event.kind==='crit';
        if(!media.matches){
          ctx!.save();ctx!.globalAlpha=(1-p)*.8;
          const start=playerX-playerW*.35, end=playerX+playerW*.35;
          ctx!.strokeStyle=crit?'#ffde8b':'#91f7ff';ctx!.lineWidth=crit?4:2;
          ctx!.beginPath();ctx!.moveTo(start,playerY+20);ctx!.quadraticCurveTo(playerX,playerY-playerH*.4,end,playerY);ctx!.stroke();
          ring(playerX,playerY,18+p*70,crit?'#ffedac':'#a7faff',(1-p)*.8,.55);ctx!.restore();
        }
      }
      if(event.kind==='death'){
        ctx!.save();const p=clamp(elapsed/event.duration);
        ctx!.globalAlpha=1-p;ctx!.strokeStyle='#bc93ff';ctx!.lineWidth=2;
        for(let n=0;n<12;n++){const a=n/12*TAU;line(playerX+Math.cos(a)*20,playerY+Math.sin(a)*20,playerX+Math.cos(a)*(playerW*.6+p*100),playerY+Math.sin(a)*(playerH*.5+p*100),'#bc93ff',2);}
        text('LE SCOMMESSE SONO CHIUSE',width/2,height*.4,titleFont,'#decaff');ctx!.restore();
      }
    }
    function particles(now:number) {
      ctx!.save();
      for(const p of pool.particles){
        if(!p.active||now<p.at)continue;
        const age=(now-p.at)/1000,t=clamp((now-p.at)/p.duration);
        ctx!.globalAlpha=Math.min(1,(1-t)*2);ctx!.fillStyle=COLORS[p.color];
        const x=p.x+p.vx*age,y=p.y+p.vy*age+(!p.shape?0:160*age*age);
        if(p.shape){ctx!.save();ctx!.translate(x,y);ctx!.rotate(p.rotation+p.spin*age);ctx!.scale(Math.cos(p.rotation+age*8),1);ctx!.fillRect(-p.size/2,-p.size/2,p.size,p.size*(p.shape===3?1.6:.48));ctx!.restore();}
        else{ctx!.beginPath();ctx!.arc(x,y,Math.max(.4,p.size*(1-t)),0,TAU);ctx!.fill();}
      }
      for(const t of pool.texts){
        if(!t.active||now<t.at)continue;
        const p=clamp((now-t.at)/t.duration),spring=t.elastic&&!media.matches?1+Math.exp(-p*9)*Math.sin(p*17)*.24:1;
        ctx!.globalAlpha=p>.72?(1-p)/.28:1;ctx!.save();ctx!.translate(t.x,t.y-(media.matches?0:ease(p)*17));ctx!.scale(spring,spring);
        text(!media.matches&&now-t.at<120&&t.rolling.length?t.rolling[Math.min(7,Math.floor((now-t.at)/15))]:t.value,0,0,fonts[t.size],COLORS[t.color],4);ctx!.restore();
      }
      ctx!.restore();
    }
    function draw() {
      const state=live.current, now=state.getTime();
      const blocking = ugoCinematicEvent(state.events, now), wasCinematic = cinematic;
      const latestDice=ugoLatestDiceEvent(state.events,now);
      if(blocking?.kind!=='domain'){if(handsEvent!==-1)pauseHands();if(cinematicCanvas.dataset.domainStage)delete cinematicCanvas.dataset.domainStage;}
      selectSurface(blocking !== null);
      if (blocking || wasCinematic) cinematicContext!.clearRect(0,0,screen.width,screen.height);
      if (!blocking || !wasCinematic) arenaContext.clearRect(0,0,arena.width,arena.height);
      pool.expire(now);
      if (!visible && !blocking) return false;
      if (blocking) { ctx!.fillStyle = '#040817d9'; ctx!.fillRect(0,0,width,height); }
      // Discover newly appended events even when the bounded array keeps its identity.
      for(let i=0;i<state.events.length;i++){
        const event=state.events[i];
        if(event.id>seenId&&event.at<=now){if(now<event.at+event.duration)emit(event);seenId=event.id;}
      }
      if(!state.over&&!blocking)world(now,state.phase,state.charge);
      for(let i=0;i<state.events.length;i++){
        const event=state.events[i],elapsed=now-event.at;
        if(elapsed<0||elapsed>=event.duration)continue;
        switch(event.kind){
          case 'dice':if(event===latestDice)die(event,elapsed,media.matches);break;
          case 'domain':domain(event,elapsed);break;
          case 'slot':slots(event,elapsed);break;
          case 'jackpot':jackpot(event,elapsed);break;
          case 'coin':coin(event,elapsed);break;
          default:smallEvent(event,elapsed);
        }
      }
      particles(now);
      return ugoNeedsFrames(state.events,state.phase,now,visible,state.over,document.hidden,media.matches);
    }
    function setMotion(moving: boolean) {
      canvas!.dataset.motion=document.hidden?'paused':moving?(media.matches?'reduced':'running'):'still';
      cinematicCanvas.dataset.motion=canvas!.dataset.motion;
    }
    function tick(time:number){
      frame=0;
      if(disposed||document.hidden)return;
      // Follow the display RAF during the 60fps film; a second timer drops frames through jitter.
      const domainOpening=ugoCinematicEvent(live.current.events,live.current.getTime())?.kind==='domain';
      if(!domainOpening&&time-lastFrame<1000/30){frame=requestAnimationFrame(tick);return;}
      const moving=draw();lastFrame=time;setMotion(moving);
      if(moving)frame=requestAnimationFrame(tick);
    }
    function sync(){
      cancelAnimationFrame(frame);frame=0;
      if(disposed)return;
      if(document.hidden){pauseHands();setMotion(false);return;}
      if(media.matches&&handsEvent!==-1)pauseHands();
      const moving=draw();lastFrame=performance.now();setMotion(moving);
      if(moving)frame=requestAnimationFrame(tick);
    }
    function fit(surface: Surface, w: number, h: number) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (surface.width === w && surface.height === h && surface.dpr === dpr) return;
      surface.width = w; surface.height = h; surface.dpr = dpr;
      surface.node.width = Math.round(w*dpr); surface.node.height = Math.round(h*dpr);
      const c=surface.context; c.setTransform(dpr,0,0,dpr,0,0);
      surface.scene=c.createRadialGradient(w/2,h*.36,0,w/2,h*.36,Math.max(w,h)*.7);
      surface.scene.addColorStop(0,'#18b96a88');surface.scene.addColorStop(.45,'#086d4b55');surface.scene.addColorStop(1,'#031b1300');
      surface.gold=c.createRadialGradient(w/2,h*.38,0,w/2,h*.38,Math.max(w,h)*.6);
      surface.gold.addColorStop(0,'#a0ff6580');surface.gold.addColorStop(.45,'#08b76566');surface.gold.addColorStop(1,'#03170d00');
      surface.reel=c.createLinearGradient(0,h*.2,0,h*.6);
      surface.reel.addColorStop(0,'#86bb8e');surface.reel.addColorStop(.5,'#e7ffce');surface.reel.addColorStop(1,'#87be93');
      surface.title='400 '+Math.max(18,Math.min(30,w*.056))+'px Bangers, Figtree, sans-serif';
      surface.subtitle='700 '+Math.max(16,Math.min(22,w*.04))+'px Figtree, sans-serif';
      surface.big='400 '+Math.max(54,Math.min(180,w*.2))+'px Bangers, sans-serif';
      surface.digits='400 '+Math.max(42,Math.min(104,w*.19))+'px Anton, sans-serif';
      surface.label='600 '+(w>580?18:16)+'px Figtree, sans-serif';
      let size=Math.min(150,w*.13);
      const gap=Math.max(10,w*.025);
      c.font='400 '+size+'px Anton, sans-serif';
      let domainWidth=c.measureText('DOMAIN').width,expansionWidth=c.measureText('EXPANSION').width;
      const ratio=Math.min(1,(w*.9-gap)/(domainWidth+expansionWidth));size*=ratio;
      c.font='400 '+size+'px Anton, sans-serif';
      domainWidth=c.measureText('DOMAIN').width;expansionWidth=c.measureText('EXPANSION').width;
      const left=(w-domainWidth-gap-expansionWidth)/2;
      surface.domainFont='400 '+size+'px Anton, sans-serif';surface.domainSize=size;
      surface.domainLeft=left+domainWidth/2;surface.domainRight=left+domainWidth+gap+expansionWidth/2;
      surface.domainSubFont='600 '+Math.max(16,Math.min(24,w*.032))+'px Figtree, sans-serif';

    }
    function selectSurface(useScreen: boolean) {
      if (cinematic !== useScreen) {
        cinematic = useScreen;
        cinematicCanvas.style.display = cinematic ? 'block' : 'none';
        canvas!.dataset.cinematic = cinematic ? 'true' : 'false';
      }
      const surface = cinematic ? screen : arena;
      ctx=surface.context; width=surface.width; height=surface.height; wide=width>580;
      playerX=surface.x; playerY=surface.y; playerW=surface.pw; playerH=surface.ph;
      sceneGlow=surface.scene!; goldGlow=surface.gold!; reelSurface=surface.reel!;
      titleFont=surface.title; subtitleFont=surface.subtitle; bigFont=surface.big; reelFont=surface.digits; labelFont=surface.label;
    }
    function measure() {
      const rect=canvas!.getBoundingClientRect();
      const portrait=canvas!.parentElement?.querySelector('.rs-fighter-player .rs-fighter-card')?.getBoundingClientRect();
      fit(arena,Math.max(1,rect.width),Math.max(1,rect.height));
      fit(screen,Math.max(1,window.innerWidth),Math.max(1,window.innerHeight));
      arena.x=portrait?portrait.x-rect.x+portrait.width/2:arena.width*.27;
      arena.y=portrait?portrait.y-rect.y+portrait.height*.5:arena.height*.35;
      arena.pw=portrait?.width??arena.width*.31; arena.ph=portrait?.height??arena.height*.42;
      screen.pw=Math.min(arena.pw,screen.width*.6); screen.ph=Math.min(arena.ph,screen.height*.55);
      const portraitVisible=portrait&&portrait.bottom>0&&portrait.top<screen.height&&portrait.right>0&&portrait.left<screen.width;
      screen.x=portraitVisible?clamp(portrait.x+portrait.width/2,screen.pw*.5+20,screen.width-screen.pw*.5-20):screen.width/2;
      screen.y=portraitVisible?clamp(portrait.y+portrait.height*.5,screen.ph*.5+30,screen.height-screen.ph*.5-30):screen.height*.42;
      selectSurface(cinematic);
    }
    function resize(){ measure(); sync(); }
    wake.current=sync;
    for(let n=0;n<70;n++)fonts[n]='700 '+n+'px "Black Ops One", Figtree, sans-serif';
    const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
    const size=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);
    observer?.observe(canvas);size?.observe(canvas);window.addEventListener('resize',resize);window.addEventListener('scroll',resize,{passive:true,capture:true});window.visualViewport?.addEventListener('resize',resize);document.addEventListener('visibilitychange',sync);media.addEventListener('change',sync);
    // Preload the local display face before the first authored transition.
    hands.onloadeddata=()=>{if(!disposed){handsTried=false;sync();}};
    handsPoster.onload=()=>{if(!disposed)sync();};
    void Promise.all([document.fonts?.load('24px "Black Ops One"'),document.fonts?.load('24px Anton'),document.fonts?.load('24px Bangers')]).then(()=>{if(!disposed){arena.dpr=0;screen.dpr=0;resize();}});
    resize();
    return()=>{disposed=true;hands.onloadeddata=null;handsPoster.onload=null;hands.pause();hands.removeAttribute('src');hands.load();hands.remove();wake.current=null;cancelAnimationFrame(frame);observer?.disconnect();size?.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('scroll',resize,true);window.visualViewport?.removeEventListener('resize',resize);cinematicCanvas.remove();document.removeEventListener('visibilitychange',sync);media.removeEventListener('change',sync);};
  }, []);

  return <canvas ref={canvasRef} className="rs-ugo-canvas" aria-hidden="true" />;
}
