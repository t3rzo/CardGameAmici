import {createLab,actLab,legalLabMoves,chooseLabMove,parseLabSeed,LAB_NAMES,LAB_MOVES,type LabState,type LabSide,type LabMove,type LabProfile} from '../lib/game/combat-lab';

const root=document.querySelector<HTMLElement>('#lab')!;
let state:LabState;
const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const val=(id:string)=>(get<HTMLSelectElement>(id)).value;
const checked=(id:string)=>get<HTMLInputElement>(id).checked;
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function reset(){
 state=createLab({first:val('first') as LabSide,passives:checked('passives'),crit:checked('crit'),seed:parseLabSeed(get<HTMLInputElement>('seed').value)});
 const preset=val('preset');
 if(preset==='third'||preset==='riposte'){
  state.turn='bruno'; state=actLab(state,'bruno','immobile');
  if(preset==='third'&&state.fighters.michele.passive)state.fighters.michele.passive.attacks=2;
  if(preset==='riposte')state=actLab(state,'michele','attack');
 }else if(preset==='low'){state.turn='bruno';state.fighters.michele.hp=10;}
 render();
}
function fighter(side:LabSide){
 const a=state.fighters[side], active=state.turn===side&&!state.winner;
 const image=side==='michele'&&a.passive?.form==='ssj3'?'/images/michele-ssj3.jpg':`/images/${encodeURIComponent(LAB_NAMES[side])}.png`;
 const tags=[a.guard?'Guardia −35%':'',a.counter?'Immobile sperimentale':'',a.riposte?'Riposta pronta · sperimentale':'',a.punish?'Punizione pronta · sperimentale':'',a.riposte||a.punish?`Lettura: ${a.readDamage} HP persi`:'',a.shield?`Scudo · ${a.shield.remainingTurns} colpi`:'',a.passive?`Il Terzo · ${a.passive.attacks}/3`:'',a.passive?.form==='ssj3'?'SS3 attiva':'',a.passive?.founderUsed?'Fondatore consumato':''].filter(Boolean);
 return `<article class="fighter ${active?'active':''}" data-side="${side}"><div class="portrait"><img src="${image}" alt="${LAB_NAMES[side]}" onerror="this.src='/placeholder.svg';this.onerror=null"><span>${active?'Scegli la tua mossa':state.winner===side?'Vittoria':state.winner?'Scontro concluso':'In attesa'}</span></div><div class="fighter-info"><h2>${LAB_NAMES[side]}</h2><div class="hp-copy"><strong>${a.hp} / ${a.maxHp} HP</strong><small>${side==='bruno'?'Counter sperimentale':a.passive?'Passive originali':'Fixture senza passive'}</small></div><meter min="0" max="${a.maxHp}" value="${a.hp}" aria-label="HP ${LAB_NAMES[side]}"></meter><div class="tags">${tags.map(t=>`<span>${t}</span>`).join('')||'<span>Nessun effetto attivo</span>'}</div></div></article>`;
}
function render(){
 const side=state.turn, a=state.fighters[side], legal=legalLabMoves(state), yours=val('mode')==='hotseat'||val('seat')===side;
 const moves:LabMove[]=side==='michele'?['attack','guard','feint','furia','shield']:['attack','guard','feint','shield','heal','immobile',...(a.riposte?['riposte' as const]:[]),...(a.punish?['punish' as const]:[])];
 const version=state.ply;
 root.innerHTML=`<div class="arena">${fighter('michele')}<div class="versus"><span>Duello a turni</span><strong>VS</strong><small>${state.ply} azioni risolte</small></div>${fighter('bruno')}</div><section class="decision" aria-labelledby="turn-title"><div class="turn-heading"><div><p>${state.winner?'Risultato':yours?'Il tuo turno':'Turno controllato dallo script'}</p><h2 id="turn-title">${state.winner?`Vince ${LAB_NAMES[state.winner]}`:LAB_NAMES[side]}</h2></div><button id="step" ${state.winner||yours?'hidden':''}>${escape(LAB_NAMES[side])}: esegui una mossa</button></div><p class="last" role="status" aria-live="polite">${escape(state.last)}</p><div class="moves">${moves.map(move=>{
 const key=move==='immobile'?'shield':move==='furia'||move==='shield'||move==='heal'?move:null;
 const cd=key?a.cooldowns[key]:0;
 const note=a.passive&&(move==='attack'||move==='feint')?' Avanza e può consumare Il Terzo.':'';
 return `<button class="move ${move==='immobile'||move==='riposte'||move==='punish'?'experimental':''}" data-move="${move}" ${!legal.includes(move)||!yours?'disabled':''}><strong>${LAB_MOVES[move].name}</strong><span>${LAB_MOVES[move].detail}${note}</span><small>${cd?`Disponibile tra ${cd} tuoi turni`:'1 azione'}</small></button>`;
 }).join('')}</div><p class="tip">${side==='michele'&&state.fighters.bruno.counter?'Immobile: Furia concede Riposta; Finta concede la risposta ridotta Punizione; Scudo o Guardia negano entrambe e conservano Il Terzo.':a.riposte||a.punish?'La risposta costa questa azione. Se scegli altro, la carica e la lettura scadono.':'Lo scontro avanza soltanto quando scegli una mossa o fai agire lo script. Puoi fermarti a ragionare.'}</p></section><details class="history" open><summary>Registro delle decisioni</summary><ol>${state.log.map(l=>`<li>${escape(l)}</li>`).join('')||'<li>La prima scelta è tua.</li>'}</ol></details>`;
 root.querySelectorAll<HTMLButtonElement>('[data-move]').forEach(button=>button.onclick=()=>{state=actLab(state,side,button.dataset.move as LabMove,version);render();});
 get<HTMLButtonElement>('step').onclick=()=>{state=actLab(state,side,chooseLabMove(state,val('profile') as LabProfile),version);render();};
}
get('reset').onclick=reset;
for(const id of ['mode','seat','profile'])get(id).onchange=()=>render();
for(const id of ['first','preset','passives','crit','seed'])get(id).onchange=reset;
reset();
