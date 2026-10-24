# Risonanza — combattimento e pannelli (2026-10-24)

Lotto locale `work/risonanza-battle-panels`, base `aa37832`. Collezione e backup approvati visivamente dall’utente. Questo lotto richiede revisione prima di merge e deploy; nessun push o preview remota.

## Risultato e criteri

Portare arena, comandi, registro, esiti e pannelli esistenti nel linguaggio Risonanza, conservando selezione delle zone, timer, controlli dei turni, abilità, statistiche, premi e accesso al salvataggio. Arena come fulcro: fotografie reali contrapposte, HP ametista/rosa, comando principale oro; cronaca più discreta. Palette e font già approvati, nessuna nuova dipendenza o immagine generata.

- `components/Battle.tsx`: cambia la presentazione; HP con nomi accessibili, stato del turno, ricarica esplicita. Esito in dialogo nativo, con gli stessi percorsi riprova/zona successiva/evocazioni; Escape non scarta l’esito, come il precedente overlay privo di chiusura libera.
- `components/redesign/combat.css`: arena, comandi nel flusso della pagina, log e risultati; adattamenti 950/580 px. Animazioni di colpo e danno legate alle azioni, coperte dalla regola movimento ridotto già presente.
- `CatalogFrame.tsx` e `PresentationGate.tsx`: `/battle` usa la cornice premium, senza un secondo provider. Backup raggiungibile dal collegamento nel footer a `/collection#save-tools`.
- `RisonanzaPanels.tsx` e `panels.css`: pannelli nativi per task giornalieri e collezione, disponibili nell’intestazione condivisa di galleria/dettaglio, collezione e combattimento. Stessi task, premi mostrati e lettura `KEYS.tasks` del vecchio Shell; carte, ordine e punti dai medesimi helper. Nessun riscatto aggiunto. Chiusura con pulsante, Escape o sfondo; focus restituito al comando di apertura.

## Verifiche eseguite

- `npm run typecheck`: riuscito, anche dopo le rifiniture finali.
- `node --import tsx --test tests/battle.test.ts tests/battle-stats.test.ts tests/collection.test.ts`: 13 test superati. Danni/critici, statistiche di tutte le carte, moltiplicatore HP, nemici/zone, XP/livelli, premi/drop, sconfitta e collezione.
- Confronto testuale del blocco Fight da `const game = useGame()` fino a `const canAct`: identico a HEAD precedente. Selezione nemico, chiave del round e gestore riprova conservati; nessuna modifica in provider, SaveTools o `lib/`.
- Browser QA su `localhost:3103`, separato dall’anteprima `127.0.0.1`: carta scelta dal pannello, abilità Scudo, ricarica 4→2→pronta, attacchi e variazioni HP, comandi disabilitati tra turni, sconfitta, riprova, zona Città di Napoli, fuga riuscita con ritorno a `/summon`; vittoria con Marco e Cesarini e visualizzazione +20 XP/+10 Fragment. Nessuna azione di combattimento eseguita sui dati dell’utente.
- Backup QA iniziale scaricato prima degli scontri. Ripristino tramite importazione esistente, poi nuovo export: identico byte per byte all’iniziale. Copia precedente recuperabile conservata dalla procedura normale; file di verifica fuori dal repository.
- Pannelli: contenuti reali, collegamento carta→combattimento, Tab verso la carta nel dialogo, Escape e ritorno del focus corretti. Overflow desktop assente; log QA acquisiti senza errori/warning. Corrette durante la prova la disposizione dei sottotesti e la restituzione del focus dopo chiusura.
- Screenshot desktop e controllo visivo mobile in iframe a 390 e 320 px: nomi lunghi, HP, zona e comandi leggibili, navigazione inferiore distinta dalle azioni. Anteprima utente lasciata aperta con Il Trio Tarallo già selezionato; nessun attacco. Screenshot fuori dal repository nella cartella artefatti `risonanza-combattimento`.

## Limiti e prossimo passo

Le interazioni dei pannelli sono state provate su desktop: il controllo UI disponibile non raggiunge i comandi dentro l’iframe mobile. Nessuna prova su dispositivi fisici o con preferenza di sistema movimento ridotto. Level-up e pulsante zona successiva non esercitati nel browser; i calcoli sottostanti passano i test esistenti. Nessuna correzione dei bug di dominio preesistenti in questo lotto.

Build e suite completa riservate al controllo prima del merge. `check-assets.mts` dell’utente intatto ed escluso. Memoria e codice nello stesso commit locale. Prossimo passo: revisione visiva del lotto; solo dopo il via libera, verifiche complete e integrazione dei lotti Risonanza autorizzati. Nessun cambio a configurazione Vercel, accessi o produzione.


## Perfezionamento dell’esperienza (2026-10-24)

Richiesta successiva: combattimento più sofisticato, bello da vedere e da giocare. Branch `work/risonanza-combat-experience`, base `32fba22`; questa sezione descrive la versione attuale, che sostituisce la presentazione iniziale. Revisione prima di merge e deploy.

Criteri: una scena di duello basata sulle carte degli Amici, feedback leggibile per ogni azione, informazioni reali per scegliere la mossa e comandi accessibili su mobile. Conservare salvataggi, statistiche, sequenza dei turni, disponibilità delle abilità, probabilità, danni e premi.

- Battle/combat.css: carte inclinate con profondità e pedana, foresta/città/torre disegnate in SVG/CSS, avanzamento dell’attaccante, risposta al colpo e bagliore di cura; numeri degli impatti e HP con scia. Nessun asset generato o dipendenza aggiunta. Effetti legati agli eventi e coperti dalla regola globale `prefers-reduced-motion`.
- Console: intervalli di danno ottenuti da `calcDamage` con RNG deterministici, arrotondamenti dell’abilità identici a quelli effettivi; nessun numero casuale consumato dalla previsione. La cura mostra solo HP recuperabili fino al massimo. Statistiche nemiche, iniziativa e rotazione disponibili nei dettagli nativi; cronaca espandibile e ultima azione sempre visibile.
- Interazioni: stessa azione con un clic; comandi bloccati tra turni e quando gli HP raggiungono zero, durante i 400/600 ms di risoluzione già esistenti. Il nuovo `actionReady` è un filtro UI; non modifica o sostituisce i gestori né risolve tutti i possibili problemi di dominio. Il blocco originale di Fight, dallo stato fino a `canAct`, è testualmente identico alla base.
- Informazioni affidabili: Scudo, Rapidità, Colpo Critico e Trappola sono già prive di effetto nell’engine attuale. La UI ora spiega che consumano il turno e avviano la ricarica senza applicare l’effetto, conservando il comportamento. Il feedback di Furia usa “Colpo potente”, evitando di scambiare qualsiasi abilità potenziata per un critico garantito.
- Mobile: intestazione compatta limitata al combattimento, comandi con nome/stima/ricarica; descrizioni complete nei dettagli, avviso delle abilità non attive sempre visibile. Carte più compatte sui viewport bassi, fuga separata dalla navigazione inferiore.

Verifiche eseguite:

- `node --import tsx --test tests/combat-presentation.test.ts tests/battle.test.ts tests/battle-stats.test.ts`: 13/13 superati, inclusi 4 nuovi test su stime/arrotondamenti, cura piena/parziale, abilità non attive e blocco UI a HP zero. `npm run typecheck` finale e `git diff --check` riusciti. Primo typecheck: spread di una union di tuple non accettato nel nuovo test; corretto con argomenti espliciti.
- Browser QA: Furia 135 danni entro 135–202, HP nemico zero e tutti i comandi disabilitati prima del dialogo, vittoria +35 XP/+16 Fragment; con Stepan e Cesarini, Furia 22 entro 15–22 e attacco base 10 entro 10–15. Ricarica 2→1→pronta, abilità non attiva esplicita, HP aggiornati, dettagli tattici aperti da tastiera e cronaca consultata. Cambio alla Città di Napoli con scenario e iniziativa nemica corretti. Tab da attacco ad abilità, focus visibile, overflow desktop assente.
- Salvataggio QA esportato prima degli scontri e ripristinato tramite l’importazione esistente. Nuovo export identico byte per byte all’iniziale; nessuna azione di combattimento sui dati dell’utente. Console QA acquisita senza errori/warning. La scheda utente conservava il vecchio modulo dev: reload prima dell’anteprima, poi selezione del Trio Tarallo dalla collezione senza attaccare; saldo 22 Fragment osservato prima/dopo.
- Screenshot e critica visiva su desktop, iframe 320×844 e 390×844: corrette una stima che andava a capo e la densità verticale; nelle versioni finali attacco/abilità/fuga sono sopra la navigazione inferiore. File nella cartella artefatti `risonanza-arena`, fuori repository. Nessuna fixture committata; `check-assets.mts` intatto.

Limiti: prove mobile visive, interazioni provate su desktop; nessun dispositivo fisico o attivazione manuale di movimento ridotto. Cura positiva testata come calcolo, nel browser vista la previsione +0 a vita piena; esiti di sconfitta/riprova/fuga già collaudati nella versione iniziale, non ripetuti qui con gestori invariati. Build/suite completa al passaggio prima del merge. Nuove meccaniche ed effetti delle abilità richiedono un lotto di regole distinto. Prossimo passo: revisione della nuova arena; nessun push, merge o deploy anticipato.
