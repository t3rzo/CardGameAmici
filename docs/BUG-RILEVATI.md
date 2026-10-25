# Bug rilevati e stato delle verifiche

Aggiornato il **2026-10-25**, dopo B6/Rapidità, base main `34cdde0`. Revisione rapida dei fix recenti coerente nei punti controllati; gestione di Rapidità approvata dall’utente e implementata. Salvataggi invariati. Pubblicazione solo GitHub, Vercel disabilitato; nessuna nuova prova del sito pubblico.

## Quadro attuale e priorità

Restano **5 problemi funzionali confermati**: B4, B6, B9, B10 e B11. Non sono 5 crash: comprendono funzionalità incomplete e regole non applicate. B1 è già bloccato nella UI, B5, B7 e B13 corretti; B15 è superato dall’avviso già presente in Gallery. B16 è un caso limite sintetico, B8 bilanciamento e B14 contenuti mancanti: separati dal conteggio funzionale.

| Priorità | ID | Impatto attuale | Prossima azione |
|---|---|---|---|
| Alta, decisione necessaria | B4 | Carte e oggetti gratuiti aggirano acquisizione/inventario | Concordare se eliminare le aggiunte libere e come gestire gli oggetti già assegnati |
| Alta | B6 parziale | Scudo, Colpo Critico e Rapidità implementati; Trappola ancora senza effetto | Verificare/concordare Trappola |
| Alta | B10 | Bonus equipaggiamento e pozioni non utilizzabili nel combattimento | Integrare prima i bonus, poi il consumo delle pozioni in un task distinto |
| Media, regola da confermare | B9 | Città/Torre accessibili sotto il livello dichiarato | Applicare lo sblocco anche all’accesso diretto dopo conferma della regola |
| Media | B11 | Missioni giornaliere mostrate senza completamento/premi operativi | Collegare eventi e ricompense una sola volta, senza migrare tutto insieme |

**Ordine pratico proposto:** B6 con un’abilità per task e B10 in lotti distinti. Chiarire B4 prima di intervenire sull’economia; B9 e B11 restano separati. Scudo applica ora il +30% difesa previsto dai dati per due risposte nemiche; altre regole invariate.

**Verifiche Scudo:** 9 test mirati, suite 206/206, typecheck/build/diff superati. Browser con Battle reale, store in memoria e nemico QA deterministico: HP470→445→420→377 (danni25/25/43); difesa95→123,5→95 e stato2→1→assente. Ricarica4 iniziale con decrementi preesistenti, ripartenza senza buff e zero scritture verificati. Dati del nemico QA solo nella fixture fuori repository. Dettagli in [B6-SCUDO.md](B6-SCUDO.md); nessuna prova della produzione. Gli ID rimandano al report storico [AUDIT-BUG.md](AUDIT-BUG.md).

## 1. Problemi attuali confermati

### B4 — Carte ed equipaggiamento ottenibili gratis dal catalogo

- **Impatto:** il percorso gacha può essere aggirato; il selettore equipaggiamento offre l’intero catalogo degli oggetti senza verificare l’inventario.
- **Verifica:** confermato nel codice: `CardDetail` → `addCards` aggiunge senza spendere Fragment; [EquipModal](../components/EquipModal.tsx) filtra `EQUIPMENT` solo per slot; `CardDetail.equip` scrive l’oggetto scelto senza controllo del possesso.
- **Intervento proposto:** decidere se sono funzioni di sviluppo o regole volute; poi applicare controlli coerenti nel livello dati, non solo nei pulsanti. **Priorità alta, con decisione di gioco richiesta.**

### B6 — Trappola resta senza effetto; Rapidità implementata

- **Impatto residuo:** Trappola consuma il turno e avvia la ricarica senza applicare il vantaggio; presentazione “Effetto non attivo” mantenuta.
- **Scudo corretto:** difesa ×1,3 sulle prossime due risposte nemiche, inclusa quella immediata; durata consumata dopo il danno, poi difesa base. Ricarica4 e rotazione abilità precedenti invariate. Stato temporaneo nello scontro, mai nel salvataggio.
- **Verifica:** helper del danno e preview testati, sequenza reale del componente provata nel browser isolato; indicatore durata/difesa e stima del danno avversario aggiornati. [Regole e prove](B6-SCUDO.md).
- **Colpo Critico corretto:** carica consumata dal prossimo attacco base/Furia con formula critica esistente; cooldown4, rotazione e salvataggi invariati. 17 test mirati, 210 completi, typecheck/build e browser isolato; merge/push autorizzati il 2026-10-25, solo GitHub. [Regole e prove](B6-COLPO-CRITICO.md).
- **Rapidità corretta:** regola approvata, due azioni manuali nel turno successivo con una risposta nemica finale; ricarica5/decrementi preservati. Fuga rinuncia al residuo, esiti e feedback protetti, reset al nuovo scontro. Suite214, typecheck/build e browser isolato superati. [Regole e prove](B6-RAPIDITA.md).
- **Prossimo effetto separato:** Trappola, prima concordare riflesso/arrotondamento/esito simultaneo. B6 resta aperto soltanto per questo effetto.

### B9 — Le zone richiedono un livello nel testo, ma restano tutte accessibili

- **Impatto:** un giocatore di livello 1 può entrare in Città o Torre tramite selettore o URL.
- **Verifica:** osservato nel browser QA con la Città e confermato nel codice: `Battle` sceglie la zona per ID e mostra `ZONES.map(...)`; non verifica il livello del giocatore. `availableZones` è usata per la zona successiva, non per l’accesso iniziale.
- **Intervento proposto:** confermare la regola di sblocco e validarla anche quando si apre direttamente un indirizzo. **Priorità media.**

### B10 — Equipaggiamento e pozioni non sono integrati nello scontro

- **Impatto:** equipaggiare un oggetto non cambia i valori usati dal combattimento; le pozioni ottenute non hanno un comando d’uso nell’arena.
- **Verifica:** confermato nel codice: [playerBattleStats](../lib/game/battle.ts) legge le statistiche della carta, senza equipaggiamento; `Battle` offre attacco, abilità e fuga, senza consumo delle pozioni.
- **Intervento proposto:** definire e testare il calcolo dei bonus e, separatamente, il costo in turni dell’uso di una pozione. **Priorità media; nuove regole da concordare.**

### B11 — I task giornalieri mostrano premi senza una procedura di completamento

- **Impatto:** le attività nel pannello non avanzano con le normali azioni e i premi mostrati non vengono assegnati.
- **Verifica:** confermato dalla ricerca mirata nei componenti e in `lib`: [RisonanzaPanels](../components/redesign/RisonanzaPanels.tsx) legge la chiave legacy `dailyTasks`; non esiste un flusso operativo che aggiorni quei task dopo vittorie/evocazioni e assegni i relativi premi. Il formato canonico conserva `dailyTasks`, ma la presenza del campo non implementa il sistema.
- **Intervento proposto:** collegare eventi, progressi, giorno di riferimento e premi una sola volta, con test contro duplicazioni. **Priorità media.**

## 2. Rischi residui e punti da verificare

| ID | Stato attuale e verifica necessaria |
|---|---|
| B1 | Protezione UI a HP zero già presente. Nel lotto Rapidità, handler protetti anche da HP/turno e `finish` protetto da `over`, necessari alla doppia azione. Browser QA: doppio clic al primo colpo letale, nessuna seconda azione/risposta e premio unico35XP/16 Fragment stabile. Non è una certificazione generale di ogni percorso legacy. |
| B8 | Bilanciamento: le soglie attuali fino al livello 5 sommano 5400 XP. La stima storica di circa 197 vittorie presuppone 27,5 XP medi per vittoria e nessuna sconfitta. È una scelta di progressione da valutare, non un crash dimostrato. |
| B14 | **Contenuti ricontrollati:** 25 carte, 10 senza MP3 corrispondente (non 11): Antonio Marino, Antonio e Bruno, Marco e Stepan, Marco e Bruno, Marco Manna, Michele Castaldo, Michele e Antonio, Michele e Bruno, Michele e Ugo, Stepan e Cesarini. Stepan e Ugo ha un’immagine ma non una voce nel catalogo; non aggiungerla senza dati/regola forniti. Il fallback audio esiste: contenuto mancante distinto da errore del controller. |
| B16 | **Caso limite sintetico confermato:** `resolveVictory` con 10000 XP al livello 1 restituisce livello 2 e 9620 XP residui, ancora sufficienti per un altro livello. Usa un solo `if`. Non dimostrato nel percorso ordinario con premi correnti; priorità bassa, comportamento voluto da definire. |

## 3. Segnalazioni già corrette o superate

| ID | Stato |
|---|---|
| B13 ✓ | Battle risolve la carta canonica Michele Castaldo per nome assente/vuoto/inesistente: nome e statistiche condividono lo stesso oggetto. Browser prima/dopo e carta valida alternativa verificati; 201 test, typecheck/build. Fallback numerico generico del motore preservato, nessuna modifica a salvataggi/possesso o catalogo. La vecchia nota sul tema non è stata ricontrollata in questo lotto. |
| B7 ✓ | Pool Torre corretto in `zones.ts`: Bruno il Pinguino e Umberto il Dio. Dati nemici e selettore invariati; test su tutti i riferimenti e selezione deterministica prima/dopo. 201 test, typecheck/build superati; nessun deploy. |
| B15 ✓ | Già superato nel codice Gallery: autore inesistente mostra un avviso esplicito con il nome richiesto e il comando per tornare al catalogo; nessun intervento necessario. Verifica statica, non nuova prova browser. |
| B5 ✓ | Stato posseduto non interattivo; aggiunta con `addCards`, senza rimozione/reset. Browser prima/dopo su store in memoria: livello 7/123 XP e JSON intatti, zero scritture; aggiunta singola preservata. 200 test, typecheck/build. API legacy `toggleCard` mantenuta senza chiamate UI attive; progressi già cancellati non ricostruiti. [Prove e limiti](B5-COLLEZIONE.md). |
| A1 | Nome dell’MP3 di Il Trio Tarallo corretto, commit `9cf787d`; test dell’asset incluso nella suite attuale. Prova online storica registrata in PROGRESS.md. |
| A2 | Ripresa di AudioContext corretta, commit `bb8af5f`; test dedicati inclusi nella suite. |
| A6 ✓ | Pausa/ripresa dalla posizione, annullamento avvio e mute locale accessibile nel dettaglio, applicato anche prima del play Netrunner. Errori/autoplay/cleanup preservati; 199 test, typecheck/build e browser. [Prove e limiti](A6-CONTROLLI-AUDIO.md). |
| A5 ✓ | Ricognizione del dettaglio completata: GIF lazy, foto senza hue-rotate. Corretto il caso concreto della pioggia con movimento ridotto (80→0 timer/nodi), effetto normale preservato. Ritardi MP3 non dimostrati; 194 test, typecheck/build e browser. [Misure e limiti](A5-PRESTAZIONI.md). |
| R2 ✓ | Effetti delle rarità e risultato verticale corretti nel lotto `6ba3ee3`, approvato per il rilascio. Con audio alla scoperta: 191 test, typecheck/build e prove UI. [Prove e limiti](RISONANZA-RARITA.md). |
| R1/A4 ✓ | Canzone della carta mostrata, singolo media a volume 0,7, fallback manuale e cleanup su transizione/riepilogo/uscita; pause tardivo conserva gli errori. Browser reale e tre regressioni nuove, 191 test complessivi. [Dettagli](A4-EVOCAZIONI-AUDIO.md). |
| A3 ✓ | Recupero manuale dal rifiuto autoplay implementato nella scheda carta. 8 test dedicati, 188 complessivi, typecheck/build e prova nel browser reale; errori file e tentativi tardivi gestiti. Limiti in A3-AUDIO.md. |
| B2 | Sovrascritture tra schede protette con lock e controllo dei conflitti; test attuali su lock, conflitti e accesso negato. La segnalazione storica non descrive più il comportamento previsto. |
| B3 | Evocazione e addebito persistiti insieme nel salvataggio; carta conservata anche senza confermare il risultato visivo. Coperto dai test e dalle verifiche locali Risonanza registrate. |
| B12 | L’HUD fittizio 100/100 del vecchio Shell non è usato nelle viste Risonanza; l’arena mostra HP effettivi. |
| B17 | Pannelli Risonanza in dialoghi nativi, renderizzati quando aperti; prove precedenti su Tab, Escape e ritorno del focus. Il vecchio pannello semplicemente spostato fuori schermo non è quello delle viste attive. |

## 4. Ordine di lavoro e limiti

Il 2026-10-24 l’utente ha autorizzato la correzione progressiva dei bug del registro, **un bug per volta**, con verifiche e memoria aggiornata. A3 è il primo intervento concluso in questo percorso. Il lotto visivo R2 è stato approvato insieme al ripristino dell’audio R1/A4 e alla pubblicazione; controlli completi superati. A5 verificato con la correzione concreta del movimento ridotto; nessun nesso media/ritardo MP3 dimostrato. A6 corretto con pausa/ripresa e mute nel dettaglio. B5 corretto eliminando l’azione distruttiva dal dettaglio, senza cambiare salvataggi o regole. B1 ricontrollato su richiesta di sola verifica: protezione del doppio clic già presente, nessun codice cambiato. B7 corretto allineando soltanto i riferimenti della Torre. B13 corretto risolvendo la carta canonica. Scudo implementato con durata e turni verificati. Colpo Critico corretto e verificato; merge/push autorizzati dall’utente il 2026-10-25. Rapidità approvata dall’utente e implementata; revisione rapida B5/B7/B13/Scudo/Critico coerente, 51 test pertinenti. Prossimo task singolo: **B6, Trappola**, prima concordare la regola. Non applicare alla cieca il report storico; il flusso evocazioni attivo usa il nuovo controller, non il vecchio helper.

Le guardie di B1 nei punti coinvolti sono state rafforzate con Rapidità; altri percorsi non sono stati riesaminati in modo completo. Le scelte su carte gratuite, sblocchi, bonus e bilanciamento vanno concordate; la richiesta di risolvere i bug non definisce da sola nuove regole di gioco.

Le riproduzioni che eliminano carte o assegnano premi vanno eseguite su una sessione QA con copia recuperabile. Nessun salvataggio dell’utente o della produzione è stato modificato per compilare questo registro. Il warning della build sul lockfile esterno è un limite dell’ambiente locale, non una prova di un bug del sito.
