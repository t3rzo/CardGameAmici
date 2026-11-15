# Roster completo: attacchi normali e passive

Richiesta: proseguire e completare tutti i personaggi. Il lotto precedente dei cinque kit è stato pubblicato su GitHub main `709bc5f472f1ae0f60c764decbd27de5bf13248d`; stati GitHub vuoti al controllo, Vercel Git disabilitato e nessun deploy avviato. Questo lotto successivo è separato, nel ramo `work/complete-passive-roster`.

## Risultato

Tutte25carte collezionabili hanno passive esplicite e combattono con Attacca, senza skill attive, menu di speciali o input a tempo. I cinque kit precedenti, incluse le passive e animazioni di Michele Castaldo, non sono modificati. Le venti identità nuove sono scelte implementative iniziali dell'agente su delega dell'utente, da giudicare giocando; non regole storiche già approvate individualmente.

| Carta | Passive nuove | Identità |
|---|---|---|
| Antonio e Bruno (VARIANT) | Brezza prismatica / Ritorno di corrente | Protezione alternata e recupero |
| Antonio e Cesarini | Intesa inflessibile / Fronte compatto | Apertura protetta, pressione periodica |
| Antonio e Bruno | Secondo respiro / Brezza di ritorno | Recupero sotto pressione |
| Antonio e Stepan | Alleanza indissolubile / Ita fasc comporta bini | Crescita e colpo preparato |
| Marco e Antonio | Uno due / Ancora in piedi | Ritmo breve e rimonta |
| Marco e Cesarini | Istinto del killer / Conto in sospeso | Finale e contrattacco |
| Marco e Stepan | Impatto di fusione / Sincronia crescente | Apertura forte e crescita lenta |
| Marco e Bruno | Calma prima del colpo / Scatto inatteso | Resistere per preparare il terzo |
| Marco Manna | Ritmo Murcia / Passo laterale | Colpi alternati e protezione periodica |
| Michele e Antonio | Gas condiviso / Spalla amica | Terzo colpo e recupero unico |
| Michele e Marco | Farm coordinato / Raccolto condiviso | Accumulo e sostegno |
| Michele e Stepan | Pasta e Piselli / Dimora dei Cantini | Quarto colpo esplosivo e rifugio |
| Michele e Ugo | Rivincita di Brawlhalla / Competizione amichevole | Pressione e recupero alternati |
| Stepan Maksyimiv | Oltre il limite / Fiato sotto controllo | Crescita rapida ma limitata |
| Umberto Cesarini | Tekken God / Punizione divina | Colpo preparato e punizione |
| Bruno Silvati | Immobile / Riposta | Seconda risposta protetta e contrattacco |
| Il Trio Tarallo | Allineamento astrale / Tre colonne | Picco al terzo e rimonta unica |
| Michele e Cesarini | System Override / Kernel Panic | Protezione e pressione al terzo |
| Bruno e Stepan | Ferro e sudore / Un passo ancora | Crescita lenta e tenacia |
| Ugo Verola | Grind infinito / Raccolto del farmer | Farm ATK limitato e recupero periodico |

Valori esatti e descrizioni derivano dallo stesso catalogo `lib/data/roster-passives.ts`, visibile nelle schede condivise. Stato effimero per scontro: attacchi, risposte, cure usate. Crescita applicata dal colpo successivo e limitata a3/4cariche; cure mai dopo KO; riflessi solo se il difensore sopravvive, sugli HP realmente persi, con cap e senza catene. Percentuali esatte in punti base prima del floor. Preview/risoluzione usano gli stessi helper, senza RNG aggiuntivo, storage o timer di animazione nelle regole.

## Presentazione

Cinque famiglie procedurali aggiunte: scarica dorata, crescita verde che sale, particelle di cura verso il centro, scudo azzurro, rinculo viola del contrattacco. Etichette con nomi/valori reali, due effetti simultanei leggibili nella stessa notifica; durata massima900ms, nessun blocco dei comandi, movimento ridotto statico. Nessuna nuova immagine/video generata o acquisto Higgsfield.

## Verifiche

- Suite completa536/536, typecheck e build produzione PASS. Regole precedenti, parità dei cinque kit, descrizioni catalogo/live e cue Godot conservati.
- Nuovi test: roster25/25, nessun loadout casuale, timing/contatori, cap e reset crescita, soglie strette, recupero unico/no resurrezione, riflesso dopo protezione, arrotondamento90−30%=63, preview pure e stato catalogo separato.
-38.000simulazioni:120righe di tre avversari controllati e due iniziative;260accoppiamenti effettivi di tutti i nemici/boss delle cinque zone con tutte20carte,100semi per riga. Nessun esito numerico invalido o scontro oltre120turni. [Dati](roster-balance-2026-11-15.json); riproduzione `rtk proxy node --import tsx scripts/roster-balance.ts`.
- Review indipendente finale senzaP1/P2;15test mirati eseguiti dal revisore. Corretto l'errore di precisione FP trovato in review.
- Browser finale:40/40scontri completi,20kit contro sparring e pressure. Ogni kit vince il primo e perde il secondo; esito/HP/attacchi esatti rispetto agli helper, doppio clic bloccato e zero errori runtime raccolti. Fixture usa componente Battle reale e salvataggio esclusivamente in memoria. Mobile390×844: Immobile10danni evitati/Riposta9riflessi simultanei leggibili, due attacchi/due risposte, nessun overflow; movimento ridotto senza animazione. [Risultati reali](roster-browser-result-2026-11-15.json), [casi attesi](roster-browser-cases-2026-11-15.json). Screenshot locale nella cartella visualizzazioni della sessione; non è un nuovo set sprite.

Riproduzione browser Windows: avviare `rtk proxy node -e "process.env.QA_PORT='3219';require('./scripts/qa-michele.cjs')"`, poi `rtk proxy node scripts/qa-roster-headless.cjs`. Chrome usa profilo temporaneo separato; nessuna interazione con il browser personale. La pagina `http://127.0.0.1:3219/qa-roster.html` permette la stessa prova locale. Nessun artefatto QA è nella cartella pubblica di produzione.

Pubblicazione del nuovo lotto prevista sul solo ramo `work/complete-passive-roster`, senza merge in main: nuove identità ed effetti attendono la revisione visiva richiesta da AGENTS.md. Main conserva il precedente lotto già approvato. Nessun deploy Vercel; esito SHA/stati remoti nella consegna, senza un secondo push documentale.

## Limiti e prossimo lotto

I coefficienti sono una prima taratura PvE, non una certificazione del divertimento umano o dell'equilibrio1v1. Il profilo pressure controllato è volutamente sfavorevole: i20kit nuovi perdono nel replay senza critici, mentre gli incontri reali usano statistiche/rarità differenti. Non alterare Michele per uniformare artificialmente i risultati. Rarità, iniziativa ed equipaggiamento richiedono un progetto di bilanciamento PvP separato.

Restano da produrre/revisionare i set sprite individuali Godot mancanti e le cinematiche dedicate: questi FX non equivalgono a nuovi fighter animati per tutte le carte. Nessuna modifica a salvataggi, equipaggiamento, premi o economia. Aste/offerte, scambi, multiplayer1v1 e ranked non sono implementati da questo lotto. Prossimo: feedback umano sulle identità e un lotto mirato di asset/passive, senza aggiungere comandi attivi.
