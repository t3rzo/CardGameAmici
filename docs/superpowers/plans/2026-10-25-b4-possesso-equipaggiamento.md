# B4 Possesso equipaggiamento — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: `superpowers:executing-plans`. Metodo diretto e sequenziale, nessun subagente automatico. Tutti i passi sono pendenti: questa fase autorizza soltanto il piano.

**Goal:** impedire nuove assegnazioni senza copie disponibili, preservare i duplicati e rendere regolarizzabile il preesistente senza cancellazioni o copie gratuite.
**Architecture:** policy pura sul salvataggio canonico, applicata anche al percorso generico updateSave; API esplicite equip/rimuovi e vista derivata per quantità e riferimenti pendenti. Nessun nuovo campo persistente. Un solo task/correzione: dominio e feedback UI vanno consegnati insieme, evitando che CardDetail annunci successo dopo un rifiuto.
**Tech Stack:** TypeScript, React19/Next15, node:test/assert e tsx; QA browser con storage in memoria, nessuna dipendenza nuova.
**Spec:** [specifica B4](../specs/2026-10-25-b4-possesso-design.md), approvata dall'utente il 2026-10-25. L'approvazione corrente richiede il piano, non l'implementazione.

## Global Constraints

- Una copia per assegnazione contemporanea; duplicati come copie aggiuntive. Inventory.items è il totale incluse le copie equipaggiate: equip/rimuovi non sottraggono o aggiungono voci.
- Tutti i riferimenti salvati dello stesso nome prenotano copie, anche su carte non possedute/fuori catalogo e slot errati. Se superano il posseduto, tutti pendenti: nessuna precedenza automatica.
- Dati non coperti conservati e da regolarizzare; nessuna copia gratuita né futuro bonus prima della risoluzione. Nessuna bonifica/scrittura al caricamento.
- Nuove assegnazioni solo a carta canonica posseduta, oggetto noto, slot corretto e copia disponibile. Rimozioni soltanto esplicite, possibili anche per riferimenti nascosti/sconosciuti.
- Fuori ambito: carte gratuite, acquisizione/ritrovamenti, valuta, vendita/fusione, boss, bonus/critico, pozioni e giornaliere. B10/incontri resta nel commit cf53bc4.
- Worktree Gameplay separato; coordinare CardDetail/GameProvider con l'altra chat prima delle modifiche. Nessun handler audio, asset o restyling in questo lotto.
- Pubblicazione: successiva istruzione dell'utente «deploy on github and vercel when done» autorizza GitHub e Vercel **dopo l'implementazione B4 verificata**, superando il precedente divieto per quella fase e quel lotto. Non autorizza implementazione o pubblicazione in questa fase di pianificazione. Non riattivare automaticamente i deploy Git né cambiare dominio, progetto o accessi.

## Review Focus

1. Bypass updateSave e modifiche multiple atomiche: R1/R2, D1–D3.
2. Quantità, duplicati e prenotazioni invalide senza precedenza: P1–P4, QA2/4.
3. Rimozioni raw e aggiornamenti XP con riferimenti invisibili: P5/P6, D4, QA4/5.
4. Doppio clic, quota, sola lettura e conflitto: S1–S4, QA3/6.
5. Feedback UI coerente e componente condiviso con audio: QA1–7.

---

## Task 1 — possesso e gestione conservativa delle assegnazioni

**Files:**
- Create: `lib/game/equipment-ownership.ts` (policy/read model), `tests/equipment-ownership.test.ts`.
- Modify: `lib/game/state.ts`, `lib/game/store.ts`, `components/GameProvider.tsx`, `components/EquipModal.tsx`, sola area equipaggiamento di `components/CardDetail.tsx`.
- Test: nuovi casi e fixture pertinenti in `tests/state.test.ts`, `tests/store.test.ts`; regressioni esistenti save/migrate in lettura/esecuzione.
- Read only: save.ts, migrate.ts, types.ts, data/cards.ts, data/equipment.ts, Battle.tsx e formatter game/equipment.ts. Nessuna modifica automatica a schema/parser/migrazione.
- Memory: `docs/PROGRESS-GAMEPLAY.md`, documenti B4; registri comuni solo coordinati. Un commit per la correzione completa, non uno store restrittivo con vecchia UI che dichiara falsi successi.

### Interfaces — proposte del piano, non API già esistenti

Nel nuovo modulo, con tipi GameSaveV1/EquipmentItem/EquipSlot esistenti:
```ts
type EquipmentReason = 'card-unavailable' | 'unknown-item' | 'wrong-slot' | 'insufficient-copies' | 'save-unavailable';
type EquipmentActionResult = { ok: true; changed: boolean } | { ok: false; reason: EquipmentReason };
class EquipmentRuleError extends RangeError { readonly reason: Exclude<EquipmentReason, 'save-unavailable'>; }
interface EquipmentStock { item: EquipmentItem; owned: number; assigned: number; available: number; }
interface EquipmentAssignment { cardName: string; slot: EquipSlot; itemName: string; status: 'usable' | 'pending'; reasons: readonly Exclude<EquipmentReason, 'save-unavailable'>[]; }
interface EquipmentOwnership { stock: readonly EquipmentStock[]; assignments: readonly EquipmentAssignment[]; }
getEquipmentOwnership(save: GameSaveV1): EquipmentOwnership;
validateEquipmentChanges(before: GameSaveV1, after: GameSaveV1): boolean;
changeEquipment(save: GameSaveV1, cardName: string, slot: EquipSlot, itemName: string | null): GameSaveV1;
```
Esportare solo i contratti consumati. Costruttore errore: `constructor(reason: Exclude<EquipmentReason, 'save-unavailable'>)`.

Store: aggiungere `GameSnapshot.equipmentOwnership`, `GameStore.equip(cardName: string, slot: EquipSlot, itemName: string): EquipmentActionResult` e `unequip(cardName: string, slot: EquipSlot): EquipmentActionResult`. GameProvider inoltra le stesse firme; senza store pronto restituisce save-unavailable. Preservare updateSave(fn):void e applySaveView(...):GameSaveV1 per evitare modifiche ai chiamanti del combattimento.

### Decisioni tecniche fissate dal piano

- Stock: una riga per oggetto del catalogo, owned=occorrenze in inventory.items, assigned=occorrenze in tutti i tre slot di tutti i record equipment, available=max(0,owned−assigned). Non alterare gli array persistenti.
- Assignment: una riga per riferimento raw, inclusi sconosciuti. Usable se carta canonica posseduta, oggetto noto, slot corrispondente e assigned≤owned; altrimenti pending. Ragioni in ordine card-unavailable, unknown-item, wrong-slot, insufficient-copies quando applicabili. Il sovrannumero rende pendenti tutte le assegnazioni del nome, senza scegliere l'ultima.
- validateEquipmentChanges confronta i nomi raw prima/dopo nei tre slot. Ritorna true se almeno uno cambia. Rimozioni ammesse; nuovi nomi validati contro lo stato finale complessivo. Verificare quantità dei nomi aggiunti/sostituiti senza respingere deficit preesistenti invariati di altri oggetti; violazioni lanciano EquipmentRuleError prima di qualsiasi scrittura.
- changeEquipment clona soltanto ciò che modifica. Null rimuove direttamente il riferimento raw senza passare da saveView, che nasconde gli sconosciuti. Slot non canonico rifiutato a runtime. Rimuovere uno slot assente restituisce lo stesso save; riassegnare un identico usable è no-op, un identico pending resta rifiutato e non diventa regolarizzato.
- applySaveView costruisce il candidato come oggi e lo valida; se nessuno slot cambia conserva il riferimento save.equipment. XP-only rimane consentito anche con vecchi dati incoerenti, preservando i riferimenti nascosti.
- equip/unequip traducono EquipmentRuleError in risultato tipizzato. Rifiuto/no-op non scrivono. Cambiamenti validi usano commit(next,true), già disponibile: se la persistenza fallisce, save-unavailable e dati precedenti intatti (saving/saveWarning possono cambiare).
- updateSave cattura soltanto EquipmentRuleError, notifica il rifiuto e non applica nemmeno eventuali XP inclusi nello stesso callback. Richiede persistenza se next.equipment !== save.equipment; per XP-only mantiene la politica attuale. Non eseguire callback obsoleti in conflitto.
- derive calcola ownership dal save raw senza bonifica; EMPTY in GameProvider usa stock[]/assignments[]. Nessuna applicazione di bonus Battle o modifica di updateItems.

- [x] **Step 1: preflight e coordinamento.**
  Leggere specifica/memoria e preservare i documenti B4 locali. Base cf53bc4, branch work/b4-possesso-proposta nel worktree Gameplay già isolato: non crearne un altro inutilmente. Controllare eventuali cambi del codice pertinente prima di riusare questo piano. Alla stesura il worktree audio work/b14-fallback-audio è pulito e non modifica CardDetail/GameProvider/EquipModal rispetto a c713fc6; rivalidare e coordinare prima di eseguire, senza sovrascrivere lavoro successivo o inviare messaggi automatici ad altre chat.

- [x] **Step 2: scrivere prima R1/R2 in tests/store.test.ts con API esistenti.**
  Fixture: newGameSave(NOW), benvenuto già assegnato, valuta320, carte canoniche A='Michele Castaldo'/B='Marco Manna' possedute salvo eccezioni; p='Pugnale da Cucina', f='Fucile da Caccia', m='Maglia di Lana'. Seed nello storage prima di creare lo store. JSON e scritture acquisiti dopo bootstrap.
  R1 `B4: updateSave rifiuta oggetto non posseduto`: inventory[], tentare A.weapon=p; `assert.equal(storage.getItem(SAVE_KEY), beforeJson)` e `assert.equal(writes,0)`.
  R2 `B4: updateSave non assegna due volte una sola copia`: inventory[p], A.weapon=p già salvato, tentare B.weapon=p; stessi assert, B.weapon assente.

- [x] **Step 3: osservare il RED sul vecchio comportamento.**
  Run: `node --import tsx --test --test-name-pattern='B4:' tests/store.test.ts`. Expected: R1/R2 FAIL perché JSON/scritture cambiano. Registrare assert reali; errori di import o fixture non dimostrano il difetto.

- [x] **Step 4: scrivere le aspettative dei nuovi contratti prima di implementarli.**
  Nuovo tests/equipment-ownership.test.ts e casi state/store. RED incrementali per le nuove API, distinguendo modulo mancante da difetto comportamentale: R1/R2 costituiscono la prova sulla baseline. Assert su valori letterali e stato, non su testo sorgente o mock.

  | Test proposto | Seed/azione | Asserzioni richieste |
  |---|---|---|
  |P1 due copie/due assegnazioni|inventory[p,p], A/B.weapon=p|stock p owned2/assigned2/available0; entrambe usable; input immutato|
  |P2 nessuna precedenza|inventory[p], stessi slot|entrambe pending/insufficient-copies anche invertendo ordine carte|
  |P3 riferimenti inattivi prenotano|inventory[p], Carta Rimossa.weapon=p, oppure B non posseduta, oppure A.armor=p|assigned1/available0 e pending; nuova assegnazione A.weapon rifiutata|
  |P4 nome ignoto conservato|inventory['Oggetto Rimosso'], Carta Rimossa.armor=stesso|riga pending presente, nessun oggetto canonico inventato, input invariato|
  |P5 rimozione raw senza copie gratuite|inventory[], p non coperto e nome sconosciuto su carta rimossa; rimuovere ciascuno|solo slot esplicito eliminato; inventory[], altri dati intatti; seconda rimozione restituisce stesso save|
  |P6 idempotenza e pendenti|inventory[p]/A.weapon=p, poi inventory[]/stesso slot|identico usable restituisce stesso save; identico pending lancia insufficient-copies|
  |D1 carta/nome/slot|nuove assegnazioni con carta non posseduta, carta inesistente, nome inesistente, p in armor|errori card-unavailable/card-unavailable/unknown-item/wrong-slot, zero mutazioni|
  |D2 updateSave atomico|callback cambia XP e introduce slot invalido|XP/equipment/inventario/valuta invariati, zero scritture; rifiuto leggibile|
  |D3 trasferimento finale|inventory[p], A.weapon=p; stessa callback rimuove A e assegna B|A libero/B=p con una copia, anche invertendo ordine chiavi; metadati falsi non salvati come bonus|
  |D4 XP non ripulisce|deficit p, nome ignoto, carta rimossa; XP+1|solo XP cambia; equipment/inventory identici|
  |S1 persistenza e totale|inventory[p,p], equip A/B, unequip A, riaprire|disponibilità0→1, inventory[p,p], raw corretti, una scrittura per cambiamento|
  |S2 doppia conferma/sostituzione fallita|inventory[p], equip A/p due volte, poi f non posseduto|ok/changed:true, poi ok/changed:false senza scrittura; rifiuto f conserva p|
  |S3 quota|failSet su SAVE_KEY per equip e unequip|save-unavailable, JSON e dati snapshot invariati; solo warning/saving possono cambiare|
  |S4 readonly/conflitto|riusare fixture di sola lettura e due store esistenti|equip/unequip save-unavailable; nessuna copia/premio/dato modificato; callback obsoleto non eseguito|

  Esempi di asserzioni che fissano i casi (usare i seed della tabella, non risultati calcolati dallo stesso helper):
  ```ts
  assert.deepEqual([stock.owned, stock.assigned, stock.available], [2, 2, 0]); // P1
  assert.deepEqual(view.assignments.map(a => a.status), ['pending', 'pending']); // P2
  assert.equal(removed.equipment['Carta Rimossa']?.armor, undefined); // P5
  assert.deepEqual(removed.inventory.items, []); // P5, nessun regalo
  assert.throws(() => changeEquipment(save, A, 'armor', p), e => e instanceof EquipmentRuleError && e.reason === 'wrong-slot'); // D1
  assert.deepEqual(store.equip(A, 'weapon', p), {ok: false, reason: 'save-unavailable'}); // S3
  assert.equal(storage.getItem(SAVE_KEY), beforeJson); // R1/R2/D2/S3
  ```

  In P1/P5 verificare anche pozioni, valuta, player, collection e campi sconosciuti invariati. Provare slot runtime non valido e rimozione su nome carta non standard: nessuna mutazione di prototipi o altre voci. In D1 verificare sia helper sia bypass updateSave; i metadati vengono ricavati dal catalogo.
  Adattare solo le fixture ora intenzionalmente invalide: il test applySaveView di tests/state.test.ts deve possedere Marco e Fucile/Maglia che assegna; il test persistenza equip di tests/store.test.ts deve partire con Marco/Fucile posseduti. Non indebolire le asserzioni di compatibilità, livelli, sconosciuti e persistenza.

- [x] **Step 5: implementare policy pura, poi stato/store/provider.**
  Implementare i contratti sopra nel nuovo modulo, senza mutare input o introdurre campi persistenti. Applicare la guardia in applySaveView, le API/commit e vista derivata nello store, EMPTY/inoltro nel provider. Nessun cambio di parser/migrazione, formule, premi o chiamanti Battle. Le rimozioni devono operare sui raw slot invisibili alla vista.

- [x] **Step 6: GREEN, typecheck e sensibilità mirata.**
  Run: `node --import tsx --test tests/equipment-ownership.test.ts tests/state.test.ts tests/store.test.ts tests/save.test.ts tests/migrate.test.ts`, poi `npm run typecheck`. Expected: zero fail/skip del lotto, typecheck exit0; non inventare il numero di test.
  Poiché cambia una scrittura di salvataggio: neutralizzare temporaneamente la guardia generica e verificare R1/R2 rossi, ripristinare; togliere temporaneamente requirePersistence dall'operazione esplicita e verificare S3 rosso, ripristinare. Usare copie temporanee dei propri file, mai reset/checkout distruttivi. Rilanciare i mirati sul codice ripristinato; suite completa solo sul codice finale.

- [x] **Step 7: UI minima coerente con lo store.**
  EquipModal riceve stock:readonly EquipmentStock[], selectedItemName?:string, selectedUsable?:boolean, conservando gli altri props. Una riga per oggetto posseduto dello slot con «Posseduti X · Disponibili Y»; available0 disabilitato salvo riconferma del selezionato usable. Empty: «Nessun equipaggiamento posseduto per questo slot.»
  CardDetail.equip usa game.equip(card.name,slot,item.nome), senza procedere se slot=null. Chiudere/notificare successo solo con ok; changed:false non prenota un'altra copia. Rifiuto lascia il dialogo aperto con messaggio comprensibile, senza falso successo. Nuove assegnazioni disabilitate per carta non posseduta.
  Nella sezione esistente mostrare tutte le assegnazioni della carta corrente più tutte le pending del salvataggio, senza duplicati: carta, nome, slot, «Da regolarizzare» e motivazione. «Rimuovi [oggetto] da [carta]» chiama game.unequip anche per nomi/carte sconosciuti. Messaggi leggibili per i cinque reason, “salvataggio” per save-unavailable. Lista/button accessibili, classi esistenti; nessun nuovo pannello/route/CSS, handler audio o logica carte gratuite modificati.

- [x] **Step 8: typecheck finale e una passata browser QA.**
  `npm run typecheck`:exit0. Fixture temporanea con CardDetail reale, findCard('Michele Castaldo'), onCyber neutro e GameStore/storage in memoria; alias provider solo nel bundle QA, senza aggiungere iniezioni di test al provider reale. Audio/router/asset esterni neutralizzati soltanto nella fixture. JSON/scritture dopo bootstrap; nessun salvataggio reale.

  | QA | Azione | PASS |
  |---|---|---|
  |1|A posseduta, inventory[], aprire arma|empty e nessun oggetto gratuito, zero cambi/scritture|
  |2|Due copie, A/B possedute, assegnare entrambe e riaprire|una riga Pugnale, quantità2, disponibilità corretta, persistenza coerente|
  |3|Una copia; doppio clic/riconferma, poi occupare copia con controllo QA dopo apertura|nessuna prenotazione doppia; tentativo obsoleto rifiutato senza falso successo|
  |4|Una copia/due vecchi slot più nome sconosciuto su Carta Rimossa|tutte le anomalie visibili, nessun vincitore/bonifica al mount; rimozione esplicita non crea copie|
  |5|Carta corrente non posseduta; riferimenti nascosti altrove|nuove assegnazioni bloccate, rimozioni pending disponibili; XP-only conserva raw rimasti|
  |6|Quota/readonly/conflitto nello storage finto|nessun successo né modifica dati al rifiuto, messaggio comprensibile|
  |7|Tastiera/dialogo e controlli audio esistenti|focus e chiusura utilizzabili, handler audio invariati, nessun errore console introdotto; non è nuovo audit B14|

  Conteggiare separatamente le scritture deliberate dei controlli QA. Criterio non eseguibile rimane aperto: non dichiarare lotto completo.

- [x] **Step 9: verifiche finali, memoria e commit del solo lotto.**
  Rivedere diff e ambito. Una sola esecuzione di npm test e npm run build sul codice finale, riusando l'ultimo typecheck valido. Fermare/ripristinare soltanto il proprio eventuale dev, non quello dell'altra chat. Script verify/verify:full assenti.
  Aggiornare Gameplay con RED/GREEN, sensibilità, QA, risultati reali e limiti. Chiudere solo possesso equipaggiamento: B4/carte gratuite e B10/bonus restano separati. Un commit locale di codice/test/memoria selezionati esplicitamente, nessuna aggiunta indiscriminata delle modifiche preesistenti. La richiesta attuale non esegue neppure questo commit.

- [x] **Step 10: pubblicazione successiva, soltanto dopo implementazione verificata.**
  Applicare la nuova autorizzazione GitHub/Vercel per B4 dopo tutti i criteri sopra, preservando il lavoro dell'altra chat. Usare la storia canonica con merge --no-ff e unico push del lotto, senza force push né pubblicare modifiche estranee. Non cambiare branch nel checkout dell'altra chat: usare un checkout d'integrazione separato se necessario. Verificare SHA/stati GitHub.
  Verificare strumenti/metodo di deploy disponibili e identità del progetto Vercel già esistente prima di operare; nessun comando inventato o cambio di progetto/dominio/accessi. Preferire deploy manuale esplicito mantenendo git.deploymentEnabled:false, senza riattivare deploy automatici di altri branch. Verificare l'esito del deploy e uno smoke test pertinente su sessione QA; non usare salvataggi reali per prove di premi/rimozione. Se manca accesso o un requisito, conservare il lotto e registrare il blocco. Non dichiarare il sito aggiornato dal solo push.

## Recupero, revisione e ripresa

Nessuna migrazione prevista: versione1, chiavi legacy, sconosciuti e backup conservati. Recupero del codice con revert del commit B4, mai cancellando salvataggi; se si dovrà ripristinare una pubblicazione, seguire il metodo verificato e registrare esattamente l'esito. Fuori specifica (schema nuovo, sanatorie, bonus, modifiche audio) richiede una nuova decisione.

Auto-revisione: criteri della specifica coperti da R/P/D/S o QA; read model e firme coerenti, rimozioni raw, guardia generica e persistenza esplicita. Un deliverable evita false conferme intermedie. Nessun passo eseguito: gli 81 test del rapporto sono una baseline precedente, non verifiche di questo piano.

Prossimo passo: revisione del piano. Una successiva richiesta potrà autorizzare l'implementazione diretta/sequenziale nel worktree Gameplay, coordinando CardDetail con audio; la pubblicazione GitHub/Vercel è condizionata all'implementazione verificata, non alla sola conclusione della pianificazione.

## Esecuzione 2026-10-26
Richiesta di lavoro concreto eseguita come avvio del piano. Passi1–9 verificati; pubblicazione successiva autorizzata. Esiti: ../reviews/2026-10-26-b4-possesso-esito.md. Il precedente vincolo di sola pianificazione descrive la fase storica.

Esito post-push locale: PR7 unita, main a83d66f, Vercel production Ready su gachamico.vercel.app; HTTP200 e bundle B4 verificato. Nessun secondo push documentale.
