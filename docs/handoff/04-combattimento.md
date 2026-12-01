# 04 · Combattimento

## Regola generale

Ogni carta è un combattente con quattro statistiche:

| Statistica | Uso |
|---|---|
| **ATK** (`attack`) | Danno base |
| **HP** (`health`) | Vita: in battaglia vale `health × 5` |
| **DEF** (`defense`) | Riduce il danno subito |
| **SPD** (`speed`) | Decide solo chi fa la prima mossa |

L'equipaggiamento modifica ATK, HP, DEF, SPD e, per alcuni oggetti, la
probabilità di critico. I bonus sono applicati prima del combattimento; i
moltiplicatori delle passive si applicano dopo.

## Danno

Formula esatta (`lib/game/battle.ts`):

```text
danno = max(3, floor((ATK − DEF × 0,6) × moltiplicatore_critico))
```

- Il critico base è **10%**; ogni oggetto può aggiungere punti percentuali.
- Il critico moltiplica per **1,5**.
- Il danno minimo è **3**.
- I bonus finali delle passive (per esempio +33% di Michele, +50% di Stepan)
  vengono applicati **dopo** il critico e arrotondati per difetto.
- La difesa non riduce mai il danno sotto 3.

Il nemico usa la stessa formula, con il proprio ATK, la DEF del giocatore e un
critico base del 10%. La stima mostrata nell'interfaccia include il critico
possibile.

## Iniziativa e turni

1. All'avvio, se `SPD giocatore >= SPD nemico`, parte il giocatore; altrimenti
   parte il nemico.
2. Dopo la prima mossa i turni si alternano: giocatore → nemico → giocatore.
3. Nel turno del giocatore si può **Attaccare** o **Tentare la fuga**. Nelle
   carte passive-only non esiste il pulsante abilità.
4. La **Rapidità** può concedere due azioni nello stesso turno. Le due azioni
   contano come un solo turno per le scadenze delle passive.
5. La **fuga** riesce con il 60%. Se fallisce, il nemico risponde subito. La
   fuga riuscita non dà premi e non avanza le task.

La velocità non modifica il numero di azioni, il danno o la probabilità di
critico: decide soltanto l'iniziativa iniziale.

## Cosa fa il giocatore

| Comando | Effetto |
|---|---|
| **Attacca** | Attacco normale; attiva le passive collegate ai colpi |
| **Tenta la fuga** | 60% di uscita; 40% di risposta nemica |
| **Termina la prova** | Solo nella zona di prova; chiude senza premi |
| **Cambia zona** | Ricarica l'incontro con la zona scelta |
| **Carta da provare** | Solo nella prova; cambia la carta |

Non ci sono pozioni usabili, oggetti di cura, Guardia, Finta o comandi a tempo.
Le pozioni vengono raccolte e salvate, ma non hanno ancora un consumo in
combattimento.

## Passive: come funzionano

Tutte le 25 carte hanno passive automatiche. Le regole complete, con effetti,
condizioni e limiti, sono in [03 · Le 25 carte](03-carte.md). Qui c'è il modello
comune.

### Kit speciali

| Carta | Passive | Idea |
|---|---|---|
| **Michele Castaldo** | Il Terzo, Fondatore, Risveglio | Ogni terzo colpo +33%; sopravvive a un colpo letale; sotto il 33% si trasforma, cura e potenzia |
| **Michele e Bruno** | Leggera Brezza Amichevole, Compiti da svolgere | Cura differita del 40% del danno subito; dopo 3 attacchi +20% ATK/DEF |
| **Stepan e Cesarini** | Rimpatriata, Combinazione inaspettata | Cura sotto il 50%; primi 3 colpi +50% ma 15% di autodanno |
| **Antonio Marino** | Popolano di Casoria, Rinforzi canini | Alterna +15%/+30% ATK; sotto il 40% attiva cane, Rapidità e sanguinamento |
| **Ugo e Cesarini** | Fortuna, Volontà Ludopatica, Scommettitore nato, Dominio, Ultima | Dado, slot, dominio e jackpot: la carta più complessa del catalogo |

### Kit del roster

Le altre 20 carte usano sei regole condivise, sempre automatiche:

| Regola | Effetto |
|---|---|
| `strike` | Danni finali +X% ogni N attacchi, oppure sui primi N, oppure sotto una soglia di HP nemici |
| `growth` | ATK +X% per carica, fino a N cariche |
| `drain` | Recupera X% degli HP realmente sottratti, con cap sugli HP massimi |
| `ward` | Riduce del X% il danno della risposta nemica indicata |
| `heal` | Cura X% degli HP massimi una volta, sotto una soglia |
| `reflect` | Riflette X% degli HP persi, con cap |

I contatori partono da zero a ogni scontro e non si ereditano tra carte o duo.
Il ward cumulabile è limitato all'80% di riduzione totale. Le cure non
resuscitano e non superano gli HP massimi. I riflessi non possono essere
critici, non generano altri riflessi e non avanzano i contatori.

### Ordine osservabile di un'azione

1. Calcolo del danno base e del critico.
2. Applicazione dei bonus finali della carta (Michele, Stepan, strike del roster).
3. Sottrazione degli HP nemici, con clamp a zero.
4. Autodanno o sanguinamento collegati all'attacco.
5. Risposta nemica: ward, scudo/trappola, riflessi, cure, Fondatore.
6. Verifica dell'esito: vittoria, sconfitta o continuazione.
7. Attivazione delle trasformazioni (Michele, Antonio) e apertura del turno
   successivo.

L'ordine esatto è nei resolver puri:

- `lib/game/michele-passives.ts`
- `lib/game/michele-bruno-passives.ts`
- `lib/game/stepan-cesarini-passives.ts`
- `lib/game/antonio-passives.ts`
- `lib/game/ugo-cesarini-passives.ts`
- `lib/game/roster-passives.ts`

## Michele Castaldo

- **Il Terzo:** il terzo attacco normale infligge +33% di danni finali. Il
  contatore riparte dopo il colpo potenziato. Cure, buff e riflessi non lo
  avanzano.
- **Fondatore:** il primo colpo letale lascia 1 HP, una volta per scontro.
  Interviene prima della trasformazione.
- **Risveglio:** dopo un attacco subito, se gli HP sono strettamente sotto il
  33% e entrambi sono vivi, si trasforma: cura il 63% degli HP massimi, ATK +66%,
  DEF +33% fino alla fine. L'animazione dura circa 5 secondi e mette in pausa il
  combattimento senza consumare turni.

## Michele e Bruno

- **Leggera Brezza Amichevole:** all'inizio del turno successivo cura il minore
  tra il 40% del danno subito e il 10% degli HP massimi. Conta solo il danno
  diretto nemico dopo la difesa; esclude riflessi, danni nel tempo e costi.
- **Compiti da svolgere:** tre attacchi normali danno ATK +20% e DEF +20% fino
  alla fine. Il bonus scatta dopo il terzo attacco, senza aumentarne il danno.

## Stepan e Cesarini

- **Rimpatriata:** sotto il 50% degli HP, una volta, cura il 30% degli HP
  massimi. Si verifica dopo tutti i danni dell'azione; a esattamente 50% non
  scatta.
- **Combinazione inaspettata:** i primi tre attacchi fanno +50%, ma il duo
  subisce il 15% degli HP realmente sottratti al nemico come autodanno. Può
  attivare Rimpatriata solo alla fine dell'azione. Dopo il terzo colpo torna
  tutto normale.

## Antonio Marino

- **Popolano di Casoria:** gli attacchi alternano ATK +15% e ATK +30%, applicati
  subito al colpo. Con i Rinforzi si sommano: +45% e +60%.
- **Rinforzi canini:** sotto il 40% degli HP, una volta, Antonio ottiene ATK +30%
  per due turni e Rapidità nel primo. Il primo colpo diretto applica
  sanguinamento per tre turni nemici: ATK avversario −10% e 5% degli HP massimi
  persi dopo ogni attacco, massimo 15 HP. La sequenza dura 3 secondi e mette in
  pausa il combattimento.

## Ugo e Cesarini

La carta più articolata. I numeri completi sono in [03 · Le 25 carte](03-carte.md);
qui la struttura:

- **Fortuna** parte da 0% e sale con i colpi. Influenza la slot e, durante il
  jackpot, il dado. Non aumenta i critici.
- **Volontà Ludopatica:** ogni colpo diretto dà ATK +3% e Fortuna +3%; se
  critico, Fortuna +6% e cura del 5% degli HP massimi.
- **Scommettitore nato:** un dado per turno. Le facce positive possono aprire il
  dominio dopo due risultati positivi e una verifica al 50%.
- **Dominio:** cura 20%, ATK +15%, DEF +20% per due turni, raddoppia i benefici
  positivi del dado. All'inizio del terzo turno parte la slot.
- **Slot:** nessuna corrispondenza = Fortuna −20%; coppia = Fortuna +15%, cura
  30%, ATK/DEF +20%; tris = jackpot: cura 80%, ATK +80%, DEF +40%, CRIT +10,
  REGEN del 90% dei danni subiti.
- **Ultima puntata:** moneta 50/50. Testa costa il 40% degli HP massimi, cura
  80% e apre un jackpot speciale; al terzo turno si perde. Croce dà Fortuna −40%
  e DEF −15% fino alla fine. Si attiva solo nelle condizioni dichiarate e non ha
  pulsanti.

## Nemici e boss

- Ogni zona ha un pool di nemici normali e un boss.
- Il boss appare con probabilità **5%** a ogni nuovo incontro, indipendentemente
  dagli incontri precedenti.
- Il boss non è garantito dopo 20 scontri: ogni incontro è indipendente.
- Alcune zone hanno statistiche dedicate per gli stessi nemici
  (`ENEMY_ZONE_STATS`): Cesarini Shadow e Stepan il Guerriero sul Lungomare,
  Bruno e Umberto sul Trono, Matteo in Città.
- I nemici non hanno passive proprie: usano attacco normale e critico.

## Ricompense e sconfitta

Vittoria:

```text
XP  = floor(xpDrop nemico × moltiplicatore zona) + bonus boss
FF  = floor(random(ffMin..ffMax) × moltiplicatore zona) + bonus boss
```

- Pozione: 30% di probabilità.
- Equipaggiamento: probabilità della zona (12–60% a seconda di zona e boss),
  con rarità pesate.
- La vittoria può far salire **un solo livello** per volta. L'eccesso resta
  negli XP correnti.

Sconfitta:

- Perdi il **10% degli XP correnti**, arrotondato per difetto. Il livello non
  scende.
- Un doppio KO è sempre **sconfitta**, prima di qualsiasi cura o riflesso.

La prova non dà XP, Fragment, pozioni, equipaggiamento né progresso nelle task.

## Arena Godot

L'arena 2D è una presentazione opzionale, non un secondo motore di regole:

- è attiva solo per 4 carte (`Ugo e Cesarini`, `Michele Castaldo`,
  `Antonio Marino`, `Michele e Bruno`), 2 nemici (`Matteo Iazzetta`,
  `Mario Postongino`) e 2 zone (`foresta`, `città`);
- il resolver React resta l'unica autorità su danni, RNG, HP e ricompense;
- il ponte invia snapshot con `protocol: 1`, `session`, `revision` e i cue di
  presentazione;
- se il runtime non risponde, la vista React resta il fallback.

Vedi [08 · Architettura](08-architettura.md) per il protocollo.

## Casi limite da conoscere

| Caso | Regola |
|---|---|
| Doppio KO | Sconfitta |
| Fuga riuscita | Nessun premio, nessuna task, si torna alle evocazioni |
| Fuga fallita | Il nemico risponde |
| Rapidità | Due azioni, un solo turno per le scadenze |
| Trasformazione | Pausa, non consuma turni o ricariche |
| Cura a 0 HP | Non avviene; nessuna resurrezione |
| Danno oltre gli HP | Il nemico scende a 0; l'eccesso non conta per drain/autodanno |
| Riflesso letale | Se il difensore muore, non riflette |
| Boss | 5% per incontro, non pity |
| Prova | Nessuna conseguenza sul salvataggio |
| Skill attive | Codice legacy, disattivato per tutte le 25 carte |

## Dove guardare nel codice

| File | Responsabilità |
|---|---|
| `lib/game/battle.ts` | Statistiche, danno, iniziativa, zone, vittoria, sconfitta |
| `lib/game/player-actions.ts` | Fine azione e passaggio al nemico |
| `lib/game/*-passives.ts` | Resolver delle passive speciali |
| `lib/game/roster-passives.ts` | Resolver delle 20 carte roster |
| `lib/game/battle-rewards.ts` | Drop equipaggiamento e rarità |
| `components/Battle.tsx` | Orchestrazione UI, timer, cue, trasformazioni |
| `lib/godot-battle.ts` | Snapshot e protocollo arena |
