# Risonanza — integrazione da rivedere

Aggiornamento 2026-10-24: la direzione di hub ed evocazioni è stata approvata visivamente dall'utente. Il lotto successivo è descritto in [RISONANZA-GALLERIA.md](RISONANZA-GALLERIA.md); le note sotto registrano la prima integrazione, ancora non pubblicata.

Collezione e strumenti di backup: integrazione e prove del lotto seguente in [RISONANZA-COLLEZIONE.md](RISONANZA-COLLEZIONE.md). Anche galleria/dettaglio sono approvati visivamente; nessun merge o deploy eseguito.

Hub: `/hub`. Evocazioni: `/summon`. Il vecchio `/gacha` reindirizza a `/summon`; `/` resta la galleria, anche con filtro autore.

`components/redesign/Risonanza.tsx` contiene presentazione, animazioni e risultati. `NextAdapter.tsx` legge il provider esistente e chiama una sola volta `game.summon(count)`: nessuna scrittura diretta, nessun saldo fittizio. Costi, probabilità e garanzia x10 derivano dai moduli attuali. Le immagini usano il catalogo e l'ottimizzazione Next.js.

`PresentationGate.tsx` mantiene il singolo `GameProvider` nel layout e seleziona il contenitore visivo per rotta. Gli avvisi di salvataggio sono visibili anche nelle nuove pagine. Backup, importazione e recupero restano accessibili da Collezione. Nessuna modifica a `lib/`, provider, dipendenze, chiavi legacy o configurazione Vercel.

Palette abisso/indaco, avorio, argento, ametista e oro; Unbounded per titoli e Figtree per testi. Fotografie degli Amici come elemento principale. CSS con prefisso `rs-`, focus visibile, navigazione mobile e rispetto di `prefers-reduced-motion`. Nessuna nuova risorsa energia o modifica alle probabilità della vetrina.

Verifiche: typecheck passato; 81/81 test su gacha, store, lock fra schede, backup e importazione. Browser locale: hub/evocazioni, selezione vetrina, galleria, accesso al combattimento, vecchio URL, evocazioni x1 da tastiera, saldo dopo refresh, dialogo/Escape/Continua e pulsanti disabilitati a saldo insufficiente. Controllo visivo responsive in iframe a 390 px (hub) e 320 px (evocazioni); focus e attivazione da tastiera verificati su desktop.

Limiti: x10 coperto dai test automatici, non eseguito nel browser integrato; il selettore file automatizzato è andato in timeout, senza importazione. Build completa rinviata al passaggio prima del merge. Prove su origini locali isolate dalla produzione; nessuna prova di compatibilità su dispositivi fisici.

Consegna: commit locale sul branch di lavoro, revisione visiva richiesta dall'utente prima di merge e deploy. Nessun push: `work/*` non è escluso dai deploy e il metodo richiede autorizzazione esplicita per cambiare quella configurazione. Documentazione inclusa nel commit del codice.

Combattimento e pannelli: integrazione locale e verifiche in [RISONANZA-COMBATTIMENTO.md](RISONANZA-COMBATTIMENTO.md), in attesa di revisione prima di merge e deploy.
