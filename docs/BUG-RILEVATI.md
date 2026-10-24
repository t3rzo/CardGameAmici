# Bug rilevati e stato delle verifiche

Aggiornato il **2026-10-24**, sulla base Risonanza pubblicata `cf2bffb`, con la successiva correzione A3 descritta in [A3-AUDIO.md](A3-AUDIO.md). Questo registro raccoglie i problemi incontrati e ricontrollati durante il lavoro; non è un nuovo audit completo del sito. La pubblicazione del restyling non corregge automaticamente questi difetti.

Gli ID A/B rimandano al report storico [AUDIT-BUG.md](AUDIT-BUG.md). Le sue vecchie etichette non dimostrano lo stato attuale. Qui distinguo **confermato nel codice**, **osservato nel browser QA**, **rischio residuo**, **da verificare** e **già corretto/superato**. L’ultima suite completa passa con 188 test: questo verifica i casi coperti, non l’assenza di tutti i bug elencati.

## 1. Problemi attuali confermati

### B5 — Il pulsante di stato può cancellare una carta e i suoi progressi

- **Impatto:** un clic su “✓ Nella Collezione” rimuove la carta con livello e XP. Aggiungerla di nuovo la ricrea a livello 1 e XP 0.
- **Verifica:** confermato nel codice: [CardDetail](../components/CardDetail.tsx) chiama direttamente `game.toggleCard`; [state.toggleCard](../lib/game/state.ts) elimina l’entry o la ricrea. Non c’è conferma nell’interfaccia.
- **Riproduzione:** solo con un salvataggio QA recuperabile, aprire una carta posseduta e premere il pulsante. Non provato sui dati dell’utente.
- **Intervento proposto:** separare stato e azione, confermare la rimozione e definire una strategia di recupero. **Priorità alta per la protezione dei progressi.**

### B4 — Carte ed equipaggiamento ottenibili gratis dal catalogo

- **Impatto:** il percorso gacha può essere aggirato; il selettore equipaggiamento offre l’intero catalogo degli oggetti senza verificare l’inventario.
- **Verifica:** confermato nel codice: `CardDetail` → `toggleCard` aggiunge senza spendere Fragment; [EquipModal](../components/EquipModal.tsx) filtra `EQUIPMENT` solo per slot; `CardDetail.equip` scrive l’oggetto scelto senza controllo del possesso.
- **Intervento proposto:** decidere se sono funzioni di sviluppo o regole volute; poi applicare controlli coerenti nel livello dati, non solo nei pulsanti. **Priorità alta, con decisione di gioco richiesta.**

### B6 — Quattro abilità su sei non applicano il loro effetto

- **Impatto:** Scudo, Rapidità, Colpo Critico e Trappola consumano il turno e avviano la ricarica, ma non danno il vantaggio previsto dai dati.
- **Verifica:** confermato in [Battle.useSkill](../components/Battle.tsx) e [skills](../lib/data/skills.ts); implementati solo `multiplier` e `healPct`. Il nuovo test di presentazione verifica che le quattro abilità non siano descritte come operative; il browser QA ne mostra l’avviso.
- **Stato Risonanza:** difetto reso esplicito, **non corretto nel motore**. Il comportamento è stato preservato.
- **Intervento proposto:** implementare e testare un effetto per volta, definendo durata, consumo e interazione con i turni. **Priorità media/alta per la giocabilità.**

### B9 — Le zone richiedono un livello nel testo, ma restano tutte accessibili

- **Impatto:** un giocatore di livello 1 può entrare in Città o Torre tramite selettore o URL.
- **Verifica:** osservato nel browser QA con la Città e confermato nel codice: `Battle` sceglie la zona per ID e mostra `ZONES.map(...)`; non verifica il livello del giocatore. `availableZones` è usata per la zona successiva, non per l’accesso iniziale.
- **Intervento proposto:** confermare la regola di sblocco e validarla anche quando si apre direttamente un indirizzo. **Priorità media.**

### B7 — La Torre usa il pool di nemici di ripiego

- **Impatto:** può apparire un nemico iniziale con un’etichetta di livello più alta ma le statistiche originarie.
- **Verifica:** [zones](../lib/data/zones.ts) usa “Bruno Silvati” e “Umberto Cesarini”; [enemies](../lib/data/enemies.ts) definisce “Bruno il Pinguino” e “Umberto il Dio”. `pickEnemy` non trova corrispondenze e ripiega su tutti i nemici; alza `lvl`, non le statistiche. Il test esistente verifica questo comportamento.
- **Intervento proposto:** allineare gli identificatori dei pool; l’eventuale crescita delle statistiche è una decisione distinta. **Priorità media.**

### B10 — Equipaggiamento e pozioni non sono integrati nello scontro

- **Impatto:** equipaggiare un oggetto non cambia i valori usati dal combattimento; le pozioni ottenute non hanno un comando d’uso nell’arena.
- **Verifica:** confermato nel codice: [playerBattleStats](../lib/game/battle.ts) legge le statistiche della carta, senza equipaggiamento; `Battle` offre attacco, abilità e fuga, senza consumo delle pozioni.
- **Intervento proposto:** definire e testare il calcolo dei bonus e, separatamente, il costo in turni dell’uso di una pozione. **Priorità media; nuove regole da concordare.**

### B11 — I task giornalieri mostrano premi senza una procedura di completamento

- **Impatto:** le attività nel pannello non avanzano con le normali azioni e i premi mostrati non vengono assegnati.
- **Verifica:** confermato dalla ricerca mirata nei componenti e in `lib`: [RisonanzaPanels](../components/redesign/RisonanzaPanels.tsx) legge la chiave legacy `dailyTasks`; non esiste un flusso operativo che aggiorni quei task dopo vittorie/evocazioni e assegni i relativi premi. Il formato canonico conserva `dailyTasks`, ma la presenza del campo non implementa il sistema.
- **Intervento proposto:** collegare eventi, progressi, giorno di riferimento e premi una sola volta, con test contro duplicazioni. **Priorità media.**

### B13 — Il combattente predefinito può avere nome e statistiche incoerenti

- **Impatto:** aprendo `/battle` senza carta viene mostrato Michele Castaldo, ma sono usati i valori di riserva `20/100/15/15`, anziché quelli canonici di Michele `19/100/11/24`.
- **Verifica:** confermato nel codice: `Battle` usa il nome predefinito ma passa `undefined` a `playerBattleStats` quando manca `cardName`; il test del motore conferma i due insiemi di valori.
- **Stato Risonanza:** è disponibile il pannello per scegliere una carta posseduta; la vecchia segnalazione “nessun selettore” è quindi superata.
- **Intervento proposto:** risolvere esplicitamente la carta predefinita o chiedere di scegliere un combattente. **Priorità medio/bassa.**

### A6 — Pausa e silenziamento della carta ancora da aggiungere

- **Stato A3:** corretto separatamente: rifiuto autoplay esplicito, comando manuale nello stesso clic, errore file distinto, riascolto e pulizia all’uscita. Prova reale nel browser e test in [A3-AUDIO.md](A3-AUDIO.md).
- **Problema residuo A6:** mancano comandi dedicati per mettere in pausa o silenziare il brano durante la permanenza nella scheda. Il comando di avvio viene disabilitato durante la riproduzione per evitare doppioni; non è un comando di pausa.
- **Intervento proposto:** aggiungere controlli coerenti dopo la verifica del ciclo di vita dell’audio delle evocazioni. **Priorità media; A6 resta aperto.**

### R1 — Il nuovo percorso di evocazione non richiama il suono della carta

- **Impatto:** manca nel flusso Risonanza la chiamata audio presente nel vecchio componente Gacha.
- **Verifica:** confronto del codice: [Gacha](../components/Gacha.tsx) chiama `playCardSound`, mentre [NextAdapter](../components/redesign/NextAdapter.tsx) e [Risonanza](../components/redesign/Risonanza.tsx) non la richiamano. Il provider/store non la eseguono al loro posto. Non è una misura dell’uscita fisica degli altoparlanti.
- **Intervento proposto:** reinserire l’audio con una gestione del suo ciclo di vita, evitando di ripristinare la sovrapposizione segnalata in A4. **Priorità media, da affrontare nel lotto audio.**

### B16 — Salita di livello limitata a una soglia per vittoria

- **Impatto:** se un salvataggio contiene XP sufficienti per più livelli, una vittoria ne assegna al massimo uno e lascia gli XP in avanzo.
- **Verifica:** confermato per lettura di `resolveVictory`, che usa un solo `if`. Non riprodotto nel browser; la condizione non è dimostrata nel normale percorso con i premi correnti.
- **Intervento proposto:** testare prima il caso limite con XP elevati e decidere il comportamento voluto. **Priorità bassa.**

## 2. Rischi residui e punti da verificare

| ID | Stato attuale e verifica necessaria |
|---|---|
| B1 | **Mitigato nell’interfaccia, irrobustimento del motore ancora da valutare.** `actionReady` blocca tutte le azioni a HP zero; test e browser QA confermano il blocco prima dell’esito. Tuttavia `finish` non ha una guardia di idempotenza e il ramo del colpo mortale programma un timer senza impostare subito `over`. Non dichiaro ancora riproducibile il vecchio doppio clic nella nuova UI. Prima di estendere il motore, verificare che più richieste di conclusione non assegnino premi duplicati. |
| A4 | Il vecchio helper crea audio senza conservarne un riferimento. Il nuovo percorso Risonanza non lo chiama: non presentare la vecchia sovrapposizione del gacha come difetto attivo già riprodotto. Verificarla insieme a R1 quando si ripristina l’audio. |
| A5 | Prestazioni di immagini/GIF, particelle e audio da misurare sulla versione attuale. I pesi e gli effetti descritti nel report storico non sono una misurazione aggiornata. |
| B8 | Bilanciamento: le soglie attuali fino al livello 5 sommano 5400 XP. La stima storica di circa 197 vittorie presuppone 27,5 XP medi per vittoria e nessuna sconfitta. È una scelta di progressione da valutare, non un crash dimostrato. |
| B14 | **Verifica parziale durante A3:** `Michele Castaldo.mp3` non compare negli asset e la scheda mostra ora “Audio non disponibile”. Il conteggio complessivo degli audio mancanti e il caso Stepan e Ugo non sono stati ricontrollati; non estendere la conferma a tutta la segnalazione storica. |
| B15 | Comportamento degli indirizzi con nomi non validi: segnalazione storica non ricontrollata in questo lotto. |

## 3. Segnalazioni già corrette o superate

| ID | Stato |
|---|---|
| A1 | Nome dell’MP3 di Il Trio Tarallo corretto, commit `9cf787d`; test dell’asset incluso nella suite attuale. Prova online storica registrata in PROGRESS.md. |
| A2 | Ripresa di AudioContext corretta, commit `bb8af5f`; test dedicati inclusi nella suite. |
| R2 — locale | Effetti delle rarità persi nel restyling e risultato singolo schiacciato: confermati e corretti nel lotto visivo `work/risonanza-rarity-reveal`. Verifiche UI e 36 test gacha/store; in attesa di revisione e pubblicazione. [Prove e limiti](RISONANZA-RARITA.md). |
| A3 ✓ | Recupero manuale dal rifiuto autoplay implementato nella scheda carta. 8 test dedicati, 188 complessivi, typecheck/build e prova nel browser reale; errori file e tentativi tardivi gestiti. Limiti in A3-AUDIO.md. |
| B2 | Sovrascritture tra schede protette con lock e controllo dei conflitti; test attuali su lock, conflitti e accesso negato. La segnalazione storica non descrive più il comportamento previsto. |
| B3 | Evocazione e addebito persistiti insieme nel salvataggio; carta conservata anche senza confermare il risultato visivo. Coperto dai test e dalle verifiche locali Risonanza registrate. |
| B12 | L’HUD fittizio 100/100 del vecchio Shell non è usato nelle viste Risonanza; l’arena mostra HP effettivi. |
| B17 | Pannelli Risonanza in dialoghi nativi, renderizzati quando aperti; prove precedenti su Tab, Escape e ritorno del focus. Il vecchio pannello semplicemente spostato fuori schermo non è quello delle viste attive. |

## 4. Ordine di lavoro e limiti

Il 2026-10-24 l’utente ha autorizzato la correzione progressiva dei bug del registro, **un bug per volta**, con verifiche e memoria aggiornata. A3 è il primo intervento concluso in questo percorso. La successiva richiesta diretta anticipa il lotto visivo R2 (rarità/rivelazione), ora in revisione locale. Il prossimo task funzionale resta **A4, verificare il ciclo di vita dell’audio delle evocazioni nel percorso attuale, considerando R1**. Non applicare alla cieca il vecchio report: il nuovo flusso non chiama l’helper precedente.

B5 merita priorità per i progressi e B1 richiede verifica dell’idempotenza prima di ampliare il motore. Le scelte su carte gratuite, sblocchi, bonus e bilanciamento vanno concordate; la richiesta di risolvere i bug non definisce da sola nuove regole di gioco.

Le riproduzioni che eliminano carte o assegnano premi vanno eseguite su una sessione QA con copia recuperabile. Nessun salvataggio dell’utente o della produzione è stato modificato per compilare questo registro. Il warning della build sul lockfile esterno è un limite dell’ambiente locale, non una prova di un bug del sito.
