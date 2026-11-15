import {ROSTER_PASSIVES} from './roster-passives';

export interface PassiveDescription {
  id: string;
  name: string;
  kind: 'initial' | 'transformation' | 'manual' | 'stat' | 'automatic';
  effect: string;
  conditions: string;
  limits: readonly string[];
}

const MICHELE_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'il-terzo', name: 'Il Terzo', kind: 'initial',
    effect: 'Ogni terzo attacco infligge il 33% di danni finali aggiuntivi. Il bonus si cumula con i colpi critici e attiva la sua animazione dedicata.',
    conditions: 'Gli attacchi normali avanzano il contatore automaticamente. Ogni attacco diretto conta una volta: non serve selezionare una mossa speciale.',
    limits: [
      'Cure, potenziamenti e danni riflessi non avanzano il contatore. Il danno aggiuntivo è arrotondato per difetto.',
      'Il conteggio riparte da zero a ogni scontro e dopo il colpo potenziato. La trasformazione conserva gli attacchi accumulati.',
    ],
  },
  {
    id: 'fondatore', name: 'Fondatore', kind: 'initial',
    effect: 'Michele sopravvive al primo colpo letale con 1 HP.',
    conditions: 'Si attiva automaticamente quando un attacco nemico dovrebbe sconfiggerlo, anche nella forma Super Saiyan 3.',
    limits: [
      'Una sola volta per scontro. La trasformazione non ripristina la carica.',
      'Fondatore interviene prima della verifica della trasformazione. Se è già consumata, un altro colpo letale provoca la sconfitta.',
    ],
  },
  {
    id: 'super-saiyan-3', name: 'Super Saiyan 3', kind: 'transformation',
    effect: 'Recupera il 63% degli HP massimi e ottiene attacco +66% e difesa +33% fino alla fine dello scontro.',
    conditions: 'Si trasforma automaticamente dopo un attacco subito, se gli HP sono strettamente sotto il 33% del massimo e sia Michele sia il nemico sono ancora vivi. Prima si risolvono Fondatore, il danno riflesso e l’esito dello scontro.',
    limits: [
      'Trasformazione e cura avvengono una sola volta per scontro. Il recupero si aggiunge agli HP rimasti, è arrotondato per difetto e non supera il massimo.',
      'I bonus usano le statistiche di inizio scontro, equipaggiamento incluso. HP massimi, velocità e probabilità di critico non cambiano. Le statistiche conservano i decimali; il danno finale è arrotondato per difetto.',
      'Il Terzo e Fondatore mantengono il proprio stato. I bonus della forma si applicano automaticamente agli attacchi e alla difesa.',
      'L’animazione mette in pausa il combattimento per circa 5 secondi. Non consuma azioni, non concede turni extra e non fa avanzare le ricariche.',
    ],
  },
];

const MICHELE_BRUNO_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'leggera-brezza-amichevole', name: 'Leggera Brezza Amichevole', kind: 'initial',
    effect: 'All’inizio del turno successivo recupera il 40% del danno subito, fino al 10% degli HP massimi.',
    conditions: 'Contano gli HP realmente persi per attacchi normali nemici, dopo la difesa. Il recupero è automatico, prima di scegliere l’azione, e non consuma azioni.',
    limits: [
      'Cura pari al minore tra il 40% del danno e il 10% degli HP massimi, equipaggiamento incluso, arrotondata per difetto anche a 0 HP. Non supera gli HP massimi.',
      'Esclusi danni riflessi, danni nel tempo e costi in HP. Si consuma una volta per turno, anche con azioni aggiuntive passive; non si conserva per i turni seguenti.',
      'Non salva da un colpo letale e non resuscita. Fine dello scontro e fuga annullano il recupero in attesa.',
    ],
  },
  {
    id: 'compiti-da-svolgere', name: 'Compiti da svolgere', kind: 'initial',
    effect: 'Completati i compiti, ottiene attacco +20% e difesa +20% fino alla fine dello scontro.',
    conditions: 'Esegui tre attacchi normali: ogni attacco valido completa un compito. Il terzo conclude automaticamente la preparazione.',
    limits: [
      'Tentativi bloccati, passive e fuga non avanzano i compiti. Una sola attivazione per scontro, senza accumulo; progressi e bonus ripartono da zero a ogni scontro.',
      'Il bonus scatta dopo l’azione conclusiva, senza aumentarne retroattivamente il danno. La difesa aumenta già prima della risposta nemica.',
      'Bonus sulle statistiche di inizio scontro, equipaggiamento incluso, senza arrotondamenti intermedi. HP massimi, velocità e probabilità di critico non cambiano.',
    ],
  },
];

const STEPAN_CESARINI_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'rimpatriata', name: 'Rimpatriata', kind: 'initial',
    effect: 'Recupera il 30% degli HP massimi quando gli HP scendono strettamente sotto il 50%.',
    conditions: 'Si verifica una sola volta alla fine di ogni azione che causa danno al duo, dopo tutti i danni: attacchi nemici, autodanno della confusione e danni riflessi. Si attiva solo se entrambi i combattenti sono ancora vivi.',
    limits: [
      'Una sola attivazione per scontro. Il recupero usa gli HP massimi di inizio scontro, equipaggiamento incluso, si arrotonda per difetto e non supera il massimo.',
      'Esattamente al 50% non si attiva. Non cura fra due danni della stessa azione, non salva da danni letali e non resuscita. Vittoria e sconfitta hanno precedenza.',
      'A ogni nuovo scontro torna disponibile. Nessun turno, azione o avanzamento delle ricariche aggiuntivo.',
    ],
  },
  {
    id: 'combinazione-inaspettata', name: 'Combinazione inaspettata', kind: 'initial',
    effect: 'I primi tre attacchi infliggono +50% di danni finali, ma il duo subisce il 15% degli HP effettivamente sottratti al nemico come autodanno da confusione.',
    conditions: 'Contano i primi tre attacchi normali. Il +50% si applica dopo i critici. Prima si danneggia il nemico, poi si applica l’autodanno, anche sul colpo decisivo.',
    limits: [
      'Bonus e autodanno si arrotondano per difetto, anche a 0 HP. L’autodanno usa solo gli HP realmente sottratti: il danno oltre gli HP rimasti al nemico non conta.',
      'La difesa non riduce l’autodanno. Non può essere critico, riflesso o generare attacchi aggiuntivi. Può attivare Rimpatriata soltanto alla fine dell’azione.',
      'Cure, potenziamenti e danni riflessi non avanzano il contatore. Dopo il terzo attacco terminano sia bonus sia confusione; il quarto attacco è normale.',
      'Il contatore riparte da 0/3 a ogni scontro. In caso di doppio KO è una sconfitta, prima di qualsiasi recupero.',
    ],
  },
];

const ANTONIO_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'popolano-di-casoria', name: 'Popolano di Casoria', kind: 'initial',
    effect: 'Gli attacchi normali alternano ATK +15% e ATK +30%, applicati subito al colpo che li genera. Dopo il colpo al +30% il ciclo riparte dal +15%.',
    conditions: 'Ogni attacco normale effettivamente eseguito avanza il ciclo. Il bonus aumenta l’ATK equipaggiato prima della difesa nemica e del critico.',
    limits: [
      'Cure, potenziamenti, danni riflessi e sanguinamento non avanzano né consumano il ciclo.',
      'Con Rinforzi canini i bonus si sommano: ATK +45% sul primo attacco, +60% sul secondo. Decimali conservati; danno arrotondato come nel combattimento.',
      'Il ciclo resta invariato durante attivazione e fine dei Rinforzi. Ogni nuovo scontro riparte dal +15%.',
    ],
  },
  {
    id: 'rinforzi-canini', name: 'Rinforzi canini', kind: 'initial',
    effect: 'Sotto il 40% degli HP massimi ottiene ATK +30% per due suoi turni e Rapidità nel primo. Il primo colpo diretto applica sanguinamento per tre turni nemici: ATK avversario −10% e perdita del 5% dei suoi HP massimi dopo ogni attacco, massimo 15 HP.',
    conditions: 'Una sola volta per scontro, alla fine di un’azione che causa danno ad Antonio, dopo tutti i danni anche riflessi, soltanto se entrambi sono vivi. La soglia è strettamente sotto il 40%, equipaggiamento incluso. Il primo attacco normale durante i due turni applica sanguinamento una volta, senza rinnovi.',
    limits: [
      'Sequenza di 3 secondi con foto temporanea, aura rossa e suono canino: combattimento in pausa senza consumare azioni, turni o ricariche. Il cambio foto non recupera HP e non resuscita.',
      'Rapidità concede due azioni nel prossimo turno, massimo due. I Rinforzi durano i due turni successivi di Antonio anche se curato, e terminano dopo l’ultima azione del secondo, prima della risposta nemica. Foto e ATK tornano normali.',
      'Se Antonio non attacca durante i Rinforzi, la possibilità di applicare sanguinamento scade. Il sanguinamento già applicato continua anche dopo il ritorno alla forma normale.',
      'Il sanguinamento dura tre turni del nemico: ATK −10% senza accumulo; danno HP per difetto anche a zero, senza difesa, critici o riflessi. Dopo il terzo danno l’ATK torna normale.',
      'Ordine: attacco nemico, riflessi, sanguinamento, esito e poi eventuale attivazione. In caso di doppio KO è sconfitta. Vittoria, sconfitta e fuga cancellano gli effetti; nuovo scontro ripristina tutto.',
    ],
  },
];


const UGO_PASSIVES: readonly PassiveDescription[] = [
  {
    id: "fortuna",
    name: "Fortuna",
    kind: "stat",
    effect:
      "Statistica unica cumulabile da 0% a 100%. Influenza la slot e, soltanto durante il jackpot, le probabilità del dado.",
    conditions:
      "Parte da 0% a ogni scontro. Non aumenta i critici e non modifica né la moneta né la verifica al 50% del dominio.",
    limits: [
      "Dado in jackpot: probabilità positiva 50% + metà della Fortuna; 100% con Fortuna 100%. Le tre facce positive restano equiprobabili. Si usa la Fortuna prima del lancio.",
      "Slot: jackpot 1 + 0,49 × Fortuna %, coppia 27 + 0,23 × Fortuna %, nessuna corrispondenza 72 − 0,72 × Fortuna %. A Fortuna 100%: 50% coppia, 50% jackpot.",
    ],
  },
  {
    id: "volonta-ludopatica",
    name: "Volontà Ludopatica",
    kind: "initial",
    effect:
      "Ogni colpo diretto valido aggiunge ATK +3% cumulabile senza limite e Fortuna +3%. Se critico: Fortuna +6% e cura del 5% degli HP massimi.",
    conditions:
      "Attacchi normali diretti. I guadagni arrivano dopo il colpo; l’ATK si calcola sul valore iniziale con equipaggiamento.",
    limits: [
      "Durante il jackpot: ogni colpo ATK +12% e Fortuna +6%; se critico, Fortuna +24% e cura del 10% degli HP massimi. Gli accumuli ottenuti restano fino a fine scontro.",
      "Cure, potenziamenti, riflessi e danni nel tempo non attivano Volontà. Cure per difetto, senza superare il massimo, soltanto se entrambi sono vivi dopo tutti i danni.",
    ],
  },
  {
    id: "scommettitore-nato",
    name: "Scommettitore nato",
    kind: "initial",
    effect:
      "Prima del primo attacco del turno tira un dado. 1: ATK −10%, DEF −5%; 2: ATK +10%, DEF +5%, Fortuna +10%; 3: ATK −20%, DEF −15%; 4: ATK +20%, DEF +15%, Fortuna +15%; 5: ATK −40%, DEF −25%; 6: ATK +40%, DEF +25%, Fortuna +20%.",
    conditions:
      "Un solo lancio per turno, condiviso dalle azioni aggiuntive passive. Cure e potenziamenti non fanno tirare. Ogni faccia ha probabilità 1 su 6 fuori dal jackpot, anche nel dominio.",
    limits: [
      "Il dado moltiplica ATK e DEF già modificati da equipaggiamento e altri bonus. ATK/DEF scadono all’inizio del prossimo turno; Fortuna resta accumulata. Il 6 non garantisce un colpo critico.",
      "Due positivi anche non consecutivi concedono una verifica al 50%: fallimento torna a 0/2; successo apre automaticamente il dominio prima dell’attacco. Non si carica durante dominio, jackpot o riposo; durante coppia sì.",
    ],
  },
  {
    id: "sindrome-giocatore",
    name: "Espansione del dominio: Sindrome del giocatore sfrenato",
    kind: "automatic",
    effect:
      "All’apertura cura il 20% degli HP massimi, ATK +15%, DEF +20%. Dura il turno corrente e il successivo. Raddoppia i benefici positivi del dado, incluso quello che apre il dominio; probabilità e penalità restano invariate.",
    conditions:
      "Apertura automatica dopo la verifica riuscita al 50%. All’inizio del terzo turno termina il dominio e compare una slot a tre rulli 0–9, prima delle azioni e del dado.",
    limits: [
      "Slot senza corrispondenze: Fortuna −20% e ricarica subito da 0/2. Coppia in qualsiasi posizione: Fortuna +15%, cura 30%, ATK/DEF +20% per il turno della slot e quello successivo. Coppia e dominio possono sommarsi senza prolungare le scadenze.",
      "Qualsiasi tris è jackpot: cura 80%, ATK +80%, DEF +40%, CRIT +10% additivo; REGEN immediata del 90% degli HP persi per danni nemici diretti, riflessi o nel tempo. Esclusi costi e autodanni; nessuna cura dopo danno letale.",
      "Jackpot dura il turno della slot e il successivo. Volontà potenziata e dado influenzato dalla Fortuna. Poi un turno di riposo senza carica, quindi ripartenza da 0/2. Cure e variazioni di Fortuna della slot avvengono una sola volta.",
    ],
  },
  {
    id: "ultima-puntata",
    name: "Ultima puntata · Jolly Mitica",
    kind: "initial",
    effect:
      "Moneta equilibrata 50% Testa / 50% Croce, indipendente dalla Fortuna. Testa: costo 40% degli HP massimi prima dei benefici; se sopravvivi, cura 80% e jackpot speciale per due turni. All’inizio del terzo tuo turno, se il nemico vive, HP a zero e sconfitta irrecuperabile.",
    conditions:
      "Automatica prima del primo attacco del turno: Fortuna ≥60%, almeno due dadi negativi, una slot senza corrispondenze, HP superiori al costo del 40% massimo e nemico nella finestra finale stimata di due colpi jackpot. La stima include ATK accumulato/equipaggiato e difesa nemica, con dado neutro e senza critici; non garantisce la vittoria. Attende fuori finestra o durante un jackpot già attivo. Una volta per scontro, senza pulsanti aggiuntivi.",
    limits: [
      "Testa sostituisce gli effetti temporanei e azzera la carica; conserva ATK e Fortuna accumulati. Si attiva solo se il costo è sopravvivibile; difesa e REGEN non riducono il costo.",
      "Croce: Fortuna −40%, DEF −15% iniziale fino a fine scontro, carica a 0/2. Nessun danno HP; gli effetti attivi continuano. L’uso è consumato anche con Croce.",
      "La moneta mette in pausa per 450 ms senza consumare azioni, turni o ricariche. due attacchi nello stesso turno valgono un turno. Doppio KO è sconfitta. Nuovo scontro ripristina tutto, anche dopo fuga.",
    ],
  },
];

/** Descrizioni condivise fra banner, collezione e combattimento. Nessuna eredità tra singoli e duo. */
export function characterPassives(name: string): readonly PassiveDescription[] {
  if (name === 'Ugo e Cesarini') return UGO_PASSIVES;
  if (name === 'Antonio Marino') return ANTONIO_PASSIVES;
  if (name === 'Michele Castaldo') return MICHELE_PASSIVES;
  if (name === 'Michele e Bruno') return MICHELE_BRUNO_PASSIVES;
  if(name === 'Stepan e Cesarini') return STEPAN_CESARINI_PASSIVES;
  return Object.hasOwn(ROSTER_PASSIVES,name)?ROSTER_PASSIVES[name]:[];
}
