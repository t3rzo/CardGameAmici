# B10 Incontri boss — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task. Metodo scelto: diretto e sequenziale, nessun subagente automatico. Piano approvato per esecuzione il 2026-10-25; passi verificati nel worktree Gameplay, nessun merge/push/deploy.

**Goal:** generare boss nel 5% dei nuovi incontri per zona, ripetibili senza limiti, preservando nemici normali, statistiche, ricompense correnti e salvataggi.

**Architecture:** aggiungere alla configurazione Zone un riferimento opzionale al boss e mantenere `pickEnemy(zone, rng)` come unico ingresso. Selezionare prima boss/normale e poi, solo nel ramo normale, un avversario uniforme; nessuna nuova persistenza o funzione pubblica inutilizzata. Il contenitore Battle continua a gestire ciclo e guardie B9 senza modifiche previste.

**Tech Stack:** TypeScript, React19/Next15, node:test/assert con loader tsx; nessuna dipendenza nuova.

**Spec:** [specifica approvata dall'utente il 2026-10-25](../specs/2026-10-25-b10-boss-design.md). Approvazione: «Approvo la specifica, prepara il piano». Successiva autorizzazione diretta dell’utente: implementare solo gli incontri boss, in worktree separato, senza merge/push/deploy.

## Global Constraints

- Boss Torre: **Stepan il Guerriero**. Foresta: Matteo Iazzetta; Città: Cesarini Shadow, inclusi nell'approvazione della specifica.
- Probabilità boss: **5%**, valore unico per Foresta, Città e Torre.
- Boss ripetibili senza limiti, senza attese o contatori nel salvataggio.
- Bruno il Pinguino e Umberto il Dio restano normali nella Torre; Matteo normale nella Città.
- Nessuna modifica a statistiche, XP, Fragment, probabilità delle ricompense correnti, `resolveVictory` o formato dei salvataggi.
- Possesso, ritrovamenti per zona, duplicati, bonus/critico da oggetti, pozioni e giornaliere sono lotti separati.
- Preservare B9, B6, chiavi legacy, copie di recupero e modifiche locali; usare «salvataggio» nei nuovi testi.
- Un solo lotto e un solo commit di correzione con codice, test e memoria; branch futuro `work/b10-incontri-boss`.
- Nessun deploy o preview Vercel; il blocco globale deploymentEnabled=false resta attivo.

## Review Focus

1. Soglia esatta: 0,05 è normale, non boss; test B.
2. Matteo cambia ruolo fra Foresta/Città e Stepan non è nei pool vecchi; test A/C.
3. Boss assente/non valido e pool vuoto non devono attribuire il ruolo boss a un fallback; test E/F.
4. Il peso non dipende dal numero di normali e le ripetizioni non introducono contatori; test D/G.
5. Il ri-render non deve riavviare lo scontro e la sola scelta non deve scrivere dati; test H e QA3–5.

---

## Task 1 — configurazione e selezione degli incontri boss

**Files:**
- Modify: `lib/data/zones.ts`, interfaccia Zone e tre configurazioni ZONES.
- Modify: `lib/game/battle.ts`, soltanto costante boss e `pickEnemy`.
- Test: `tests/battle.test.ts`, nuovi casi B10 e aspettative precedenti di pickEnemy/B7.
- Memory: `docs/PROGRESS-GAMEPLAY.md`, memoria operativa dedicata introdotta durante la pianificazione. `PROGRESS.md` è indice comune; righe B10 di `ROADMAP.md` e `docs/BUG-RILEVATI.md` solo in un aggiornamento coordinato, preservando l'attività Interfaccia. Questi documenti del lotto se ne viene aggiornato lo stato.
- Read only: `lib/data/enemies.ts`, `components/Battle.tsx`, `tests/battle-stats.test.ts`.
- Nessun file applicativo nuovo previsto. Fixture browser eventuale fuori repository.

**Interfaces:**
- Consumes: `ENEMIES: readonly Enemy[]`, `Zone.enemyPool: readonly string[]`, `Zone.livelloMin: number`, `Rng = () => number` con valori in [0,1).
- Produces: `Zone.boss?: string`, riferimento al nome canonico del nemico; opzionale per compatibilità con configurazioni senza boss e fixture.
- Preserves: `pickEnemy(zone: Zone, rng: Rng = Math.random): Enemy`, clone del nemico con `lvl = Math.max(base.lvl, zone.livelloMin)`.
- Constant: `const BOSS_CHANCE = 0.05`, privata in battle.ts; non esportare nuove API senza chiamanti.
- Test helper proposto: `function sequence(...values: number[]): () => number`, che restituisce valori nell'ordine e fallisce se il codice richiede un valore non fornito. Non aggiungere dipendenze.

- [x] **Step 1: preflight e isolamento all'avvio dell'esecuzione autorizzata.**

  Leggere specifica e stato corrente, confrontare soltanto i file sopra con la baseline di pianificazione B9 (`c713fc6`). Verificare branch e modifiche dell'utente. Usare `work/b10-incontri-boss`, con skill using-git-worktrees se serve isolamento; non cambiare il checkout di un'altra attività né copiare o committare indiscriminatamente modifiche locali. Se il codice pertinente è cambiato, aggiornare solo i passi coinvolti prima di iniziare.

- [x] **Step 2: aggiungere prima i test diagnostici nuovi in tests/battle.test.ts.**

  Prefisso dei nomi: `B10 boss:`. Le seguenti asserzioni definiscono i test, non sono codice applicativo da trascrivere nel piano.

  **A — `B10 boss: identità per zona e catalogo canonico`**
  ```ts
  assert.deepEqual(ZONES.map(z => [z.id, z.boss]), [
    ['foresta', 'Matteo Iazzetta'], ['città', 'Cesarini Shadow'], ['torre', 'Stepan il Guerriero'],
  ]);
  for (const z of ZONES) assert.ok(ENEMIES.some(e => e.nome === z.boss));
  ```

  **B — `B10 boss: soglia 5 per cento e ramo normale`**
  Per ogni zona usare il boss atteso di A e il primo normale Mario/Matteo/Bruno:
  ```ts
  for (const value of [0, 0.049999999]) assert.equal(pickEnemy(zone, sequence(value)).nome, expectedBoss);
  for (const value of [0.05, 0.999999999]) assert.equal(pickEnemy(zone, sequence(value, 0)).nome, expectedNormal);
  ```

  **C — `B10 boss: Matteo normale in Città e normali Torre preservati`**
  ```ts
  assert.equal(pickEnemy(citta, sequence(.5, 0)).nome, 'Matteo Iazzetta');
  assert.equal(pickEnemy(torre, sequence(.5, 0)).nome, 'Bruno il Pinguino');
  assert.equal(pickEnemy(torre, sequence(.5, .499999999)).nome, 'Bruno il Pinguino');
  assert.equal(pickEnemy(torre, sequence(.5, .5)).nome, 'Umberto il Dio');
  assert.equal(pickEnemy(torre, sequence(.5, .999999999)).nome, 'Umberto il Dio');
  ```

  **D — `B10 boss: peso indipendente dal numero di normali`**
  Con `{...torre, enemyPool: ['Bruno il Pinguino']}`: sequence(.049999999)→Stepan e sequence(.05,.999999999)→Bruno. Con Torre originale le stesse soglie producono boss/normale, senza distribuire uniformemente i tre nomi.

  **E — `B10 boss: nessun boss configurato o boss inesistente`**
  Con `{...torre, boss: undefined}` e con boss='Nemico inesistente': sequence(0)→Bruno, sequence(.999999999)→Umberto. Nessun lancio boss o consumo RNG aggiuntivo quando il boss non è valido; vecchio contratto dei pool senza boss preservato.

  **F — `B10 boss: fallback normale esclude il boss e conserva il livello minimo`**
  Con `{...foresta, enemyPool:['Nemico inesistente'], livelloMin:20}`: sequence(.5,0)→Mario livello20; sequence(.5,.999999999)→Umberto livello20, mai Matteo nel ramo normale. sequence(0)→Matteo livello20 come boss validamente configurato. Il fallback senza boss valido resta l'intero ENEMIES, come prima.

  **G — `B10 boss: ripetizioni illimitate e cataloghi immutati`**
  Tre chiamate distinte `pickEnemy(torre, sequence(.01))` restituiscono tutte Stepan; confrontare ZONES ed ENEMIES con copie strutturate prima/dopo. Risultati completi uguali al nemico canonico, salvo solo il livello minimo della zona; non cambiare le statistiche per far passare i test.

  **H — `B10 boss: la selezione non modifica il salvataggio`**
  Fixture `FakeStorage`/`createGameStore` già usate nei test: dopo il bootstrap acquisire JSON canonico e contatore scritture, chiamare selezioni boss/normale e verificare JSON identico e delta scritture zero. Importare i moduli esistenti con gli stessi percorsi usati da tests/store.test.ts, senza creare un nuovo store applicativo.

- [x] **Step 3: eseguire il RED prima di toccare la selezione.**

  `node --import tsx --test --test-name-pattern='B10 boss:' tests/battle.test.ts`

  Atteso: A/B/C falliscono perché mancano la configurazione boss e la selezione 5%; per esempio Torre con RNG0 sceglie ancora Bruno, non Stepan. Assicurarsi che i fallimenti siano asserzioni sul comportamento, non errori di import o fixture. Non chiamare queste regressioni verificate finché il comando non è stato realmente eseguito.

- [x] **Step 4: implementare configurazione e algoritmo minimo.**

  Aggiungere `boss?: string` a Zone e i tre nomi di A alle zone; conservare gli enemyPool esistenti. In `pickEnemy` risolvere il boss nel catalogo ENEMIES. Se valido, una prima estrazione `< BOSS_CHANCE` sceglie il boss senza seconda estrazione. Altrimenti selezionare con una seconda estrazione uniforme nel pool della zona escludendo il boss valido. Senza boss valido, nessuna prima estrazione: selezione normale con una sola estrazione come prima. Pool normale vuoto: fallback all'intero catalogo escluso il boss valido. Conservare clone e livello minimo. L'attuale catalogo garantisce normali nel fallback; non aggiungere policy su RNG fuori contratto o rifare la struttura dei dati.

  Aggiornare soltanto le aspettative obsolete dei due test pickEnemy/B7: testare separatamente il ramo boss, i normali Torre e il fallback. Mantenere B7 come controllo dei nomi canonici e dei dati originali, senza pretendere la vecchia distribuzione che la specifica ha sostituito. Non cambiare Battle, Enemy, resolveVictory o formati persistenti.

- [x] **Step 5: eseguire GREEN e typecheck.**

  `node --import tsx --test tests/battle.test.ts tests/battle-stats.test.ts`

  `npm run typecheck`

  Atteso: zero fallimenti, nessun test saltato del lotto, typecheck exit0. Confermare che i test di critico, statistiche, premi e accesso B9 restino verdi. I nuovi test sono deterministici: non aggiungere campionamenti Monte Carlo. Non fare mutation testing per questo lotto senza modifiche di persistenza/valuta.

- [x] **Step 6: una passata browser locale con QA in memoria.**

  Montare il Battle reale con provider/storage QA e router/audio neutralizzati, seguendo l'approccio della fixture B9 documentata nel relativo piano. GameProvider non offre prop per iniettare lo store: usare un alias solo nel bundle QA esterno, non modificare il provider di produzione. RNG controllato solo nella fixture: costante .01 per boss, .99 per normali. Nessun uso dei salvataggi reali.

  | QA | Azione | PASS |
  |---|---|---|
  |1|Livello8, nuovo incontro in ogni zona, RNG.01|Matteo/Cesarini/Stepan rispettivamente; statistiche canoniche mostrate|
  |2|Stesse zone, RNG.99|Mario/Matteo/Umberto normali; Bruno verificato con estrazione normale bassa e test C|
  |3|Modificare un dato QA irrilevante, senza cambiare carta/zona/round|Stesso nemico, HP e cronaca; nessuna nuova selezione|
  |4|Concludere due scontri QA e usare Riprova con RNG.01|Boss nuovamente disponibile; round nuovo, nessun limite o contatore introdotto; premi correnti una sola volta per esito|
  |5|Torre a livello1, poi ammessa a8; infine nuova selezione senza attacco|Blocco B9 prima della generazione, poi Stepan; zero scritture dalla sola scelta, snapshot dati invariato|

  Contare separatamente scritture deliberate del seed e premi di QA4; questi ultimi sono consentiti esclusivamente nello store finto. Se il browser non è disponibile, registrare i QA non eseguiti e non dichiarare il lotto pronto al merge.

- [x] **Step 7: controllo finale e memoria nello stesso lotto.**

  Controllare il diff per file fuori ambito. Eseguire `npm test` e `npm run build` una volta sul codice finale; riusare il typecheck di Step5 se invariato. Fermare il dev prima della build e ripristinarlo dopo, come da metodo. Se interviene una modifica, ripetere soltanto i controlli invalidati. Nessun numero di test previsto va presentato come risultato reale.

  Aggiornare docs/PROGRESS-GAMEPLAY con prove effettive e prossimo singolo punto; in ROADMAP/BUG-RILEVATI, quando coordinato, segnare conclusa soltanto la selezione boss. **B10 resta aperto** per bonus/ricompense/pozioni. Non segnare completato B4, né riscrivere le percentuali approvate o la memoria Interfaccia.

- [x] **Step 8: commit locale della sola correzione, se autorizzato nell'esecuzione.**

  Selezionare esplicitamente soltanto il codice, i test e le patch documentali del lotto; preservare le modifiche preesistenti, anche negli stessi documenti. Messaggio proposto: `Definisce incontri boss per zona al 5 per cento`. Nessun git add indiscriminato. Se patch autorizzate e lavoro altrui non sono separabili, chiarire il confine prima del commit. Fermarsi a fine lotto; non iniziare ricompense o bonus.

## Arresto, integrazione e recupero

- Dopo la fase di pianificazione, l’utente ha approvato esplicitamente il piano e la sola esecuzione degli incontri boss in worktree separato. Merge, push e deploy restano vietati.
- Se servono formule, nuovi campi persistenti, eliminazione di oggetti o modifica delle ricompense, fermarsi: sono fuori dalla specifica approvata.
- Integrazione futura solo quando autorizzata e verificata: controllare deploymentEnabled=false, merge --no-ff in main e unico push GitHub; verificare SHA/stati dopo il push senza un secondo push di note. Nessun deploy/preview Vercel o force push.
- Recupero del codice con git revert del commit dedicato, preservando salvataggi, chiavi legacy e contributi altrui. Non esiste migrazione da annullare per questo lotto.

## Auto-revisione e ripresa

Copertura: identità A/C; probabilità e pool B/C/D; compatibilità E/F; ripetizioni e immutabilità G; dati H/QA5; lifecycle QA3/4; B9 QA5; ricompense e statistiche escluse verificate in Step5/7. Firme compatibili col chiamante esistente; nessuna funzione pubblica inutilizzata, nessun requisito della specifica lasciato senza verifica prevista. Esecuzione e prove registrate nel rapporto di verifica; le checkbox indicano i passi completati, non autorizzano ulteriori lotti.

Messaggio per una successiva esecuzione, soltanto dopo la revisione del piano:
> Approvo il piano `docs/superpowers/plans/2026-10-25-b10-incontri-boss.md`. Implementa solo il lotto incontri boss direttamente e in sequenza con superpowers:executing-plans, test-driven-development e verification-before-completion. Preserva tutte le modifiche preesistenti; fermati a fine lotto, senza passare a possesso, ricompense o bonus e senza merge, push o deploy.


## Esito dell'esecuzione — 2026-10-25

Implementati soltanto Zone.boss/pickEnemy e test. RED6/8, GREEN23/23, suite231/231, typecheck/build e QA1–5 passati. Nessun file Battle/provider/save modificato. Vedi [rapporto e limiti](../reviews/2026-10-25-b10-incontri-boss-verifica.md). Il messaggio di esecuzione sopra è storico: non rieseguire il lotto. Commit locale sul branch work/b10-incontri-boss, nessun merge/push/deploy.
