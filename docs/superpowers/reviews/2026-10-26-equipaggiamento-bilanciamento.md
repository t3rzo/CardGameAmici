# Equipaggiamento e bilanciamento — diagnosi e proposta

Data: 2026-10-26. Documento di diagnosi iniziale: proposta successivamente approvata dall'utente, con richiesta di preparare il piano ed eseguire fix e bilanciamento. [Esito verificato](2026-10-26-equipaggiamento-bilanciamento-esito.md).
Base esaminata: `origin/main` locale `fc84cf1`; checkout Desktop a `c713fc6` con modifiche altrui preservate.
Aggiornamento remoto non verificato: `git ls-remote` non risolve github.com nell'ambiente corrente.
Lavoro isolato: branch `work/bilanciamento-equipaggiamento`.

## Risultato richiesto

Gli equipaggiamenti posseduti e assegnati devono influire davvero sulla carta e sul combattimento; rarità, oggetti e nemici devono offrire una progressione impegnativa ma accessibile. Accettazione: valori mostrati coerenti con quelli usati, prove prima/dopo del bug, misure per singola carta e zona, nessuna modifica ai salvataggi reali.

## Diagnosi verificata

- `lib/game/battle.ts:playerBattleStats` riceve soltanto `Card`: ignora inventario e assegnazioni. Il massimo HP è la vita base per cinque.
- `components/Battle.tsx` passa soltanto la carta a quella funzione. `calcDamage` usa un critico fisso al 10%, anche quando gli oggetti dichiarano bonus critici.
- `components/CardDetail.tsx` mostra e somma direttamente `card.stats`: equipaggiare non cambia i valori visibili.
- `lib/game/state.ts:saveView` risolve già gli oggetti dal catalogo corrente: il problema non richiede riscrivere vecchi oggetti nei salvataggi.
- Nel codice più recente `getEquipmentOwnership` distingue assegnazioni `usable` e `pending`: il calcolo futuro dovrà usare questa validazione, senza riattivare oggetti non posseduti o sovra-assegnati.
- Livello del giocatore e livello mostrato della carta non entrano nel calcolo della forza. La velocità decide soltanto chi inizia. Aumentarli nominalmente non risolverebbe il bilanciamento attuale.
- Stepan boss Torre ha ATK45/HP280/DEF20; Umberto normale ATK55/HP400/DEF30. Anche questa progressione va corretta nel lotto di bilanciamento.

### Riproduzione in memoria

Fixture: Il Trio Tarallo posseduto, tre oggetti presenti nell'inventario e assegnati ai rispettivi slot: Glitch Blade, Sudario del Vuoto, CD-ROM dell'Arcobaleno.
`saveView` restituisce correttamente tutti e tre gli oggetti con i bonus aggiornati del catalogo.

| Valore | Senza oggetti | Con gli oggetti, oggi | Bonus catalogo ignorato |
|---|---:|---:|---:|
| Attacco | 95 | 95 | +80 |
| HP combattimento | 475 | 475 | +60, unità da approvare |
| Difesa | 95 | 95 | +35 |
| Velocità | 97 | 97 | +21 |
| Probabilità critica | 10% | 10% | +55 punti percentuali |

La funzione accetta solo la carta: il secondo argomento usato nella prova JavaScript viene ignorato. La prova dimostra il collegamento mancante; non costituisce un test superato di un fix.

### Misura della difficoltà attuale

150.000 duelli: 25 carte × 6 nemici × 1.000 ripetizioni. RNG LCG con seed26102026, iniziativa e `calcDamage` reali, alternanza degli attacchi, HP pieni a ogni incontro, nessuna abilità/pozione/equipaggiamento. Le formule e i cataloghi coinvolti sono identici fra Desktop e `fc84cf1` (diff mirato vuoto). Queste sono simulazioni degli attacchi base, non prove del componente React o certificazione della difficoltà finale con abilità.

| Rarità | Mario | Matteo | Cesarini Shadow | Bruno | Stepan | Umberto |
|---|---:|---:|---:|---:|---:|---:|
| Comune | 100% | 65,2% | 0% | 0% | 0% | 0% |
| Non comune | 100% | 100% | 100% | 100% | 0% | 0% |
| Raro | 100% | 100% | 100% | 100% | 100% | 37,8% |
| Epico e superiori | 100% | 100% | 100% | 100% | 100% | 100% |

Le due segrete subiscono appena3 danni da un attacco non critico di Umberto: DEF95/96 annulla quasi completamente ATK55 nella formula `attack - defense * 0.6`. Gli equipaggiamenti attivati senza ritarare il resto aumenterebbero ulteriormente questo divario. Le percentuali aggregate richiedono analisi per singola carta nella taratura successiva.

## Proposta consigliata, da approvare

Procedere in due lotti sequenziali: prima riparare il calcolo con gli oggetti attuali e misurarne l'effetto; poi tarare carte, oggetti e nemici insieme sulla base effettiva corretta. Ritarare soltanto i nemici lascerebbe i bonus scollegati; ritarare soltanto le carte ignorerebbe la forza degli oggetti. Evitare nemici che si adeguano automaticamente alla carta, perché cancellerebbero il vantaggio delle rarità.

### Lotto 1 — bonus reali e coerenti

- Un calcolo derivato comune per dettaglio e combattimento, risolvendo i bonus dal catalogo e usando soltanto assegnazioni `usable`. Oggetti in inventario ma non equipaggiati non danno bonus.
- ATK/DEF/SPD: somma dei bonus dei tre slot, inclusi malus; minimi rispettivamente1/0/0. HP proposti: `vita base × 5 + bonus HP`, minimo1. Quindi `HP+60` significa60 HP effettivi, non300. Mostrare chiaramente vita base e HP effettivi senza cambiare il significato dei vecchi dati.
- Critico proposto: `10% + somma bonus critico`, limitato fra0% e100%. Il critico garantito esistente resta un singolo critico ×1,5, senza doppia moltiplicazione. Nessun bonus del giocatore applicato al nemico.
- Esempio atteso con il catalogo attuale: Trio con i tre oggetti sopra → ATK175/HP535/DEF130/SPD118/CRIT65%. Sono risultati del fix proposto, non i valori finali del bilanciamento.
- Valori del combattente fissati all'inizio dello scontro: gli aggiornamenti dei premi non ricalcolano HP e statistiche a metà combattimento. Un nuovo incontro rilegge il salvataggio.
- Riferimenti storici e sconosciuti conservati; nessuna migrazione, cancellazione, assegnazione gratuita o modifica alle copie possedute.

### Lotto 2 — progressione per rarità e zona

- Direzione proposta: comuni/non comuni utilizzabili nella Foresta; rare adatte alla Città; epiche/leggendarie ben equipaggiate adatte alla Torre. Esotiche/mitiche/segrete restano progressivamente migliori, con boss che richiedono comunque più azioni e scelte utili. Sono riferimenti di taratura, non nuovi blocchi di accesso per rarità.
- Budget complessivo crescente per rarità, con specializzazioni fra attacco, difesa, vita e velocità; gli oggetti completano una carta anziché renderla praticamente invulnerabile. Evitare di rendere tutte le statistiche identiche fra carte della stessa rarità.
- Ritarare danno/difesa e valori dei nemici solo quanto necessario a eliminare sia i combattimenti gratuiti sia i muri inevitabili per le carte previste nella zona. I boss devono risultare più impegnativi dei normali della propria zona.
- Obiettivi iniziali proposti per il gruppo di carte/equipaggiamenti di riferimento: vittorie80–95% sui normali e60–75% sui boss con una politica di abilità dichiarata e senza consumabili. Registrare durata e HP residui, non solo vittorie. Verificare separatamente carte superiori, set massimi, nessun equipaggiamento e uso delle pozioni; non imporre le stesse percentuali a ogni rarità in tutte le zone.
- Prima dell'applicazione, presentare la tabella dei valori candidati e i risultati per singola carta, inclusi gli estremi. Le percentuali sopra sono obiettivi da validare, non risultati già ottenuti.
- Frequenza boss, accessi alle zone, probabilità delle evocazioni, ritrovamenti, Fragment, XP, livelli, abilità e salvataggi restano fuori dalla ritaratura, salvo nuova necessità esplicitamente discussa. Niente nuovi sistemi di crescita.

## File strettamente coinvolti

Lotto1: `lib/game/equipment.ts`, `lib/game/battle.ts`, integrazione con `lib/game/equipment-ownership.ts`, `components/CardDetail.tsx`, `components/Battle.tsx`, test delle statistiche/equipaggiamento e memoria Gameplay. `lib/data/equipment.ts` solo per aggiornare il commento del critico se applicabile.
Lotto2: generatore `lib/game/stats.ts`, intervalli `lib/rarity.ts`, cataloghi `lib/data/equipment.ts` e `lib/data/enemies.ts`, eventuale sola formula del danno in `lib/game/battle.ts`, test e rapporto di simulazione. Nessuna dipendenza nuova.

## Verifiche eseguite e prossime

- Baseline sulla base isolatafc84cf1:16/16 test superati, nei cinque file `stats`, `card-stats`, `equipment-stats`, `battle-stats`, `enemy-stats`.
- Comando: `node --import /Users/afppar017/Desktop/cardgame/node_modules/tsx/dist/loader.mjs --test tests/stats.test.ts tests/card-stats.test.ts tests/equipment-stats.test.ts tests/battle-stats.test.ts tests/enemy-stats.test.ts`.
- I test attuali verificano soprattutto compatibilità con i vecchi valori: passano pur in presenza del bug. Serviranno regressioni che falliscano prima del fix e passino dopo.
- Da eseguire dopo approvazione: test equipaggiamento valido/pending, vecchi riferimenti, inventario non equipaggiato, malus, HP/critico, attacco normale/abilità/critico garantito; dettaglio e combattimento reali con store in memoria; typecheck. Suite e build una volta sul risultato da integrare.
- Nessun salvataggio reale letto o modificato. Nessuna modifica applicativa, commit, merge, push o deploy. Proposta da approvare prima del piano esecutivo Superpowers.
