# R1/A4 — canzone alla scoperta della carta

Il 2026-10-24 l’utente approva rarità e nuova evocazione (`6ba3ee3`), richiede la canzone al risultato e autorizza test completi, merge main e pubblicazione GitHub/Vercel. Base `cadc970`, branch `work/risonanza-rarity-reveal`.

## Comportamento e accettazione

- `SummonReveal` monta `SummonCardAudio` soltanto nella carta in primo piano, non nelle miniature. Tentativo automatico quando la carta compare; una sola canzone a volume 0,7. Pausa/ripresa sincrone al clic; autoplay rifiutato e file mancante hanno messaggi distinti e riprova.
- Il componente è dentro la scena con chiave dell’indice: passaggio x10, duplicati consecutivi, riepilogo, chiusura/Escape e unmount rilasciano il vecchio media prima del successivo. Il riepilogo è silenzioso; riesaminare una carta ne riavvia la canzone.
- Riutilizzato `createCardAudio` di A3, senza richiamare l’helper legacy `playCardSound`. Rimozione listener, pausa, src rimosso/load e invalidazione dei tentativi tardivi restano centralizzati.
- Correzione emersa nel browser: un errore del media può essere seguito da pause; il controller ora conserva error/blocked/ended anziché cancellare il motivo della riprova.
- Nessuna modifica a provider/store, salvataggi/chiavi/backup, RNG, costi, catalogo, ricompense, combattimento, dipendenze o configurazioni di deploy. Il salvataggio precede sempre la presentazione.

## Verifiche eseguite

- `npm test`: **191/191 superati**, incluse 3 nuove regressioni sui pause tardivi dopo error/blocked/ended e le 8 precedenti del controller. In copia temporanea del controller precedente le nuove tre falliscono; i sorgenti di lavoro non sono stati deliberatamente alterati durante la prova negativa.
- `npm run typecheck`, `npm run build` e `git diff --check`: superati. Build unica dopo approvazione; warning preesistente sulla root Next inferita dal lockfile esterno. Server dev sospeso durante la build e ripristinato su 3103.
- Il wrapper shell dei test ha segnalato un nome variabile zsh riservato dopo la suite: log conferma 191 pass/0 fail. Suite non ripetuta per il solo wrapper.
- Laboratorio locale con componenti reali e media HTML reali, risultati deterministici e nessuno storage: evocazione x10 avvia Michele e Stepan, currentTime 0,02→23,11 s, volume 0,7; pausa reale a 23,18 s e ripresa; carta Netrunner avvia la propria traccia e la precedente risulta paused=true/src=null/disconnessa. Numero massimo di media in riproduzione osservato: 1.
- Mostra tutte ed Escape: zero elementi audio; log del media rilasciato con paused=true, src=null e active=0. Riesame Trio Tarallo ripristina la canzone. Le prove di transizione non mutano carte o valuta.
- Visita diretta senza gesto: autoplay realmente rifiutato e avviso corretto; clic Riproduci canzone avvia il media (paused=false, currentTime 0,176 s). Nessuna impostazione del browser modificata.
- Michele Castaldo: file MP3 assente già noto, errore reale seguito da pause; messaggio “Canzone non disponibile per questa carta” rimane visibile dopo la correzione. Il file non viene inventato o sostituito.

## Limiti e rilascio

Autoplay dipende dal browser: il comando manuale è parte del risultato verificato. Tempi/eventi del media reale non costituiscono una prova dell’uscita fisica dagli altoparlanti. Nessuna matrice di dispositivi fisici; A5 da misurare e A6 del dettaglio restano aperti. La pausa nelle evocazioni non modifica i controlli del dettaglio.

Codice, test e memoria viaggiano nello stesso rilascio. Dopo merge autorizzato, unico push main; verificare SHA remoto, Ready del progetto `gachamico` e dominio esistente `https://gachamico.vercel.app`. Gli esiti post-push si comunicano nella risposta e si registrano nel prossimo lotto, senza un secondo push documentale. Nessuna configurazione cambiata per il progetto legacy anch’esso collegato.
