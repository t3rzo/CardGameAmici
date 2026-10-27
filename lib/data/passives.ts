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

/** Descrizioni consultabili: nessuna assegnazione implicita a personaggi o duo ancora da definire. */
export function characterPassives(name: string): readonly PassiveDescription[] {
  return name === 'Michele Castaldo' ? MICHELE_PASSIVES : [];
}
