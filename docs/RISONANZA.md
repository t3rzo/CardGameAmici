# Risonanza — integrazione approvata

Aggiornamento 2026-10-24: **tutti i lotti approvati**, inclusa la nuova arena `48c5980`; autorizzati integrazione in main e pubblicazione GitHub. Verifica completa prima del merge: **180 test superati, typecheck e build di produzione riusciti**. Unico warning noto: root locale inferita dal lockfile esterno.

Merge non fast-forward dei sei commit Risonanza, storia preservata, nessuna modifica a configurazione Vercel o regole di gioco. Un solo push di main con codice e documentazione; lo stato online richiede controllo remoto dello SHA, non si deduce dal presente documento.

Dettagli dei lotti: [galleria](RISONANZA-GALLERIA.md), [collezione e backup](RISONANZA-COLLEZIONE.md), [combattimento e nuova arena](RISONANZA-COMBATTIMENTO.md). Le note datate in quei documenti conservano il percorso di verifica delle versioni precedenti. Registro corrente: [BUG-RILEVATI.md](BUG-RILEVATI.md).

Hub: `/hub`. Evocazioni: `/summon`. Il vecchio `/gacha` reindirizza a `/summon`; `/` resta la galleria, anche con filtro autore.

`components/redesign/Risonanza.tsx` contiene presentazione, animazioni e risultati. `NextAdapter.tsx` legge il provider esistente e chiama una sola volta `game.summon(count)`: nessuna scrittura diretta, nessun saldo fittizio. Costi, probabilità e garanzia x10 derivano dai moduli attuali. Le immagini usano il catalogo e l'ottimizzazione Next.js.

`PresentationGate.tsx` mantiene il singolo `GameProvider` nel layout e seleziona il contenitore visivo per rotta. Gli avvisi di salvataggio sono visibili anche nelle nuove pagine. Backup, importazione e recupero restano accessibili da Collezione. Nessuna modifica a `lib/`, provider, dipendenze, chiavi legacy o configurazione Vercel.

Palette abisso/indaco, avorio, argento, ametista e oro; Unbounded per titoli e Figtree per testi. Fotografie degli Amici come elemento principale. CSS con prefisso `rs-`, focus visibile, navigazione mobile e rispetto di `prefers-reduced-motion`. Nessuna nuova risorsa energia o modifica alle probabilità della vetrina.

## Verifiche e limiti

Suite completa: `npm test`, 180/180; `npm run typecheck`; `npm run build`. Il primo avvio di tsx nel sandbox era bloccato sulla pipe IPC, prima dei test: esecuzione successiva con i permessi necessari riuscita. Diff controllato; codice funzionale del merge identico al branch approvato e verificato.

Prove browser dei lotti registrate nei documenti collegati: navigazione, evocazione singola e persistenza, importazione valida/non valida, annullamento, recupero e ripristino byte per byte; equipaggiamento, arena, stime, turni e risultati. Prove QA isolate dai dati dell’utente; mobile verificato visivamente in iframe a 320/390 px. Nessuna prova su dispositivi fisici, x10 nel browser o matrice Safari/iOS; x10 coperto dai test. Nessun nuovo test di ascolto fisico.

La pubblicazione non rende operative le abilità ancora mancanti e non risolve i problemi del registro. Prossimo task singolo: A3, recupero audio manuale dal rifiuto autoplay. Esito del controllo GitHub/Vercel dopo il push nella risposta di consegna; eventuali note successive entreranno nel prossimo lotto, senza push separato di soli md.
