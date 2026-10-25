# Bug fix — quadro verificato e punto di ripresa

Data: 2026-10-25. Repository: `/Users/afppar017/Desktop/cardgame`.
Baseline applicativa: `ec47d10b93106df1175fac28240535d4d546ea8d`; branch di analisi `work/audit-b10-equipaggiamento`.

## Stato e perimetro

Analisi e documentazione soltanto. Nessuna implementazione, installazione, migrazione, commit, merge, push o deploy autorizzati in questa fase. Esecuzione futura diretta e sequenziale, senza subagenti automatici.

All'avvio erano già modificati `PROGRESS.md`, `ROADMAP.md`, `docs/BUG-RILEVATI.md`; presenti anche `.agents/`, `check-assets.mts`, `skills-lock.json` non tracciati. Tutto preservato, nessuna pulizia o staging. I file applicativi non hanno differenze rispetto alla baseline. `vercel.json` conserva il blocco globale `git.deploymentEnabled: false`.

Scopo: B10 e le dipendenze necessarie B4/B9; B11 verificato soltanto nei punti già segnalati. B6 risulta concluso in Git e nella memoria aggiornata: non riaprire le abilità senza una regressione dimostrata. Le vecchie caselle generali della roadmap non certificano né annullano i fix specifici.

Skill usate: `using-superpowers` per il flusso; `systematic-debugging` per distinguere cause, riproduzioni e ipotesi; `brainstorming` per la specifica proposta. `writing-plans` applicata dopo l’approvazione della specifica B9 del 2026-10-25: piano operativo scritto separatamente e da rivedere, senza implementazione.

## Quadro compatto

| ID | Stato verificato oggi | Impatto / natura | Causa ed evidenza | Decisioni richieste | Dipendenze | Lotto proposto |
|---|---|---|---|---|---|---|
| B9 | Riprodotto nel browser QA sul componente reale; lettura statica del routing Next | Difetto tecnico rispetto ai livelli già mostrati; aggiramento della progressione | Battle sceglie la zona senza livello, chiama pickEnemy e monta Fight; select abilita tutte le zone | Specifica dei livelli e del blocco approvata; piano operativo da rivedere | Nessuna decisione su boss, rarità o formula bonus | L1, preparatorio a B10 |
| B4/equipaggiamento | Riprodotto tramite API/store in memoria; UI confermata staticamente | Mancanza di controlli di possesso; oggetti assegnabili senza inventario | EquipModal filtra solo lo slot; updateSave/applySaveView accettano il nuovo slot senza confronto con inventory | Oggetti già assegnati, copie condivisibili o esclusive, comportamento dei duplicati | Regola di possesso prima di rendere efficaci i bonus | L2 |
| B10/ritrovamenti | Confermato staticamente; requisito nuovo approvato nelle percentuali | Acquisizione incompleta rispetto alla progressione richiesta | resolveVictory usa12% globale e un catalogo unico, senza zona o boss | Identità/frequenza/ripetibilità boss; selezione entro la rarità; duplicati | L1; regole degli incontri prima del rilascio delle percentuali boss | L3 |
| B10/statistiche | Riprodotto con helper/store in memoria; chiamante Battle confermato staticamente | Funzionalità incompleta | playerBattleStats riceve solo Card e ignora gli slot; stesso risultato prima/dopo un equipaggiamento salvato | HP prima/dopo ×5; critico aggiuntivo e limite; statistiche negative; snapshot a inizio scontro | L2; decisioni sulle formule | L4 |
| B10/pozioni | Confermato staticamente, nessuna nuova prova d'uso UI | Funzionalità incompleta | Inventario e premi contengono pozioni; Battle espone attacco, abilità e fuga | Cura, costo in azioni, uso a vita piena e persistenza del consumo | Lotto autonomo dopo le regole delle azioni | L5 |
| B11 | Riprodotto il mancato avanzamento nelle API che oggi usa finish; lettura statica del pannello | Funzionalità incompleta più lettura da fonte legacy | Gli aggiornamenti vittoria non registrano task; pannello legge KEYS.tasks e toDateString invece del campo canonico ISO | Giorno/fuso, contatori, prerequisiti, momento e idempotenza del premio | Regole dedicate; protezione da premi duplicati prima di rilasciare | L6 |
| B4/carte | Riprodotto tramite API in memoria; pulsante confermato nel registro e nel componente | Scelta di prodotto aperta sull'aggiunta gratuita, non nuova perdita di dati dimostrata | addCards aggiunge la carta senza spendere Fragment | Confermare funzione di sviluppo o acquisizione consentita | Separato dalla scelta già espressa sugli oggetti equipaggiabili | Lotto distinto, senza ordine esecutivo imposto qui |
| B6 | Già corretto secondo commit e documentazione specifica | Fuori dal lotto corrente | Baseline contiene Scudo/Critico/Rapidità/Trappola e guardia finish | Nessuna nuova decisione | Riaprire solo su regressione dimostrata | Nessuno |

Nessun nuovo bug di perdita o duplicazione di dati/valuta è stato riprodotto nel perimetro esaminato. Questo non certifica l'intero gioco. Le prove esistenti su store e conflitti sono passate oggi; non giustifica avviare un audit generale o riscrivere i salvataggi.

## Schede di verifica e riproduzioni

### B9 — accesso alle zone

- Sintomo: al livello giocatore1 si entra nella Torre, sebbene la UI mostri Lv≥8. Atteso proposto: applicare le soglie già presenti in `lib/data/zones.ts`, Foresta1/Città5/Torre8. La messa in vigore della regola richiede ancora l'approvazione della specifica L1.
- Percorso: fixture con GameStore/storage in memoria e carta posseduta Michele e Cesarini; URL QA `http://127.0.0.1:3117/?zone=torre` passa zoneId al Battle reale. Il routing Next reale è verificato separatamente in `app/battle/page.tsx`; non è una prova end-to-end del server Next o della produzione.
- Osservato: titolo Torre, nemico reale Umberto il Dio, livello giocatore1, Attacca abilitato, tutte e tre le option con disabled=false, zero scritture e JSON identico. Nessun attacco eseguito. Le soglie Città4/5 e Torre7/8 non sono state provate nel browser oggi: sono criteri del futuro fix.
- Causa: `components/Battle.tsx:40` risolve la zona; righe48–50 chiamano pickEnemy senza guardia; righe54–60 montano Fight. La select alle righe313–314 usa tutte le ZONES. `lib/game/battle.ts` offre già availableZones(level), ma la usa nextZone, non l'ingresso iniziale.
- Test esistenti: `tests/battle.test.ts`, casi nextZone/pickEnemy; `tests/battle-stats.test.ts`. Non coprono la guardia di accesso UI/URL. Impatto sui dati: nessuna cancellazione attuale dimostrata; possibilità di combattere e ottenere premi da una zona sopra livello.

### B4 — acquisizione e possesso

- Fonte attesa: l'utente vuole oggetti trovati sconfiggendo nemici/boss, non il libero catalogo come mezzo di acquisizione. Il trattamento del preesistente non è ancora deciso.
- Fixture API: nuovo salvataggio in FakeStorage, inventario vuoto; aggiungere Michele Castaldo lascia il saldo100 invariato. Equipaggiare Fucile da Caccia tramite store.updateSave salva il nome nello slot weapon senza aggiungerlo all'inventario. Dati solo in memoria, nessun salvataggio reale.
- Percorso UI statico: `components/EquipModal.tsx:15` filtra EQUIPMENT per slot; `components/CardDetail.tsx:102` passa la selezione a updateSave. Il dettaglio risolve il possesso della carta, ma non quello dell'oggetto. Non è stata eseguita una nuova prova del modale nel browser.
- Causa nel livello dati: `lib/game/store.ts:172` inoltra la vista modificata a `lib/game/state.ts:90`, che applica i nomi degli slot; non esiste un'operazione di equipaggiamento dedicata con verifica dell'inventario.
- Test esistenti: `tests/store.test.ts`, «equipaggiare un oggetto: salvato come nome, visibile al riavvio»; `tests/state.test.ts`, applySaveView e conservazione dei dati nascosti. Provano persistenza/compatibilità, non autorizzazione del possesso.
- Limite: l'aggiunta gratuita delle carte è una decisione distinta. Non eliminarla come conseguenza automatica della richiesta sugli oggetti. Non eliminare né promuovere a posseduti gli oggetti preesistenti senza decisione specifica.

### B10 — statistiche, critico, ritrovamenti e pozioni

- Sintomo riprodotto: con Fucile da Caccia salvato e bonus pubblicizzati ATK+15/SPD−2, playerBattleStats(Michele Castaldo) restituisce prima e dopo ATK19/HP100/DEF11/SPD24. È una prova del confine store/helper, non di una battaglia completa equipaggiata nel browser.
- Causa: `lib/game/battle.ts:19` usa solo card.stats; `components/Battle.tsx:57` non passa equipaggiamento. CRIT_CHANCE è0,1, mentre `EquipmentItem.crit` è dichiarato ma non collegato. Non confondere questo bonus con Colpo Critico di B6, già funzionante.
- Ritrovamenti: `lib/game/battle.ts:63` riceve SaveData/Enemy/moltiplicatore/RNG, senza Zone o distinzione boss; riga72 usa12% e sceglie uniformemente da tutto EQUIPMENT. `Battle.finish` aggiunge gli oggetti al normale inventario.
- Pozioni: `Battle.finish` incrementa le pozioni, ma non esiste un comando d'uso nell'arena. Regole ancora da concordare; non inferire la cura da Rigenerazione.
- Test: `tests/equipment-stats.test.ts` prova catalogo/formattazione, non applicazione dei bonus; `tests/battle-stats.test.ts` prova intenzionalmente le statistiche base; `tests/battle.test.ts` prova i premi correnti. Le percentuali nuove non sono ancora implementate: i vecchi test non le certificano.
- Impatto: funzionalità promessa ma senza effetto; nessuna perdita di inventario riprodotta. Nuove probabilità e formule cambiano regole/economia e richiedono specifica approvata. Nessun catalogo o formato modificato durante l'analisi.

### B11 — giornaliere

- Fonte attesa: `lib/data/tasks.ts` mostra premi50/120/80/100 Fragment per vittoria1/vittorie3/pull3/carte5. Questi sono dati esistenti, non nuovi importi proposti.
- Prova API: applicate a uno store QA le chiamate di vittoria che oggi usa finish (resolveVictory, updateSave, earn), con nemico Mario e RNG0,99:20XP e12 Fragment ordinari; dailyTasks rimane{}. Non è una riproduzione UI di completamento giornaliero né una prova di tutti gli eventi.
- Lettura statica: `components/redesign/RisonanzaPanels.tsx:37` legge `KEYS.tasks` da `lib/storage.ts`, cioè la chiave legacy dailyTasks, usando toDateString. `lib/save.ts` conserva invece il campo canonico con date ISO. Nei percorsi store/state analizzati non viene completato il task della vittoria.
- Causa confermata entro questo perimetro: assenza del collegamento evento→progressi→premio nel percorso vittoria, più una lettura legacy nel pannello. L'assenza di un motore altrove non è stata verificata con un audit globale.
- Test: `tests/save.test.ts` e `tests/migrate.test.ts` coprono conservazione/migrazione dei dati, non il ciclo operativo delle giornaliere; non eseguiti oggi. Nuovi test dovranno impedire premi ripetuti e separare il cambio di giorno dalle azioni di gioco.

## Decisioni registrate: non riaprire le percentuali

Fonte: sezione Stato attuale di PROGRESS.md, «Percentuali approvate dall'utente il 2026-10-25». Sono requisiti di riferimento per i lotti successivi; non costituiscono una specifica finale già approvata.

| Zona | Vittoria normale | Vittoria boss | Distribuzione condizionata al ritrovamento |
|---|---:|---:|---|
| Foresta |12%|30%|comune60%, non-comune25%, raro15%|
| Città |18%|45%|epico70%, leggendario30%|
| Torre |25%|60%|mitico90%, segreto10%|

Al massimo un oggetto per vittoria; distribuzione di rarità uguale per normali e boss della zona. Segreto complessivo Torre2,5% normale/6% boss. Scelta uniforme fra oggetti della stessa rarità è ancora una proposta, non approvata esplicitamente.

Restano aperti, senza default inventati: identità dei boss, loro frequenza e ripetibilità, ingresso alle zone, HP prima/dopo il moltiplicatore5, probabilità critica aggiuntiva/limite, eventuali limiti alle statistiche, duplicati/quantità/esclusività degli oggetti, comportamento degli equipaggiamenti già salvati. Non attribuire automaticamente il ruolo boss a Umberto, Bruno o Cesarini Shadow. Stepan il Guerriero è nel catalogo ma fuori dai pool attuali.

## Sequenza motivata dei lotti

Si mantiene B10 come obiettivo. L1 è un prerequisito anticipato, non un nuovo filone: il rischio concreto B9 permetterebbe di usare subito la Torre e i suoi ritrovamenti mitici/segreti. I parametri già presenti rendono L1 definibile senza inventare formule, boss o trattamenti del salvataggio. L2 protegge poi il possesso prima di rendere efficaci i bonus.

| Lotto | Obiettivo indipendente e testabile | Condizioni di avvio / dipendenze |
|---|---|---|
| L1 — B9 accesso zone | Rispettare livelli1/5/8 in URL e selettore, senza avviare scontri bloccati | Specifica approvata; revisione del piano prima dell’esecuzione, nessuna dipendenza da boss/bonus |
| L2 — B4 possesso equipaggiamento | Consentire solo assegnazioni autorizzate, anche nel livello dati, senza perdita del preesistente | Decisione su oggetti già assegnati e quantità/esclusività; nuova specifica singola |
| L3a — ritrovamenti normali per zona | Applicare percentuali/fasce approvate e scelta dell'oggetto, con premio unico persistito | L1; approvazione scelta entro la rarità e duplicati; definire contratto futuro per classificazione incontri |
| L3b — boss | Applicare le percentuali boss approvate agli incontri correttamente classificati | Identità/frequenza/ripetibilità boss approvate; niente nomi o frequenze inventati |
| L4 — B10 bonus | Applicare statistiche e critico dell'equipaggiamento effettivamente utilizzabile | L2 e formule HP/critico/limiti approvate. Non richiede attendere L3 se l'inventario esistente è validamente utilizzabile |
| L5 — B10 pozioni | Uso, costo di azione e consumo persistito | Specifica dedicata con regole ancora da decidere |
| L6 — B11 | Eventi, progressi giornalieri e premio idempotente | Specifica dedicata; eventuale schema/migrazione in task singolo |

L3 e L4 sono separabili: la sequenza indicata è una proposta; nessun piano dettagliato per codice futuro destinato a cambiare. B4/carte resta fuori dalla richiesta sugli oggetti. Non accorpare acquisizione, schema, combattimento e interfaccia in un'unica correzione.

## Primo lotto e approvazione

Specifica approvata: [B9 — accesso alle zone](../specs/2026-10-25-b9-accesso-zone-design.md).
Stato: **specifica approvata esplicitamente dall’utente il 2026-10-25**, senza autorizzazione a implementare in questa fase.
Piano operativo: [B9 — accesso alle zone](../plans/2026-10-25-b9-accesso-zone.md), scritto dopo l’approvazione e **da rivedere prima dell’esecuzione**.

Le decisioni sui boss non bloccano L1; restano necessarie prima di L3b. In questo modo si può preparare un lotto concreto senza trasformare tutti gli interrogativi di B10 in una sola domanda o anticipare formule dei bonus.

## Controlli eseguiti, pianificati e limiti

Eseguiti oggi:
- letture mirate di memoria, metodo, roadmap, righe B4/B9/B10/B11 dell'audit storico e relativo codice;
- fixture API in memoria, log `/private/tmp/cardgame-planning-probe.log` e script `/private/tmp/cardgame-planning-probe.mts`;
- `node --import tsx --test tests/battle.test.ts tests/battle-stats.test.ts tests/equipment-stats.test.ts tests/state.test.ts tests/store.test.ts`: **55/55**, zero fallimenti; baseline, non regressioni nuove;
- browser QA di B9 su Battle reale, provider/store in memoria, audio/navigazione neutralizzati. Traccia `/private/tmp/cardgame-planning-b9-proof.json`, screenshot nell'area visualizzazioni della chat: `planning-b9-before.png`;
- controllo diff/whitespace e confronto dei file applicativi: nessun codice cambiato.

Non eseguiti: suite completa, typecheck, build e browser dei futuri fix. Non necessari per queste sole modifiche documentali e non sostituiti da risultati storici. Il vecchio lotto Trappola aveva220 test: quel conteggio è storico, non una suite eseguita in questa analisi. Nessuna prova in produzione.

Per la successiva esecuzione: prima test mirato rosso/verde e typecheck; sensibilità tramite rottura deliberata solo se il lotto cambia dati/valuta/persistenza/migrazioni. Per L1, una checklist browser con URL/selettore/caricamento e assenza di premi/scritture. Prima del merge, una volta `npm test`, `npm run typecheck`, `npm run build`, riusando i risultati validi sul codice finale e fermando/ripristinando il dev attorno alla build. Script reali da package.json; non esistono verify/verify:full.

## Ripresa senza rifare l'analisi

La specifica L1 è stata approvata e il piano scritto con `superpowers:writing-plans`, con auto-revisione di copertura/firme/test. Rivedere ora il piano; non implementare fino al via libera. Metodo diretto e sequenziale già scelto, nessun subagente automatico.

Comando testuale di esecuzione, **utilizzabile solo dopo la revisione e approvazione del piano**:
> Approvo il piano `docs/superpowers/plans/2026-10-25-b9-accesso-zone.md`. Implementa soltanto B9 direttamente e in sequenza con superpowers:executing-plans, test-driven-development e verification-before-completion, leggendo anche la specifica collegata. Preserva le modifiche locali e fermati a fine lotto con le prove; non passare a B10 e non eseguire merge, push o deploy senza mia autorizzazione.

## Arresto, recupero e pubblicazione futura

- Fermarsi se la specifica/piano manca o non è approvata, se un test fallisce senza causa, o se servono formule/decisioni non approvate.
- Se cambiano i file applicativi pertinenti rispetto a ec47d10, confrontare il nuovo diff e aggiornare le sole verifiche coinvolte; non riusare alla cieca righe o risultati di questa analisi.
- Modifiche documentali già presenti devono restare conservate: non fare checkout/reset/stash distruttivi né git add indiscriminato. Nel futuro commit includere solo patch autorizzate del lotto; se non sono separabili dalle modifiche utente, concordare il confine prima di committare.
- Un commit per correzione, codice/test/memoria insieme. Annullamento futuro del solo intervento con git revert del relativo commit, mai cancellando dati o chiavi legacy; L1 non richiede una migrazione.
- GitHub soltanto: autorizzazione prima del merge delle regole, verifica di `git.deploymentEnabled: false`, merge --no-ff, un solo push; verificare SHA remoto/stati, riportarli nella risposta senza un secondo push di note. Mai force push o cancellazione di branch/PR altrui. Nessun aggiornamento del sito dichiarato.

## Controllo di copertura della fase corrente

Quadro verificato, classificazione, cause/limiti, decisioni approvate, piccoli lotti, specifica proposta e istruzioni di ripresa sono presenti. Il piano esecutivo è stato scritto soltanto dopo l’approvazione della specifica; i suoi test e passi sono pianificati, non eseguiti. Attende la revisione dell’utente, non autorizza l’avvio automatico.
