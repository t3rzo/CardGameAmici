# B4 — possesso equipaggiamento: verifica e proposte

Data: 2026-10-25. Base `cf53bc4`, worktree Gameplay `/Users/afppar017/.codex/worktrees/b10-incontri-boss/cardgame`, branch di sola analisi `work/b4-possesso-proposta`.
Skill: systematic-debugging per i riscontri; brainstorming per le regole proposte. Richiesta: nessuna implementazione, merge, push o deploy. Nessun commit nuovo da questa fase.

## Risultato atteso

Dimostrare dove mancano i controlli di possesso e proporre regole comprensibili per duplicati e assegnazioni preesistenti, preservando tutti i salvataggi. Una proposta non è una regola già approvata né un fix concluso.

## Catena verificata

- `components/EquipModal.tsx`, EquipModal: elenca EQUIPMENT filtrato soltanto per slot, non per inventario o quantità disponibili.
- `components/CardDetail.tsx`, equip: scrive lo slot tramite game.updateSave e mostra successo; non verifica possesso dell'oggetto o della carta. I pulsanti degli slot restano apribili anche quando la carta non è posseduta; la vista nasconde gli oggetti in quel caso, non impedisce la scrittura.
- `lib/game/store.ts`, updateSave → `lib/game/state.ts`, applySaveView: confronta i nomi degli slot e li scrive, senza validare inventario, numero di assegnazioni, carta o corrispondenza fra nome e slot canonico.
- `lib/save.ts`: inventario come string[], assegnazioni separate per carta/slot; parser conserva nomi sconosciuti e duplicati, senza fare deduzioni sul possesso. `lib/migrate.ts` migra separatamente equipped e inventory: non esiste una prova della provenienza degli oggetti assegnati.
- `saveView`/`itemsView` risolvono i nomi nel catalogo, nascondendo gli sconosciuti nella vista; i loro valori persistenti restano conservati. I bonus si leggono dal catalogo, non da valori arbitrari salvati nell'oggetto storico.
- `components/Battle.tsx`, finish: il ritrovamento aggiunge una voce all'inventario, anche se quel nome esiste già. Equipaggiare e rimuovere uno slot non modifica il totale dell'inventario.

## Riproduzioni eseguite ora

Tutte con FakeStorage e dati sintetici, senza aprire o modificare salvataggi reali. La UI è stata letta staticamente, non riprovata nel browser in questa fase.

| Caso | Risultato osservato |
|---|---|
| Inventario e collezione vuoti | updateSave salva Pugnale da Cucina nello slot di Michele; nessuna proprietà o acquisizione richiesta |
| Una copia, due carte possedute | Entrambe ricevono lo stesso Pugnale, inventario ancora di una voce: nessuna prenotazione/limite |
| Due copie più nome sconosciuto | Le tre voci restano dopo equipaggiamento, rimozione, riapertura e parse; la vista mostra le due note |
| Vecchio equipaggiamento senza inventario | L'oggetto noto è visibile; oggetti/carte fuori catalogo restano salvati anche dopo un normale aggiornamento XP |
| Arma passata allo slot armor tramite API | Assegnazione accettata e visibile dopo riapertura; filtro UI insufficiente come protezione del livello dati |
| Migrazione legacy, arma assegnata e inventario vuoto | Assegnazione conservata, inventario resta vuoto: nessuna copia viene ricostruita o regalata |

Il caso slot errato è stato riprodotto tramite API: non è una prova che la UI onesta lo generi. I casi di copia condivisa sono comportamenti attuali: diventano difetti di quantità solo dopo l'approvazione del modello di possesso. La mancanza del controllo dell'inventario è invece confermata indipendentemente dal modello scelto.

## Due approcci possibili

| Approccio | Regola | Vantaggio | Costo/tradeoff |
|---|---|---|---|
| Copie contate, consigliato | Ogni voce duplicata è una copia; ogni assegnazione contemporanea richiede una copia | Duplicati utili, quantità già rappresentate nello schema v1 | Serve contare assegnazioni e risolvere il preesistente incoerente |
| Sblocco condiviso | Basta possedere un nome per assegnarlo a tutte le carte | Regola e controlli più semplici, nessuna contesa | I duplicati non ampliano l'uso; un'eventuale conversione/potenziamento sarebbe nuova economia da progettare separatamente |

Non propongo istanze uniche con ID, livelli o usura: richiederebbero nuove regole e potenzialmente una migrazione, senza necessità per gli oggetti identici attuali. L’utente ha scelto esplicitamente le copie contate: una copia posseduta per assegnazione contemporanea, duplicati come copie aggiuntive. L’utente ha successivamente confermato anche la conservazione da regolarizzare senza copie gratuite o futuri bonus fino alla risoluzione.

## Modello scelto: copie contate; dettagli operativi proposti

- Un oggetto trovato è una copia aggiuntiva. Nessuna deduplicazione, vendita, conversione in valuta o aumento automatico dei bonus.
- Due Pugnali consentono due assegnazioni contemporanee; una sola copia non può coprire due carte.
- L'inventario rappresenta il totale posseduto, incluso ciò che è equipaggiato. L'assegnazione prenota una copia, non la elimina dall'inventario. La rimozione libera la prenotazione e non aggiunge una nuova voce: evitare duplicazioni da equipaggia/rimuovi.
- Una carta può occupare soltanto i suoi slot canonici; più copie dello stesso oggetto non sommano bonus nello stesso slot.
- Nuove assegnazioni solo a carte possedute, con oggetti del catalogo, slot corretto e copie disponibili. Confermare lo stesso oggetto nello stesso slot è un'operazione senza effetti aggiuntivi.
- Sostituzione e conteggio coerenti in un'unica modifica dello stato: nessun rilascio o consumo parziale se l'operazione fallisce.
- Il controllo deve coprire ogni scrittura di nuovi slot nel livello dati, non soltanto il modale. I normali aggiornamenti XP non devono essere bloccati da vecchi dati incoerenti rimasti invariati.

## Preesistente: direzione confermata, dettagli da rivedere

Non possiamo distinguere un oggetto ottenuto lecitamente da uno scelto gratis nel vecchio catalogo: manca uno storico delle acquisizioni. Non cancellare, non convertire e non aggiungere copie per deduzione.

| Dato preesistente | Trattamento proposto |
|---|---|
| Oggetto noto, slot corretto, carta posseduta, assegnazioni entro le copie | Mantenere utilizzabile e conteggiare la prenotazione |
| Oggetto assegnato ma zero copie in inventario | Conservare lo slot nei dati e segnalarlo come da regolarizzare; nessuna nuova assegnazione di quell'oggetto senza acquisizione |
| Assegnazioni superiori alle copie | Conservare tutte le assegnazioni; non scegliere automaticamente quale carta ha precedenza. Richiedere una scelta dell'utente prima di considerarle utilizzabili con i futuri bonus |
| Oggetto sconosciuto, slot errato o carta non posseduta/fuori catalogo | Conservare il dato, senza renderlo una nuova assegnazione valida o applicarne bonus; prevedere rimozione esplicita senza distruggere altre voci |

L’utente ha confermato esplicitamente: assegnazioni non coperte conservate e da regolarizzare, senza copie gratuite né futuri bonus finché non si acquisiscono le copie mancanti o si scelgono le assegnazioni da mantenere. Nessuna precedenza automatica. Non è stata scelta la sanatoria che regala copie per rendere validi tutti gli slot preesistenti. I bonus equipaggiamento non funzionano ancora nel combattimento corrente: non implementare adesso quel lotto per dimostrare B4.

La conservazione non deve essere una migrazione distruttiva: al caricamento nessuna pulizia automatica o scrittura di sanatoria. Un futuro fix dovrà permettere rimozioni/risoluzioni esplicite e mantenere le chiavi legacy e le copie di recupero.

## Criteri del futuro fix, dopo approvazione delle regole

1. Inventario vuoto: nessuna nuova assegnazione, saldo e salvataggio invariati al rifiuto.
2. Una copia, due carte: solo una assegnazione contemporanea; due copie permettono entrambe.
3. Assegnazione ripetuta allo stesso slot idempotente; sostituzione/rimozione non crea né perde copie.
4. Carta non posseduta, nome sconosciuto e slot errato rifiutati anche passando dal livello dati.
5. Salvataggi vecchi e nomi sconosciuti conservati; aggiornamenti XP/ricompense non ripuliscono o bloccano arbitrariamente il preesistente.
6. UI e livello dati concordi; la UI non dichiara successo quando l'assegnazione è rifiutata.
7. Nessuna modifica a schema, valuta, incontri boss, bonus di combattimento, pozioni o aggiunta gratuita delle carte.

## Comandi ed esiti attuali

- `node --import tsx /private/tmp/cardgame-b4-possession-probe.mts`: sei casi riprodotti/confermati, assert diagnostici passati. Il successo del probe dimostra lo stato attuale, non la correzione.
- `node --import tsx --test tests/state.test.ts tests/store.test.ts tests/save.test.ts tests/migrate.test.ts`: **81/81 PASS**; baseline di compatibilità, non nuovi test B4. Log `/private/tmp/cardgame-b4-baseline.log`.
- Non eseguiti: browser B4, suite completa, typecheck/build. Nessun codice cambiato; non sono necessari per questa sola analisi/documentazione.

## Prossimo passo e ambito

Modello, direzione sul preesistente e intera [specifica](../specs/2026-10-25-b4-possesso-design.md) approvati dall’utente. [Piano](../plans/2026-10-25-b4-possesso-equipaggiamento.md) scritto con writing-plans e auto-revisionato; da rivedere prima di eseguire, nessuna implementazione. La successiva autorizzazione GitHub/Vercel vale dopo implementazione B4 verificata, non per questa fase. Non avviare l'implementazione con un'approvazione della sola direzione. File candidati futuri: state/store, GameProvider, EquipModal e sola funzione equip di CardDetail; test state/store. Coordinare CardDetail/GameProvider con l'altra chat audio prima di modificare quei componenti. Nessun aggiornamento concorrente della memoria Interfaccia o dei registri comuni.
