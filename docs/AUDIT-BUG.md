> Report ricevuto il 2026-10-23, riportato come riferimento. Le affermazioni datate e le priorità suggerite non sono istruzioni operative né esiti verificati sul codice attuale. Stato aggiornato in [BUG-RILEVATI.md](BUG-RILEVATI.md), verifiche in `PROGRESS.md` e ordine di lavoro in `ROADMAP.md`. La frase originale “Nessun bug di questa lista è stato ancora corretto” sotto è storica, non lo stato corrente.

# Audit dei bug del gioco (2026-10-18)

Come leggere: **[E]** = riprodotto eseguendo il codice qui; **[C]** = visto leggendo il codice, non eseguito nel browser; **[I]** = ipotesi da verificare. Nessun bug di questa lista è stato ancora corretto.

## Audio

| ID | Cosa | Prova |
|---|---|---|
| A1 | Il file è `Il trio Tarallo.mp3` ma la carta si chiama `Il Trio Tarallo`. Su Mac funziona, sul sito online (Linux, distingue maiuscole) il suono non parte. È una carta segreta, non mitica. | **[E]** su elenco dei file (da confermare con `check-assets.mts` sulla tua cartella) |
| A2 | `fx.ts` crea un solo `AudioContext` e non chiama mai `resume()`. In Safari, se il primo suono nasce fuori da un clic (il glitch di "Michele e Cesarini" parte da un timer), il contesto resta sospeso e **tutti** i suoni del combattimento restano muti per la sessione. Regressione introdotta dal mio porting: il PHP creava un contesto nuovo a ogni suono. | **[C]** |
| A3 | L'audio della scheda parte da `useEffect` dopo la navigazione. Safari, con l'impostazione predefinita "Interrompi contenuti multimediali con audio", rifiuta `play()`; l'errore viene ignorato in silenzio: niente suono, niente barre, nessun messaggio e nessun pulsante per avviarlo a mano. Spiegherebbe un audio "che non parte" aprendo una carta dalla collezione. | **[C]** + comportamento noto di Safari. Prova in 30 s: Safari → Impostazioni → Siti web → Riproduzione automatica → sito → "Consenti tutta la riproduzione automatica" |
| A4 | Il suono dell'evocazione (`playCardSound`) non viene tracciato: continua dopo aver lasciato la pagina e si sovrappone a quello della scheda. Inoltre il volume 0,7 della versione PHP è andato perso nel porting (ora 1,0). | **[C]** |
| A5 | Le 5 carte mitiche sono esattamente le 5 con la gif di sfondo, e i loro file audio esistono con il nome giusto. Le gif pesano 0,5-19 MB (eldenring 19,2; matteo 16,4; bruno 13,4; hakari 3,5), a cui si aggiungono PNG fino a 3,3 MB e mp3 fino a 5,5 MB. In più la cornice mitica ha un'animazione infinita di `hue-rotate` su tutta la carta, e "Michele e Stepan" lancia 80 immagini che cadono. Pagine così pesanti possono ritardare o far andare a scatti l'audio. | **[I]**: il nome dei file è corretto per tutte e 5 **[E]**, il resto è da verificare |
| A6 | Non c'è nessun controllo per fermare, silenziare o riavviare il suono: parte da solo a ogni visita di una carta. | **[C]** |

## Gioco

| ID | Gravità | Cosa | Prova |
|---|---|---|---|
| B1 | **Alta** | **Premi doppi.** Dopo il colpo mortale `playerTurn` resta vero e `over` falso per 400 ms, con i pulsanti attivi. Un secondo clic in quella finestra lancia una seconda `finish(true)`: XP, Fragment e drop raddoppiati. Prova: contro Francesco Orciuoli (60 PV) con una carta forte, doppio clic veloce su Attacca all'ultimo colpo. Si vedono due righe "VITTORIA!". | **[C]**, `Battle.tsx` righe 146-154 e 226 |
| B2 | **Alta** | **Due schede aperte si sovrascrivono.** Partendo da 100 Fragment: la scheda A spende 50, la B guadagna 5. Riaprendo il gioco ci sono **105** Fragment, invece di 55: la spesa è sparita. Ogni scheda scrive il proprio stato intero senza rileggere quello su disco. | **[E]** |
| B3 | **Alta** | **Evocazione che si perde.** I Fragment vengono tolti subito, la carta entra in collezione solo con il clic su "Aggiungi". Lasciare la pagina durante l'animazione, o dopo il risultato senza cliccare, fa perdere i Fragment e la carta. | **[C]** |
| B4 | **Alta (scelta di gioco)** | **Collezione gratis.** In galleria "+ Aggiungi alla Collezione" aggiunge qualsiasi carta senza costo, e dal modale si può equipaggiare qualsiasi oggetto gratis, anche per carte non possedute. Il gacha si può saltare del tutto. | **[C]** |
| B5 | Media | Un solo clic su "✓ Nella Collezione" rimuove la carta con livello e XP, senza conferma. Il testo sembra uno stato, non un'azione. | **[C]** |
| B6 | Media | **Solo 2 skill su 6 funzionano** (Furia, Rigenerazione). Le altre 4 consumano il turno e scrivono "usato!". "Michele e Cesarini" e "Umberto Cesarini" hanno entrambe skill inutili, "Bruno Silvati" una su due. Le carte con skill casuali hanno il 40% di probabilità di averle entrambe inutili. | **[E]** sui dati |
| B7 | Media | **Torre senza nemici propri.** Il pool cita "Bruno Silvati" e "Umberto Cesarini", che tra i nemici non esistono (si chiamano "Bruno il Pinguino" e "Umberto il Dio"). Ripiega su tutti e 6, compreso Francesco (livello 3), che nella Torre compare come "Lv.8" ma con le statistiche di sempre (60 PV). | **[E]** |
| B8 | Media | **Progressione irraggiungibile.** Per il livello 5 servono 5400 XP, circa **197 vittorie** nella Foresta (27,5 XP a vittoria). Le zone Città e Torre si sbloccano dal 5 e dall'8. | **[E]** |
| B9 | Media | Le zone non sono bloccate dal livello: il selettore e l'indirizzo `?zone=torre` le aprono al livello 1. Quindi lo sblocco di B8 non serve a niente. | **[C]** |
| B10 | Media | L'equipaggiamento non ha effetto in combattimento; le pozioni cadono ma non c'è un pulsante per usarle; `crit` non è usato. | **[C]** |
| B11 | Media | I task giornalieri non si completano mai: il pannello mostra premi che nessuno assegna. | **[C]** |
| B12 | Bassa | La barra HP in alto dice sempre 100/100. | **[C]** |
| B13 | Bassa | Il tema non viene ricordato. La scheda "Combatti" senza carta usa un combattente fisso (20/100/15/15) anche se ne hai di più forti, e non c'è un selettore di carta. | **[C]** |
| B14 | Bassa | "Stepan e Ugo" ha l'immagine ma non esiste come carta (c'era nel vecchio `search.php`). 11 carte su 25 non hanno audio. | **[E]** |
| B15 | Bassa | Un nome carta sbagliato nell'indirizzo mostra senza messaggi la pagina di benvenuto. | **[C]** |
| B16 | Bassa | Una vittoria fa salire al massimo di un livello, anche con XP in avanzo. | **[C]** |
| B17 | Bassa | I pannelli collezione e task, fuori schermo con `right: -420px`, restano raggiungibili con la tastiera. | **[C]** |

## Priorità suggerita
1. **B1, B2, B3**: perdono o duplicano dati e valuta. Sono correzioni piccole.
2. **Audio A1-A4**: A1 è un cambio di nome file, A2-A4 sono piccole correzioni in `fx.ts` e `CardDetail`. Serve prima capire il sintomo esatto (A3/A5).
3. **B4**: richiede una tua decisione di gioco prima di toccare il codice.
4. **B6-B9**: bilanciamento e contenuti, da decidere insieme.
