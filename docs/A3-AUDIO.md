# A3 — Recupero dell’audio della carta

2026-10-24, branch `work/audit-a3-card-audio`, base pubblicata `cf2bffb`. Richiesta dell’utente: lavorare progressivamente sui bug di BUG-RILEVATI.md. A3 era il prossimo intervento indicato dal registro e dalla roadmap.

## Difetto e risultato

`CardDetail` avviava l’MP3 da un effetto; se il browser rifiutava `play()`, il catch nascondeva soltanto il visualizzatore. Non c’era un comando per riprovare.

Ora il blocco è esplicito e il comando **Riproduci audio** chiama `play()` direttamente nello stesso gesto, sul medesimo elemento. Gli stati distinguono preparazione, caricamento, riproduzione, blocco autoplay, errore del file e fine del brano. Durante caricamento/riproduzione il comando è disabilitato; a fine brano offre il riascolto. Un MP3 assente produce un messaggio e una riprova, senza essere confuso con un blocco del browser.

`lib/card-audio.ts` isola questo ciclo di vita: un elemento per carta, nessun timer prima del play manuale, nessuna sovrapposizione, listener rimossi e risorsa rilasciata all’uscita. Promise tardive non aggiornano una carta dismessa e non sovrascrivono un tentativo successivo. Per la carta con trasformazione, l’avvio resta al termine della sequenza già esistente; il comando attende la preparazione.

File funzionali: `components/CardDetail.tsx`, `components/redesign/catalog.css`, `lib/card-audio.ts`, `tests/card-audio.test.ts`. Nessuna modifica a provider, salvataggi, combattimento, evocazioni, dipendenze o impostazioni del browser. Non è stata implementata la pausa/mute di A6 né ripristinato il suono gacha di R1.

## Verifiche eseguite

- `node --import tsx --test tests/card-audio.test.ts`: 8 test superati. Rifiuto NotAllowedError e ripresa sincrona; clic ripetuti; cleanup e risposte tardive; fine/riascolto; errore file e nuovo caricamento; errori sincroni; tentativo vecchio dopo pausa esterna; AbortError/evento media error. La suite completa successiva include anche il controllo aggiunto sul cleanup in errore.
- `npm test`: **188/188**; `npm run typecheck`, `npm run build`, `git diff --check` riusciti. Suite eseguita con permessi per l’IPC locale di tsx; warning build già noto sulla root inferita dal lockfile esterno. Dev fermato durante la build e riavviato sulla stessa porta.
- Browser integrato, scheda reale su origine QA separata: Il Trio Tarallo riceve davvero il rifiuto autoplay; mostra il messaggio, il clic avvia la riproduzione e il visualizzatore. Navigazione interna a Michele Castaldo, il cui MP3 è assente: messaggio di audio non disponibile. Nessuna azione sulla collezione o sul saldo.
- Secondo percorso reale: Michele e Cesarini completa la trasformazione, mostra il comando dopo il rifiuto, riprende al clic; poi navigazione alla galleria. Console di quel percorso senza errori/warning. L’errore di risorsa nel caso dell’MP3 assente è atteso e non è presentato come assenza di errori di rete.
- Laboratorio locale con bundle del controller reale, primo NotAllowedError simulato e successivo `HTMLAudioElement.play()` reale: `paused=false`, tempo da **0,17 a 5,42 secondi**. “Lascia la carta” chiama dispose: `paused=true`, attributo src rimosso. Nessun salvataggio o impostazione browser coinvolti. HTML/bundle/screenshot fuori dal repository; esbuild era già presente nelle dipendenze transitive, nessuna installazione.

## Limiti e prossimo intervento

Non verificata una matrice di dispositivi Safari/iOS fisici; non misurata l’uscita degli altoparlanti. La prova media verifica stato e tempo reali, non un ascolto umano. Fine/riascolto e molte condizioni di errore sono coperte automaticamente, senza attendere un brano intero nel browser.

A3 chiuso nel registro; A6 pausa/silenziamento e R1 audio evocazioni restano aperti. Prossimo task singolo A4: ricontrollare il ciclo di vita delle evocazioni attuali considerando R1, senza supporre che il vecchio helper sia ancora il percorso attivo. Un solo push di main con codice e memoria; risultato remoto verificato dopo il push e comunicato nella risposta, senza secondo push documentale.

## Aggiornamento durante R1/A4

Il controller condiviso conserva ora error/blocked/ended se il media emette pause in ritardo; tre regressioni aggiunte, 191 test complessivi superati. Questo evita che un MP3 assente perda il proprio messaggio di errore. Non aggiunge pausa/mute al dettaglio (A6 aperto). Prove in [A4-EVOCAZIONI-AUDIO.md](A4-EVOCAZIONI-AUDIO.md).
