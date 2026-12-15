import type {PassiveDescription} from './passives';

export type RosterRule =
 | {kind:'strike';every:number;bonus:number;opening?:number;below?:number}
 | {kind:'growth';every:number;attack:number;stacks:number}
 | {kind:'drain';every:number;pct:number;cap:number}
 | {kind:'ward';every:number;reduction:number;opening?:number}
 | {kind:'heal';below:number;pct:number}
 | {kind:'reflect';every:number;pct:number;cap:number}
 | {kind:'cooking';prepareTurns:number;poweredTurns:number;attackPenalty:number;defensePenalty:number;prepareHeal:number;attackBonus:number;defenseBonus:number}
 | {kind:'rage';afterTurns:number;damagePct:number;healPct:number;attackBonus:number;defenseBonus:number};
export type RosterFX = 'surge'|'growth'|'siphon'|'ward'|'counter';
export interface RosterPassive extends PassiveDescription {rule:RosterRule;fx:RosterFX}
const percent=(value:number)=>Math.round(value*100);
const cadence=(every:number,unit:string)=>every===1?`Ogni ${unit}`:`Ogni ${every} ${unit}`;
function passive(name:string,rule:RosterRule):RosterPassive {
 let effect='',conditions='',fx:RosterFX='surge';
 switch(rule.kind){
  case 'strike':
   effect=`Danni finali +${percent(rule.bonus)}%.`;
   conditions=rule.opening?`Sui primi ${rule.opening} attacchi normali.`:rule.below?`Sugli attacchi normali quando il nemico è strettamente sotto il ${percent(rule.below)}% degli HP massimi.`:`${cadence(rule.every,'attacchi normali')} eseguiti. Il primo bonus scatta sul colpo ${rule.every}.`;
   break;
  case 'growth':
   fx='growth';effect=`ATK +${percent(rule.attack)}% per carica, massimo ${rule.stacks} cariche (+${percent(rule.attack*rule.stacks)}%).`;
   conditions=`Una carica dopo ogni ${rule.every} attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.`;break;
  case 'drain':
   fx='siphon';effect=`Recupera il ${percent(rule.pct)}% degli HP realmente sottratti, massimo ${percent(rule.cap)}% degli HP massimi.`;
   conditions=`${cadence(rule.every,'attacchi normali')} eseguiti, dopo il danno, soltanto se entrambi i combattenti sono ancora vivi.`;break;
  case 'ward':
   fx='ward';effect=`Riduce del ${percent(rule.reduction)}% i danni finali dell'attacco nemico.`;
   conditions=rule.opening?`Sui primi ${rule.opening} attacchi nemici ricevuti.`:`Sulla risposta nemica numero ${rule.every} e ogni ${rule.every} risposte successive.`;break;
  case 'heal':
   fx='siphon';effect=`Recupera il ${percent(rule.pct)}% degli HP massimi, una sola volta per scontro.`;
   conditions=`Dopo un attacco nemico, se gli HP sono strettamente sotto il ${percent(rule.below)}% del massimo e entrambi i combattenti sono vivi.`;break;
  case 'reflect':
   fx='counter';effect=`Riflette il ${percent(rule.pct)}% degli HP realmente persi, massimo ${percent(rule.cap)}% degli HP massimi del difensore.`;
   conditions=`Sulla risposta nemica numero ${rule.every} e ogni ${rule.every} risposte successive, dopo la protezione. Soltanto se sopravvive al colpo.`;break;
  case 'cooking':
   fx='growth';effect=`Nei primi ${rule.prepareTurns} turni ATK ${percent(rule.attackPenalty)}% e DIF ${percent(rule.defensePenalty)}%; poi recupera il ${percent(rule.prepareHeal)}% degli HP massimi e ottiene ATK +${percent(rule.attackBonus)}% / DIF +${percent(rule.defenseBonus)}% per ${rule.poweredTurns} turni.`;
   conditions=`Conta al massimo un turno per turno del giocatore in cui completa un attacco normale. Le azioni aggiuntive nello stesso turno non accelerano la preparazione.`;break;
  case 'rage':
   fx='surge';effect=`Dopo il secondo turno potenziato lancia la pentola: danno pari al ${percent(rule.damagePct)}% degli HP correnti del nemico, recupera il ${percent(rule.healPct)}% degli HP massimi e ottiene ATK +${percent(rule.attackBonus)}% / DIF +${percent(rule.defenseBonus)}% permanenti nello scontro.`;
   conditions=`Si attiva una sola volta, subito dopo l'ultima azione del secondo turno potenziato. Il danno usa gli HP nemici rimasti dopo quell'azione.`;break;
 }
 const specialLimits=rule.kind==='cooking'?[
  'Preparazione e potenziamento avanzano solo con turni in cui Marco esegue un attacco normale valido; colpi aggiuntivi nello stesso turno, cure e altre passive non contano.',
  'La cura usa gli HP massimi iniziali, si arrotonda per difetto e non supera il massimo. Un solo ciclo per scontro.',
 ]:rule.kind==='rage'?[
  'Danno e cura arrotondati per difetto; la cura non supera gli HP massimi. Nessuna resurrezione.',
  'ATK e DIF permanenti solo fino alla fine dello scontro; la passiva non può riattivarsi.',
 ]:[];
 return {id:name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,kind:'automatic',effect,conditions,limits:[
  'Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.',
  'Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.',
  rule.kind==='reflect'?'Il riflesso non può essere critico, generare altri riflessi o avanzare i contatori di attacco. Doppio KO: sconfitta.':'Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.',
  ...specialLimits,
 ],rule,fx};
}

/** Explicit identities for the twenty cards that previously had no passive kit. */
export const ROSTER_PASSIVES:Readonly<Record<string,readonly RosterPassive[]>>={
 'Antonio e Bruno (VARIANT)':[
  passive('Brezza prismatica',{kind:'ward',every:2,reduction:.3}),
  passive('Ritorno di corrente',{kind:'drain',every:2,pct:.3,cap:.05})],
 'Antonio e Cesarini':[
  passive('Intesa inflessibile',{kind:'strike',every:3,bonus:.35}),
  passive('Fronte compatto',{kind:'ward',every:1,reduction:.2,opening:2})],
 'Antonio e Bruno':[
  passive('Secondo respiro',{kind:'heal',below:.45,pct:.18}),
  passive('Brezza di ritorno',{kind:'drain',every:2,pct:.2,cap:.04})],
 'Antonio e Stepan':[
  passive('Alleanza indissolubile',{kind:'growth',every:2,attack:.08,stacks:3}),
  passive('Ita fasc comporta bini',{kind:'strike',every:4,bonus:.35})],
 'Marco e Antonio':[
  passive('Uno due',{kind:'strike',every:2,bonus:.25}),
  passive('Ancora in piedi',{kind:'heal',below:.35,pct:.2})],
 'Marco e Cesarini':[
  passive('Istinto del killer',{kind:'strike',every:1,bonus:.35,below:.35}),
  passive('Conto in sospeso',{kind:'reflect',every:2,pct:.25,cap:.05})],
 'Marco e Stepan':[
  passive('Impatto di fusione',{kind:'strike',every:1,bonus:.3,opening:2}),
  passive('Sincronia crescente',{kind:'growth',every:3,attack:.1,stacks:3})],
 'Marco e Bruno':[
  passive('Calma prima del colpo',{kind:'ward',every:1,reduction:.25,opening:2}),
  passive('Scatto inatteso',{kind:'strike',every:3,bonus:.4})],
 'Marco Manna':[
  passive('Pasta e Piselli',{kind:'cooking',prepareTurns:2,poweredTurns:2,attackPenalty:-.15,defensePenalty:-.05,prepareHeal:.4,attackBonus:.7,defenseBonus:.4}),
  passive('Ira del Murcia',{kind:'rage',afterTurns:4,damagePct:.3,healPct:.3,attackBonus:.5,defenseBonus:.2})],
 'Michele e Antonio':[
  passive('Gas condiviso',{kind:'strike',every:3,bonus:.35}),
  passive('Spalla amica',{kind:'heal',below:.4,pct:.2})],
 'Michele e Marco':[
  passive('Farm coordinato',{kind:'growth',every:2,attack:.08,stacks:3}),
  passive('Raccolto condiviso',{kind:'drain',every:3,pct:.3,cap:.05})],
 'Michele e Stepan':[
  passive('Pasta e Piselli',{kind:'strike',every:4,bonus:.7}),
  passive('Dimora dei Cantini',{kind:'heal',below:.4,pct:.25})],
 'Michele e Ugo':[
  passive('Rivincita di Brawlhalla',{kind:'strike',every:3,bonus:.35}),
  passive('Competizione amichevole',{kind:'drain',every:2,pct:.2,cap:.04})],
 'Stepan Maksyimiv':[
  passive('Oltre il limite',{kind:'growth',every:1,attack:.05,stacks:4}),
  passive('Fiato sotto controllo',{kind:'ward',every:3,reduction:.3})],
 'Umberto Cesarini':[
  passive('Tekken God',{kind:'strike',every:3,bonus:.45}),
  passive('Punizione divina',{kind:'reflect',every:2,pct:.3,cap:.06})],
 'Bruno Silvati':[
  passive('Immobile',{kind:'ward',every:2,reduction:.35}),
  passive('Riposta',{kind:'reflect',every:2,pct:.5,cap:.08})],
 'Il Trio Tarallo':[
  passive('Allineamento astrale',{kind:'strike',every:3,bonus:.6}),
  passive('Tre colonne',{kind:'heal',below:.35,pct:.3})],
 'Michele e Cesarini':[
  passive('System Override',{kind:'ward',every:3,reduction:.5}),
  passive('Kernel Panic',{kind:'strike',every:3,bonus:.45})],
 'Bruno e Stepan':[
  passive('Ferro e sudore',{kind:'growth',every:2,attack:.1,stacks:3}),
  passive('Un passo ancora',{kind:'heal',below:.35,pct:.2})],
 'Ugo Verola':[
  passive('Grind infinito',{kind:'growth',every:1,attack:.06,stacks:4}),
  passive('Raccolto del farmer',{kind:'drain',every:3,pct:.25,cap:.05})],
};
