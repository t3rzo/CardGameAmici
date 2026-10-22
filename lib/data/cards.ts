import type { Rarity } from '../rarity';
import { genStats, type Stats } from '../game/stats';

export interface Card {
  name: string;
  desc: string;
  rarity: Rarity;
  extraGif?: string;
  stats: Stats;
}

type CardSeed = Omit<Card, 'stats'>;

const BASE_CARDS: CardSeed[] = [
  { name: 'Antonio e Bruno (VARIANT)', desc: '(SPECIALE VARIANT) Un duo che emana una brezza incredibile!', rarity: 'leggendario' },
  { name: 'Antonio e Cesarini', desc: 'Un duo generalmente di destra!', rarity: 'leggendario' },
  { name: 'Antonio Marino', desc: 'ANDUNIU', rarity: 'non-comune' },
  { name: 'Antonio e Bruno', desc: 'Un duo che emana una brezza incredibile!', rarity: 'raro' },
  {
    name: 'Antonio e Stepan',
    desc: "Uniti da origini ucraine e rumene, Antonio e Stepan fondono forza e astuzia in un'alleanza indissolubile. Il loro legame è sigillato da una frase diventata leggenda — \"Ita fasc comporta bini\" — eco dell'amico Matteo Iazzetta. Insieme avanzano come un solo corpo per opporsi all'ascesa di Francesco Orciuoli, trasformando la diversità in potere assoluto.",
    extraGif: '/gif/matteo.gif',
    rarity: 'mitico',
  },
  { name: 'Marco e Antonio', desc: 'Un duo che ricorda Rocky e Apollo Creed!', rarity: 'leggendario' },
  { name: 'Marco e Cesarini', desc: 'Chi dei due sarà il killer...', rarity: 'epico' },
  { name: 'Marco e Stepan', desc: 'UNA FUSIONE!!!', rarity: 'raro' },
  { name: 'Marco e Bruno', desc: 'Un abbinamento interessante...', rarity: 'non-comune' },
  { name: 'Marco Manna', desc: 'MURCIA', rarity: 'raro' },
  { name: 'Michele Castaldo', desc: 'MIKE', rarity: 'comune' },
  { name: 'Michele e Antonio', desc: 'Un duo che gasa!', rarity: 'non-comune' },
  { name: 'Michele e Bruno', desc: 'Che duo di merda!', rarity: 'comune' },
  { name: 'Michele e Marco', desc: 'Un duo di scoppiati farmer!', rarity: 'epico' },
  {
    name: 'Michele e Stepan',
    desc: "Eredi della stirpe dei Cantini, custodi di una dimora a 11 m e 55 dove la realtà si piega. Con la loro Pasta e Piselli hanno il potere di abbattere le mura dell anima.",
    extraGif: '/gif/casa11m55.gif',
    rarity: 'mitico',
  },
  { name: 'Michele e Ugo', desc: 'Un duo che ancora litiga su brawlhalla!', rarity: 'raro' },
  { name: 'Stepan Maksyimiv', desc: 'STEEEEPAAAAN', rarity: 'epico' },
  {
    name: 'Ugo e Cesarini',
    desc: 'Hakari non ha mai imparato la tecnica maledetta inversa... JACKPOT!',
    extraGif: '/gif/hakari.gif',
    rarity: 'mitico',
  },
  {
    name: 'Umberto Cesarini',
    desc: 'Un Dio del Conflitto generato da un soffio celeste, egli è il Tekken GOD...',
    extraGif: '/gif/eldenring.gif',
    rarity: 'mitico',
  },
  {
    name: 'Bruno Silvati',
    desc: "Immobile come un antico custode, il Pinguino osserva il mondo con calma eterna. Si dice che gli sia morto il cazzo: non per debolezza, ma per scelta, avendo eletto l'indifferenza a via suprema. Un po' impallato solo in apparenza: in realtà è già avanti. Non corre, non attacca. Aspetta. E vince.",
    extraGif: '/gif/bruno.gif',
    rarity: 'mitico',
  },
  {
    name: 'Il Trio Tarallo',
    desc: "L'Allineamento Astrale Proibito. Michele, Antonio e Marco si uniscono: la realtà stessa si incrina. Sono le tre colonne che sorreggono l'universo del Cazzeggio Supremo.",
    rarity: 'segreto',
  },
  {
    name: 'Michele e Cesarini',
    desc: 'SYSTEM OVERRIDE...// KERNEL PANIC // Hey V... siamo un glitch nella rete neurale di Night City. Non puoi cancellarci, il codice è nostro ora.',
    rarity: 'segreto',
  },
  {
    name: 'Bruno e Stepan',
    desc: "Il Pinguino impallato e l'Ucraino senza cittadinanza uniscono le forze sotto il ferro e il sudore. Uno avanza con calma glaciale, l'altro spinge oltre ogni limite imposto al mondo. Insieme trasformano lo sforzo in progresso: non per vincere oggi, ma per arrivare più lontano di tutti.",
    rarity: 'esotico',
  },
  {
    name: 'Ugo Verola',
    desc: 'Il Farmer definitivo (Marzò). Mentre tu dormi, lui grinda; mentre tu mangi, lui scala le classifiche di Anime Eternal.',
    rarity: 'leggendario',
  },
  { name: 'Stepan e Cesarini', desc: 'Io non li ho mai visti insieme...', rarity: 'comune' },
];

/** Sostituisce assets/data/custom_cards.json (Vercel non permette di scrivere file a runtime). Stesso schema, senza stats. */
export const CUSTOM_CARDS: CardSeed[] = [];

const byName = new Map<string, Card>();
for (const seed of [...BASE_CARDS, ...CUSTOM_CARDS]) {
  byName.set(seed.name, { ...seed, stats: genStats(seed.name, seed.rarity) });
}

export const CARDS: readonly Card[] = [...byName.values()];

export function findCard(name: string): Card | undefined {
  const q = name.trim().toLowerCase();
  return CARDS.find((c) => c.name.toLowerCase() === q);
}

/** Ricerca per nome esatto (per i dati salvati). `findCard` ignora maiuscole e spazi e serve alla ricerca dell'utente. */
export function cardByName(name: string): Card | undefined {
  return byName.get(name);
}
