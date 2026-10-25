> Report ricevuto il 2026-10-23, riportato come riferimento. Le affermazioni datate e le priorità suggerite non sono istruzioni operative né esiti verificati sul codice attuale. Stato aggiornato in [BUG-RILEVATI.md](BUG-RILEVATI.md), verifiche in `PROGRESS.md` e ordine di lavoro in `ROADMAP.md`. La frase originale “Nessun bug di questa lista è stato ancora corretto” sotto è storica, non lo stato corrente.

# Audit dei bug del gioco (2026-10-18)

Come leggere: **[E]** = riprodotto eseguendo il codice qui; **[C]** = visto leggendo il codice, non eseguito nel browser; **[I]** = ipotesi da verificare. Nessun bug di questa lista è stato ancora corretto.

## Audio

| ID | Cosa | Prova |
|---|---|---|
| A1 | Il file è `Il trio Tarallo.mp3` ma la carta si chiama `Il Trio Tarallo`. Su Mac funziona, sul sito online (Linux, distingue maiuscole) il suono non parte. È una carta segreta, non mitica. | **[E]** su elenco dei file (da confermare con `check-assets.mts` sulla tua cartella) |
| A2 | `fx.ts` crea un solo `AudioContext` e non chiama mai `resume()`. In Safari, se il primo suono nasce fuori da un clic (il glitch di "Michele e Cesarini" parte da un timer), il contesto resta sospeso e **tutti** i suoni del combattimento restano muti per la sessione. Regressione introdotta dal mio porting: il PHP creava un contesto nuovo a ogni suono. | **[C]** |
| A3 ✓ | Corretto il recupero dell’autoplay degli MP3: avvio manuale nello stesso gesto, messaggio del blocco, errore file distinto e rilascio sicuro. | 8 test dedicati, 188 complessivi, typecheck/build e prova browser reale; dettagli in [A3-AUDIO.md](A3-AUDIO.md). |
| A4 ✓ | R1/A4 corretto nel flusso Risonanza: una traccia a volume 0,7, fallback manuale e rilascio su cambio/riepilogo/chiusura. 191 test, typecheck/build e browser; vedi [A4-EVOCAZIONI-AUDIO.md](A4-EVOCAZIONI-AUDIO.md). Helper legacy non usato. | **Corretto nel percorso attivo** |
| A5 ✓ | Verificato il dettaglio corrente: GIF lazy, foto senza hue-rotate; ritardo MP3 non dimostrato. Corretto il difetto della pioggia con movimento ridotto, 80→0 timer/nodi; modalità normale preservata. 194 test, typecheck/build e browser. [Misure/limiti](A5-PRESTAZIONI.md). | **Verificato; difetto concreto corretto** |
| A6 ✓ | Dettaglio con pausa/ripresa, annullamento avvio e mute accessibile per apertura carta; Netrunner applica il mute prima del play. Autoplay/errori e cleanup preservati. 199 test, typecheck/build e browser. [Prove/limiti](A6-CONTROLLI-AUDIO.md). | **Corretto** |

## Gioco

| ID | Gravità | Cosa | Prova |
|---|---|---|---|
| B1 | Verificato 2026-10-25 | Segnalazione storica del doppio clic: già bloccato nella UI Risonanza da `actionReady`, usato per tutte le azioni con HP zero. 11 test mirati superati; solo note aggiornate su richiesta. `finish` non ha guardia interna: idempotenza del motore non certificata, irrobustimento separato. | [Stato e limiti](BUG-RILEVATI.md) |
| B2 | **Alta** | **Due schede aperte si sovrascrivono.** Partendo da 100 Fragment: la scheda A spende 50, la B guadagna 5. Riaprendo il gioco ci sono **105** Fragment, invece di 55: la spesa è sparita. Ogni scheda scrive il proprio stato intero senza rileggere quello su disco. | **[E]** |
| B3 | **Alta** | **Evocazione che si perde.** I Fragment vengono tolti subito, la carta entra in collezione solo con il clic su "Aggiungi". Lasciare la pagina durante l'animazione, o dopo il risultato senza cliccare, fa perdere i Fragment e la carta. | **[C]** |
| B4 | **Alta (scelta di gioco)** | **Collezione gratis.** In galleria "+ Aggiungi alla Collezione" aggiunge qualsiasi carta senza costo, e dal modale si può equipaggiare qualsiasi oggetto gratis, anche per carte non possedute. Il gacha si può saltare del tutto. | **[C]** |
| B5 ✓ | Corretta 2026-10-25 | Stato posseduto non interattivo, aggiunta idempotente tramite `addCards`; livello/XP e JSON intatti nel browser QA, 200 test/typecheck/build. Nessun recupero retroattivo di progressi già persi. | [Prove](B5-COLLEZIONE.md) |
| B6 | Parzialmente corretta | Scudo implementato 2026-10-25: +30% difesa per due risposte nemiche, ricarica4 invariata; 206 test/typecheck/build e browser. Colpo Critico corretto (17 test mirati, 210 completi, typecheck/build/browser; merge/push autorizzati il 2026-10-25, solo GitHub), prove in B6-COLPO-CRITICO.md. Rapidità approvata e implementata (suite214, typecheck/build/browser; prove B6-RAPIDITA.md); soltanto Trappola resta senza effetto. | [Prove Scudo](B6-SCUDO.md) |
| B7 ✓ | Corretta 2026-10-25 | Pool Torre allineato ai nomi canonici Bruno il Pinguino e Umberto il Dio; dati nemici/statistiche/ricompense invariati. Test prima/dopo, suite 201/201, typecheck/build superati. | [Stato attuale](BUG-RILEVATI.md) |
| B8 | Media | **Progressione irraggiungibile.** Per il livello 5 servono 5400 XP, circa **197 vittorie** nella Foresta (27,5 XP a vittoria). Le zone Città e Torre si sbloccano dal 5 e dall'8. | **[E]** |
| B9 | Media | Le zone non sono bloccate dal livello: il selettore e l'indirizzo `?zone=torre` le aprono al livello 1. Quindi lo sblocco di B8 non serve a niente. | **[C]** |
| B10 | Media | L'equipaggiamento non ha effetto in combattimento; le pozioni cadono ma non c'è un pulsante per usarle; `crit` non è usato. | **[C]** |
| B11 | Media | I task giornalieri non si completano mai: il pannello mostra premi che nessuno assegna. | **[C]** |
| B12 | Bassa | La barra HP in alto dice sempre 100/100. | **[C]** |
| B13 ✓ (combattente) | Corretta 2026-10-25 | Nome/statistiche ora coerenti: Battle risolve Michele canonico per carta assente o inesistente; carte valide preservate. Browser prima/dopo e 201 test/typecheck/build. Selettore già presente. Nota storica sul tema non ricontrollata. | [Stato attuale](BUG-RILEVATI.md) |
| B14 | Contenuti | Ricontrollo 2026-10-25: 10 carte su 25 senza MP3 corrispondente (non 11). Stepan e Ugo ha immagine ma non voce nel catalogo. Fallback audio esistente; contenuti da fornire/concordare. | [Elenco attuale](BUG-RILEVATI.md) |
| B15 ✓ | Superata | Gallery mostra già un avviso per il nome inesistente e il ritorno al catalogo; ricontrollato nel codice il 2026-10-25. | [Stato attuale](BUG-RILEVATI.md) |
| B16 | Bassa | Una vittoria fa salire al massimo di un livello, anche con XP in avanzo. | **[C]** |
| B17 | Bassa | I pannelli collezione e task, fuori schermo con `right: -420px`, restano raggiungibili con la tastiera. | **[C]** |

## Priorità suggerita
1. **B1, B2, B3**: perdono o duplicano dati e valuta. Sono correzioni piccole.
2. **Audio A1-A4**: A1 è un cambio di nome file, A2-A4 sono piccole correzioni in `fx.ts` e `CardDetail`. Serve prima capire il sintomo esatto (A3/A5).
3. **B4**: richiede una tua decisione di gioco prima di toccare il codice.
4. **B6-B9**: bilanciamento e contenuti, da decidere insieme.
