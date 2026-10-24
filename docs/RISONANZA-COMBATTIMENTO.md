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
