# Bug fix — aggiornamento verificato e prossimi lotti

Data: 2026-10-25. Questo rapporto conserva la fase iniziale di analisi e pianificazione. Aggiornamento successivo: piano approvato ed eseguito per i soli incontri boss; [prove attuali](2026-10-25-b10-incontri-boss-verifica.md). Rapporto precedente: [quadro iniziale](2026-10-25-bugfix-readiness.md); le istruzioni storiche per eseguire B9 non sono il prossimo passo.

## Risultato atteso e stato osservato

Definire piccoli lotti eseguibili per B10 e dipendenze, con evidenze, criteri di accettazione e decisioni esplicite. Nessuna implementazione autorizzata dalla richiesta corrente.

Durante la lettura il repository è passato dal branch B9 a `main`, poi al merge locale `c713fc6` di B9. Sono modifiche esterne a questa attività: non è stato eseguito alcun checkout, staging, commit, merge, push o comando Vercel da questa analisi. La pubblicazione remota di B9 non viene certificata qui. File locali e non tracciati preservati.

## Bug pertinenti verificati in questa fase

| ID | Stato attuale / prova | Causa verificata | Decisione o limite | Lotto |
|---|---|---|---|---|
| B9 | Guardia helper e chiamante correnti presenti; Torre bloccata a livello1 e ammessa a livello8 nella fixture; tre regressioni B9 passano | `resolveBattleZone`, attesa ready e guardia prima di pickEnemy/Fight | QA e build del fix documentate da altra attività, non ripetute qui | Non riaprire; integrazione esterna già comparsa localmente |
| B4/oggetti | Riprodotto con FakeStorage: Fucile da Caccia equipaggiato con inventario vuoto | EquipModal filtra il catalogo solo per slot; updateSave/applySaveView accettano l'assegnazione senza possesso | Duplicati, copie condivisibili/esclusive, preesistente ancora da decidere | Possesso prima dei bonus |
| B10/bonus | Riprodotto: prima e dopo l'arma ATK19/HP100/DEF11/SPD24 | playerBattleStats riceve soltanto Card; Battle non passa equipaggiamento | HP prima/dopo ×5, critico aggiuntivo/limiti e snapshot da approvare | Lotto bonus distinto |
| B10/incontri e oggetti | Lettura statica: nessun ruolo boss; resolveVictory usa12% globale e catalogo intero | pickEnemy uniforme nel pool; premi senza contesto zona/boss | Boss Torre Stepan, ripetizioni illimitate e frequenza5% scelti ora; specifica completa da approvare | Incontri, poi ricompense separate |
| B10/pozioni | Lettura statica: premio presente, arena offre attacco/abilità/fuga | Nessun comando di consumo nell'arena | Cura e costo in azioni non definiti | Lotto autonomo |
| B11 | Fixture del percorso XP/Fragment di vittoria: dailyTasks resta vuoto; pannello legge fonte legacy | Mancato avanzamento nel percorso verificato; readJSON(KEYS.tasks) invece del dato canonico | Non prova l'assenza di ogni possibile motore altrove; giorno, contatori e premio da definire | Lotto giornaliere autonomo |
| B4/carte | Fixture: addCards aggiunge senza spendere Fragment | Aggiunta libera del livello dati, coerente con pulsante del dettaglio | Scelta di prodotto distinta; nessuna rimozione automatica | Fuori dai lotti oggetti |

Nessun nuovo difetto di perdita o duplicazione di dati/valuta riprodotto nel perimetro. Non equivale a certificare tutti i percorsi del gioco. B6 non riaperto.

## Sequenza proposta

1. **Incontri boss:** [specifica B10 boss](../specs/2026-10-25-b10-boss-design.md) approvata esplicitamente; [piano esecutivo](../plans/2026-10-25-b10-incontri-boss.md) scritto con writing-plans e auto-revisionato, da rivedere prima dell'esecuzione. Approccio per zona, boss5%, normali95%, ripetibilità illimitata. Primo lotto tecnico circoscritto; nessuna implementazione né attivazione di premi/bonus da questa pianificazione.
2. **B4/possesso:** definire regola di assegnazione e trattamento non distruttivo degli oggetti preesistenti; controlli nel livello dati e nella UI. Nessuna cancellazione o assegnazione retroattiva inventata. Verificare compatibilità con i nomi sconosciuti già conservati dal salvataggio.
3. **Ricompense per zona e ruolo:** applicare percentuali/rarità già approvate, al massimo un oggetto, dopo decisione su scelta entro rarità e duplicati. Dipende dalla classificazione degli incontri; se il trattamento dei premi richiede una migrazione, task singolo separato. Provare assenza di premi duplicati e corretta persistenza senza toccare dati reali.
4. **B10/bonus:** applicare solo equipaggiamento utilizzabile secondo il punto2, con formule approvate e regressioni B6. Non dipende obbligatoriamente dal punto3 se l'inventario preesistente è utilizzabile; nessun anticipo dei bonus durante il lotto possesso.
5. **Pozioni:** specifica distinta per cura, costo di azione, piena vita, consumo e comportamento in sola lettura. Non assumere la regola di Rigenerazione.
6. **B11/giornaliere:** specifica distinta per eventi, contatori, giorno/fuso, prerequisiti e assegnazione unica dei premi. Separare eventuale evoluzione del formato dal collegamento UI.

Il punto1 prepara il prossimo singolo tema già indicato nelle note, senza subordinare tutta la correzione bonus alla creazione dei boss. I punti2/4 possono precedere il punto3 se concordato. Nuove priorità richiedono un motivo concreto, non un audit generale.

## Decisioni da chiudere in ordine

- Specifica incontri approvata, incluse Foresta/Matteo e Città/Cesarini, Torre/Stepan e conservazione di Bruno/Umberto come normali. Rivedere ora il piano prima di un'eventuale richiesta di esecuzione.
- Possesso: copie, duplicati, oggetti equipaggiati senza inventario ed elementi fuori catalogo. Non cambiare salvataggi prima della decisione.
- Ricompense: selezione entro la rarità e trattamento duplicati; percentuali già approvate conservate.
- Bonus: ordine di applicazione HP e ×5, critico naturale/garantito, limiti e momento di acquisizione dello snapshot. Nessuna formula inventata in questo rapporto.
- Pozioni e giornaliere solo nelle rispettive specifiche.

## Verifiche eseguite ora

- `node --import tsx --test tests/battle.test.ts tests/battle-stats.test.ts tests/equipment-stats.test.ts tests/state.test.ts tests/store.test.ts`: **58/58**, zero fallimenti. Baseline corrente, non test dei futuri fix.
- `node --import tsx /private/tmp/cardgame-b10-planning-current-probe.mts`: riproduzioni B4/B10, percorso vittoria B11, pool correnti e guardia B9 superati come assert diagnostici; **solo FakeStorage**. Il successo della fixture conferma il difetto osservato, non la sua correzione.
- Primo tentativo tramite CLI tsx bloccato da EPERM sul socket IPC del sandbox; esecuzione risolta con il loader Node, senza escalation o cambi al progetto.
- Letture mirate di chiamanti, funzioni, test, metodo e memoria. `package.json`: test/typecheck/build presenti, verify/verify:full assenti. `vercel.json`: blocco globale deploymentEnabled=false presente.

Non eseguiti qui: suite completa, typecheck, build, nuova sessione browser e verifiche remote. Modifiche solo documentali; i controlli di implementazione restano pianificati e non vengono dichiarati superati.

## Esecuzione successiva, recupero e pubblicazione

La specifica è stata approvata e `superpowers:writing-plans` applicata: piano con firme/file/test esatti, checklist rosso→verde e auto-revisione di copertura. Conservare metodo diretto e sequenziale. Dopo revisione del piano, solo una richiesta successiva può avviare il lotto: questa conversazione resta di sola pianificazione.

Il piano deve prevedere branch `work/<lotto>`, un commit per correzione con codice/test/memoria, test mirati e verifica finale proporzionata; prima del merge una sola suite, typecheck e build sul codice finale. Usare git revert per un eventuale ripristino del codice, mai cancellare salvataggi o chiavi legacy. Se cambiano i file pertinenti, aggiornare solo l'analisi coinvolta. Niente tentativi ripetuti alla cieca in caso di fallimento.

Schema, valuta e regole richiedono approvazione; nuovi lotti visivi Risonanza richiedono revisione prima del merge. Solo GitHub, deploymentEnabled=false prima del push, merge --no-ff e unico push autorizzato con verifica SHA/stati; nessun secondo push di sole note. Nessun Vercel o dichiarazione di sito aggiornato.

Punto di ripresa: leggere questa nota, la specifica approvata e il piano del solo lotto incontri; raccogliere la revisione del piano senza implementare automaticamente. Non rieseguire il piano B9 già implementato e non iniziare il lotto bonus.
