# Risonanza — rarità e rivelazione

Lotto del 2026-10-24, branch `work/risonanza-rarity-reveal`, base main `cadc970`. Richiesta diretta dell’utente; revisione visiva completata e lotto approvato per merge/pubblicazione il 2026-10-24, con canzone alla scoperta. Verifiche complete e integrazione autorizzata documentate in [A4-EVOCAZIONI-AUDIO.md](A4-EVOCAZIONI-AUDIO.md).

## Problema e risultato atteso

Le viste Risonanza non applicavano le animazioni legacy delle rarità. Il risultato singolo usava una colonna estesa e una foto alta 160 px, producendo un ritaglio orizzontale. Ripristinare l’identità delle carte in tutte le viste attive e valorizzare la scoperta senza cambiare estrazioni o salvataggi.

## Interventi

1. `lib/rarity-presentation.ts`, `components/redesign/CardAura.tsx` e `card-aura.css`: presentazione condivisa. Colori delle otto rarità, metallo dorato leggendario, riflessi esotici, arcobaleno/foil mitico, luce e orbita segreta; Netrunner con scansione e circuiti ciano/magenta/giallo. Netrunner è l’identità di Michele e Cesarini, **rarità canonica Segreto invariata**. Cornice indipendente, nessun filtro animato applicato ai volti.
2. Integrazione in Gallery, CollectionView, CardDetail, Risonanza, RisonanzaPanels e carta alleata di Battle. Nel dettaglio rimane la trasformazione iniziale comune→Netrunner e il precedente ciclo audio A3. Le miniature mantengono la cornice, senza superfici animate. Gli avversari non diventano carte di rarità inventate.
3. `SummonReveal.tsx` e `summon-reveal.css`: carta 3:4 con larghezza massima 270 px, ingresso prospettico, aura/reveal secondo l’identità e decodifica Netrunner. X10 nell’ordine ricevuto, una carta alla volta, Mostra tutte e riesame dal riepilogo; nessun ordinamento che alteri il risultato. Escape/chiusura sempre disponibili, focus restituito al pulsante evocazione e annunci accessibili. Regole reduced-motion conservano la resa statica.

## Verifiche eseguite

- `node --import tsx --test tests/gacha.test.ts tests/store.test.ts`: **36/36 superati**. Controlli esistenti di costo, persistenza atomica, garanzia x10, errori e conflitti.
- `npm run typecheck`: superato. `git diff --check`: superato.
- Confronto sorgente: calcoli/gestori/timer di Fight e lifecycle audio di CardDetail invariati; l’orchestrazione summon mantiene una richiesta, lock e cleanup originali, con sola gestione aggiuntiva del focus.
- App reale: 25 cornici corrette (5 mitiche, 1 segreta standard, 1 Netrunner e le altre rarità), filtro Mitico, dettaglio Netrunner trasformato e immagine caricata. Nessun overflow orizzontale nella galleria desktop osservata.
- Laboratorio fuori repo con componenti reali: x1, tutti i dieci passi x10, riepilogo da 10 elementi, salto, riesame Netrunner, Escape e ritorno del focus. **Una sola richiesta per evocazione**, anche passando tra le viste. Carta principale 270×360 px, riepilogo con rapporto 0,75 per tutti gli elementi.
- Collezione e pannello rapido reali montati nel laboratorio con provider dimostrativo in memoria, senza storage: 25 immagini/cornici e label corrette; foto del pannello caricate. Un errore iniziale dei percorsi immagini del solo laboratorio è stato corretto prima della verifica finale.
- Screenshot desktop e viewport iframe **390×844 / 320×844**, inclusa collezione mobile. Reduced-motion: stylesheet canonico applicato nel laboratorio con media query forzata; carta, cornice, superficie e testo hanno `animation-name: none` e opacità 1. Nessuna preferenza del sistema o browser modificata.
- Esportazioni QA prima/dopo la navigazione: **identiche byte per byte**. L’importazione di una fixture nel QA preesistente è stata respinta dal controllo automatico per il rischio di sostituire il salvataggio e non è stata eseguita; usato il laboratorio in memoria. Salvataggio utente e produzione intatti.

## Integrità e limiti

Provider, store, schema/chiavi/backup, catalogo, probabilità, statistiche, ricompense e audio non modificati; nessuna dipendenza o configurazione di deploy aggiunta. Le carte continuano a essere persistite prima della presentazione: saltare o chiudere non assegna nuovamente le carte.

Il laboratorio usa risultati deterministici solo per verificare tutte le identità, senza alterare RNG o provider dell’app. Nessuna pescata costosa o importazione nel salvataggio reale per forzare una mitica. Nessuna prova su telefoni fisici; la variante reduced-motion è una prova CSS isolata, non una matrice di sistemi operativi. Dopo approvazione: suite completa 191/191, typecheck/build superati e audio R1/A4 ripristinato con lifecycle verificato. Il dettaglio conserva il proprio comportamento A3.

## Revisione

Anteprima locale del progetto sulla porta 3103. Laboratorio interattivo con dati esplicitamente dimostrativi sulla porta 3102, percorso `/rarity-qa/index.html`; collezione `/rarity-qa/collection.html`. Screenshot e fixture sono esterni al repository. Revisione visiva approvata dall’utente; autorizzato il rilascio in main, senza cambiare impostazioni di deploy. Il laboratorio visivo precedente documenta la fase precedente all’aggiunta dell’audio; nuovo laboratorio audio separato, sempre senza storage.
