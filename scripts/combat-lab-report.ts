/** Offline diagnostic policies, not human playtests or ranked balance evidence. */
import {createLab,actLab,chooseLabMove,type LabProfile,type LabSide} from '../lib/game/combat-lab';
const rows=[];
for(const passives of [false,true])for(const first of ['michele','bruno'] as LabSide[])for(const michele of ['pressure','support'] as LabProfile[])for(const bruno of ['pressure','counter','support'] as LabProfile[]){
 let wins=0,unfinished=0,plies=0;
 for(let seed=1;seed<=100;seed++){
  let s=createLab({first,passives,crit:true,seed});
  while(!s.winner&&s.ply<120)s=actLab(s,s.turn,chooseLabMove(s,s.turn==='michele'?michele:bruno));
  wins+=Number(s.winner==='michele');unfinished+=Number(!s.winner);plies+=s.ply;
 }
 rows.push({passives,first,michele,bruno,micheleWins:wins,unfinished,meanActions:plies/100});
}
console.log(JSON.stringify({note:'100 seeded critical-roll fixtures per row; scripted policies only; equal base stats; no persistence',matches:rows.length*100,rows},null,2));
