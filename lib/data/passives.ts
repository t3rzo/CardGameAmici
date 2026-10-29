export interface PassiveDescription {
  id: string;
  name: string;
  kind: 'initial' | 'transformation';
  effect: string;
  conditions: string;
  limits: readonly string[];
}

const MICHELE_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'il-terzo', name: 'Il Terzo', kind: 'initial',
    effect: 'Ogni terzo attacco infligge il 33% di danni finali aggiuntivi. Il bonus si cumula con Furia e colpi critici.',
    conditions: 'Contano gli attacchi normali e quelli delle abilità offensive. Ogni attacco diretto conta una volta, anche durante Rapidità.',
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
      'Il Terzo e Fondatore mantengono il proprio stato. Scudo aumenta del 30% la difesa già trasformata.',
      'L’animazione mette in pausa il combattimento per circa 5 secondi. Non consuma azioni, non concede turni extra e non fa avanzare le ricariche.',
    ],
  },
];

const MICHELE_BRUNO_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'leggera-brezza-amichevole', name: 'Leggera Brezza Amichevole', kind: 'initial',
    effect: 'All’inizio del turno successivo recupera il 25% del danno subito, fino all’8% degli HP massimi.',
    conditions: 'Contano gli HP realmente persi per attacchi normali e abilità offensive nemiche, dopo difesa e Scudo. Il recupero è automatico, prima di scegliere l’azione, e non consuma azioni.',
    limits: [
      'Cura pari al minore tra il 25% del danno e l’8% degli HP massimi, equipaggiamento incluso, arrotondata per difetto anche a 0 HP. Non supera gli HP massimi.',
      'Esclusi danni riflessi, danni nel tempo e costi in HP. Si consuma una volta per turno, anche con Rapidità; non si conserva per i turni seguenti.',
      'Non salva da un colpo letale e non resuscita. Fine dello scontro e fuga annullano il recupero in attesa.',
    ],
  },
  {
    id: 'compiti-da-svolgere', name: 'Compiti da svolgere', kind: 'initial',
    effect: 'Completati i compiti, ottiene attacco +20% e difesa +20% fino alla fine dello scontro.',
    conditions: 'Esegui un attacco normale e due utilizzi di abilità attive, in qualsiasi ordine. Puoi usare due volte la stessa abilità rispettando la ricarica. Furia conta solo come abilità; cure e potenziamenti contano se eseguiti, anche senza beneficio effettivo.',
    limits: [
      'Tentativi bloccati, passive e fuga non avanzano i compiti. Una sola attivazione per scontro, senza accumulo; progressi e bonus ripartono da zero a ogni scontro.',
      'Il bonus scatta dopo l’azione conclusiva, senza aumentarne retroattivamente il danno. La difesa aumenta già prima della risposta nemica; Scudo moltiplica la difesa potenziata.',
      'Bonus sulle statistiche di inizio scontro, equipaggiamento incluso, senza arrotondamenti intermedi. HP massimi, velocità e probabilità di critico non cambiano.',
    ],
  },
];

const STEPAN_CESARINI_PASSIVES: readonly PassiveDescription[] = [
  {
    id: 'rimpatriata', name: 'Rimpatriata', kind: 'initial',
    effect: 'Recupera il 20% degli HP massimi quando gli HP scendono strettamente sotto il 50%.',
    conditions: 'Si verifica una sola volta alla fine di ogni azione che causa danno al duo, dopo tutti i danni: attacchi nemici, autodanno della confusione e danni riflessi. Si attiva solo se entrambi i combattenti sono ancora vivi.',
    limits: [
      'Una sola attivazione per scontro. Il recupero usa gli HP massimi di inizio scontro, equipaggiamento incluso, si arrotonda per difetto e non supera il massimo.',
      'Esattamente al 50% non si attiva. Non cura fra due danni della stessa azione, non salva da danni letali e non resuscita. Vittoria e sconfitta hanno precedenza.',
      'A ogni nuovo scontro torna disponibile. Nessun turno, azione o avanzamento delle ricariche aggiuntivo.',
    ],
  },
  {
    id: 'combinazione-inaspettata', name: 'Combinazione inaspettata', kind: 'initial',
    effect: 'I primi tre attacchi infliggono +30% di danni finali, ma il duo subisce il 15% degli HP effettivamente sottratti al nemico come autodanno da confusione.',
    conditions: 'Contano attacchi normali e abilità offensive, anche non consecutivi e durante Rapidità. Il +30% si applica dopo Furia e critici. Prima si danneggia il nemico, poi si applica l’autodanno, anche sul colpo decisivo.',
    limits: [
      'Bonus e autodanno si arrotondano per difetto, anche a 0 HP. L’autodanno usa solo gli HP realmente sottratti: il danno oltre gli HP rimasti al nemico non conta.',
      'Difesa e Scudo non riducono l’autodanno. Non può essere critico, riflesso o generare attacchi aggiuntivi. Può attivare Rimpatriata soltanto alla fine dell’azione.',
      'Cure, potenziamenti e danni riflessi non avanzano il contatore. Dopo il terzo attacco terminano sia bonus sia confusione; il quarto attacco è normale.',
      'Il contatore riparte da 0/3 a ogni scontro. In caso di doppio KO è una sconfitta, prima di qualsiasi recupero.',
    ],
  },
];

/** Descrizioni condivise fra banner, collezione e combattimento. Nessuna eredità tra singoli e duo. */
export function characterPassives(name: string): readonly PassiveDescription[] {
  if (name === 'Michele Castaldo') return MICHELE_PASSIVES;
  if (name === 'Michele e Bruno') return MICHELE_BRUNO_PASSIVES;
  return name === 'Stepan e Cesarini' ? STEPAN_CESARINI_PASSIVES : [];
}
