# B9 Accesso alle zone — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan task-by-task, direttamente e in sequenza come richiesto dall'utente. Steps use checkbox (`- [ ]`) syntax for tracking. Nessun subagente automatico.

**Goal:** applicare i livelli di accesso già mostrati a URL e selettore, senza avviare scontri vietati o modificare i salvataggi.

**Architecture:** una funzione pura risolve la zona canonica e l'accesso, riusando la policy di `availableZones`. Il contenitore Battle attende il provider e blocca prima di `pickEnemy`/Fight; il selettore di Fight usa la stessa policy. Resta un singolo fix, senza cambiare combattimento o persistenza.

**Tech Stack:** TypeScript, React19, Next15, node:test con tsx; dipendenze e script del package.json esistente. QA locale con esbuild già installato, nessuna nuova dipendenza.

**Spec:** [specifica B9 approvata dall'utente il 2026-10-25](../specs/2026-10-25-b9-accesso-zone-design.md). [Quadro e prove della fase di analisi](../reviews/2026-10-25-bugfix-readiness.md).

**Stato del piano:** approvato dall’utente il 2026-10-25 ed eseguito direttamente e in sequenza su `work/b9-accesso-zone`; verifiche concluse, solo commit locale. Baseline `ec47d10b93106df1175fac28240535d4d546ea8d`. Arresto prima di merge/push, Vercel disabilitato. I passi sotto conservano il piano approvato.

## Global Constraints

- «Foresta di Marzabot1, Città di Napoli5, Torre del Cazzeggio8.» Accesso inclusivo, livello del giocatore da `useGame().save.level`.
- «Attendere `ready` prima di decidere/avviare uno scontro»; nessun falso blocco durante il caricamento.
- «zona assente o sconosciuta → Foresta; carta assente o sconosciuta → combattente canonico già esistente».
- Copy: «Zona bloccata»; «Questa zona richiede il livello N. Il tuo livello è L.»; «Torna alla Foresta». N e L sono interpolati.
- «Nessun nuovo schema o migrazione»: salvataggi, chiavi legacy, copie recuperabili, inventario, equipaggiamento, valuta e XP invariati.
- Fuori ambito: B4/possesso/carte, percentuali, boss, duplicati, bonus HP/critico, pozioni, giornaliere, abilità B6; nessun refactor o restyling.
- Un commit per il fix con codice/test/memoria; preservare modifiche preesistenti, usare “salvataggio”.
- Solo GitHub se successivamente autorizzato; `git.deploymentEnabled: false`, nessun deploy o preview Vercel.

## Review Focus

1. Soglie inclusive: Città4/5 e Torre7/8 devono dare blocco/accesso, senza usare livello della carta o del nemico. Test A e QA1–2.
2. Parametri reali: ID `città` decodificato, ID assente/ignoto e carta ignota devono preservare i fallback esistenti. Test B/C e QA3–4.
3. Caricamento e stato precedente: `ready=false` o zona appena cambiata non devono riusare un nemico già selezionato o mostrare uno scontro prematuro. QA5–6.
4. Bypass UI: disabilitare le option non basta; URL diretto e link di ritorno devono rispettare la policy e conservare la carta. QA1/3/7.
5. Aggiornamenti durante lo scontro: accesso revocato cancella i timer; incremento di livello in zona ancora consentita non riavvia Fight. Nessuna scrittura causata dal blocco. QA8–10.

---

## File map

| File | Responsabilità nel fix |
|---|---|
| Modify `lib/game/battle.ts:44` | Nuovo export puro `resolveBattleZone`, accanto ad availableZones; tutte le formule esistenti invariate |
| Modify `components/Battle.tsx:40` | Provider, risoluzione/accesso, effect di scelta nemico e schermata di blocco |
| Modify `components/Battle.tsx:313` | Option del selettore disabilitate con la stessa policy |
| Modify `tests/battle.test.ts` | Tre regressioni B9 definite sotto; mantenere i test esistenti |
| Read/run `tests/battle-stats.test.ts` | Regressione delle statistiche di base; nessuna modifica prevista |
| Read `app/battle/page.tsx` / `components/GameProvider.tsx` | Chiamanti/contratti già corretti, non modificarli |
| Modify memoria: `PROGRESS.md`, `ROADMAP.md`, `docs/BUG-RILEVATI.md`, riga B9 di `docs/AUDIT-BUG.md` | Solo stato/prove B9; staging separato dagli aggiornamenti B10 già presenti |
| Include docs: piano presente, `docs/superpowers/specs/2026-10-25-b9-accesso-zone-design.md`, `docs/superpowers/reviews/2026-10-25-bugfix-readiness.md` | Documenti locali autorizzati della pianificazione, da includere nel futuro commit B9 per preservare i riferimenti |
| Proposed QA outside repo: `/private/tmp/b9-zone-access-qa.cjs` | Builder e fixture browser descritti al passo5; nessun file applicativo/test CI nuovo |

Le righe si riferiscono alla baseline e sono indizi di navigazione, non posizioni da applicare alla cieca. Nessun nuovo file applicativo necessario.

## Task 1: impedire l'avvio degli scontri nelle zone sopra livello

**Deliverable:** tutti i criteri della specifica verificati con helper puro e componente reale; un solo commit del fix. Non suddividere helper inutilizzato e integrazione UI in commit separati.

**Interfaces:**
- Consumes: `ZONES: readonly Zone[]`, `availableZones(playerLevel: number): Zone[]`, `pickEnemy(zone: Zone, rng?: Rng): Enemy` da `lib/game/battle.ts` e `lib/data/zones.ts`; `useGame(): GameState & GameApi`, con `ready` e `save.level`; `Battle({cardName?,zoneId?})` e il cleanup timer di Fight esistenti.
- Produces, **nuovo export proposto** in `lib/game/battle.ts`: `resolveBattleZone(zoneId: string | undefined, playerLevel: number): { zone: Zone; allowed: boolean }`. `zone` è l'oggetto originale in ZONES, fallback ZONES[0]; `allowed` usa la stessa policy di availableZones. Nessuna mutazione, scrittura o casualità.
- UI output: provider non pronto → preparazione; pronto e non consentito → blocco; pronto e consentito → selezione nemico e Fight come prima. Link esatto `/battle?card=${encodeURIComponent(name)}&zone=foresta`, dove name è già canonico.

- [x] **Step 1: acquisire il checkpoint locale senza modificare i file.**
  Eseguire `git status --short --branch`, `git rev-parse HEAD`, `git diff -- app components lib tests package.json package-lock.json vercel.json`. Salvare stato/diff e copie dei documenti pertinenti in una cartella temporanea prima di editarli. Attesi: codice uguale alla baseline; note B10 e documenti Superpowers già locali. Se il codice pertinente è cambiato, aggiornare il piano con un confronto mirato; non ripetere l'audit completo.

- [x] **Step 2: creare o selezionare il branch del lotto.**
  Controllare `git branch --list work/b9-accesso-zone`; se assente, `git switch -c work/b9-accesso-zone`. Se esiste, verificarne prima l'idoneità; non sovrascriverlo. Conservare tutte le modifiche locali. Usare `using-git-worktrees` solo se durante l'esecuzione risulta necessaria un'ulteriore separazione, senza copiare o rimuovere arbitrariamente il lavoro locale.

- [x] **Step 3: scrivere le tre regressioni pure in `tests/battle.test.ts`.**
  Aggiungere `resolveBattleZone` all'import esistente da `../lib/game/battle`; assert/test/ZONES sono già importati. Aggiungere esattamente i seguenti casi:

```ts
test('B9: accesso alle zone ai livelli di confine', () => {
  for (const [id, level, expected] of [
    ['foresta', 1, true], ['città', 1, false],
    ['città', 4, false], ['città', 5, true],
    ['torre', 1, false], ['torre', 7, false], ['torre', 8, true],
  ] as const) {
    const access = resolveBattleZone(id, level);
    assert.equal(access.zone.id, id);
    assert.equal(access.zone, ZONES.find(zone => zone.id === id));
    assert.equal(access.allowed, expected, `${id}, livello${level}`);
  }
  for (const zone of ZONES) assert.equal(resolveBattleZone(zone.id, 8).allowed, true);
});

test('B9: ID assente o ignoto mantiene la Foresta canonica', () => {
  for (const id of [undefined, '', 'inesistente']) {
    const access = resolveBattleZone(id, 1);
    assert.equal(access.zone, ZONES[0]);
    assert.equal(access.allowed, true);
  }
});

test('B9: ID Città da URL e catalogo senza mutazioni', () => {
  const before = JSON.stringify(ZONES);
  const id = new URL('http://qa.invalid/battle?zone=citt%C3%A0').searchParams.get('zone') ?? undefined;
  assert.equal(resolveBattleZone(id, 4).allowed, false);
  assert.equal(resolveBattleZone(id, 5).zone.id, 'città');
  assert.equal(resolveBattleZone(id, 5).allowed, true);
  assert.equal(JSON.stringify(ZONES), before);
});
```

- [x] **Step 4: eseguire il RED unitario.**
  Run: `node --import tsx --test --test-name-pattern='B9:' tests/battle.test.ts`.
  Atteso prima del fix: export resolveBattleZone assente. È il primo RED del nuovo contratto, non la prova dell'integrazione UI. Non accettare errori di path/dependency come risultato utile; investigarli. Registrare l'esito prima di implementare.

- [x] **Step 5: predisporre la fixture QA ripetibile, soltanto fuori repository.**
  Scrivere il builder proposto `/private/tmp/b9-zone-access-qa.cjs`, riusando il modello di `/private/tmp/build-cardgame-planning-qa.cjs` se ancora presente. Se i temporanei sono spariti, ricreare dal seguente contratto, senza dipendenze nuove:
  - esbuild già disponibile: verificare `node -e 'console.log(require.resolve("esbuild"))'`; bundle browser del Battle reale con alias/tsconfig del repository e React/ReactDOM esistenti;
  - sostituire solo il modulo GameProvider nella fixture con un provider controllabile e `createGameStore`/storage in memoria. Esporre le stesse API, incluso `snapshot()`, e `ready`; nessun accesso a localStorage reale;
  - seed valido con bonus di benvenuto già assegnato, carta Michele e Cesarini posseduta e una copia nota del salvataggio. Controlli UI per livelli1/2/4/5/7/8, ready on/off, zone e card; le modifiche deliberate della fixture al livello aggiornano lo store QA e fissano un nuovo baseline dei contatori;
  - Next Link/useRouter nella fixture aggiornano il percorso QA e i searchParams inoltrati a Battle, come `app/battle/page.tsx`; audio neutralizzato. Non dichiarare questa prova un end-to-end del server Next;
  - strumentare nel solo bundle QA gli ingressi di `pickEnemy` ed `enemyTurn`, senza alterarne i risultati. Esportare nel DOM un `<output id="qa-report">` con JSON `{ready, level, requestedZone, pickEnemyCalls, enemyTurnCalls, writes, saveJson}` aggiornato anche dopo callback. Non basarsi sul numero assoluto di chiamate consentite in StrictMode: confrontare delta dopo assestamento;
  - generare HTML/JS/CSS in `/private/tmp/b9-zone-access-qa/`; avvio previsto `node /private/tmp/b9-zone-access-qa.cjs`, poi `python3 -m http.server 3118 --bind 127.0.0.1 --directory /private/tmp/b9-zone-access-qa` se la porta è libera. Usare gli strumenti browser disponibili; mai riutilizzare ID di tab precedenti.

- [x] **Step 6: registrare il RED UI sulla baseline, prima di modificarla.**
  Nella fixture ready=true/livello1 chiedere Torre tramite query: criterio QA1 richiede «Zona bloccata», zero chiamate a pickEnemy e nessun comando. Il codice vecchio mostra Torre/Attacca e il contatore cresce: **FAIL atteso**, come già osservato nel rapporto. Controllare anche la case QA5 ready=false: la baseline non ha questa guardia. Non eseguire attacchi né assegnare premi per provare il RED.

- [x] **Step 7: implementare soltanto `resolveBattleZone` con la firma del blocco Interfaces.**
  Posizione: `lib/game/battle.ts`, dopo availableZones. Risolvere l'ID con la medesima ricerca/fallback usata oggi da Battle e verificare appartenenza alle zone consentite da availableZones. Mantenere riferimenti originali, soglie e tutte le altre funzioni invariati.

- [x] **Step 8: verificare il GREEN puro e le regressioni correlate.**
  Run: `node --import tsx --test tests/battle.test.ts tests/battle-stats.test.ts`.
  Atteso: tutti i test passano, compresi i tre nuovi B9. Questa prova non certifica ancora la guardia UI: il RED UI si risolve nei passi successivi.

- [x] **Step 9: collegare provider ed effect nel contenitore Battle.**
  In `components/Battle.tsx:40` aggiungere useGame e usare resolveBattleZone al posto della risoluzione locale della zona; nome carta/fallback e key restano invariati. Nell'effect, prima di pickEnemy, se `!game.ready || !allowed` azzerare picked e uscire. Dipendenze: `[key, zone, game.ready, allowed]`; non aggiungere tutto game/save o il livello grezzo, per non riestrarre il nemico quando il livello cambia ma l'accesso resta valido. Nessun hook condizionale.

- [x] **Step 10: aggiungere gli stati render prima del controllo picked e del mount di Fight.**
  Ordine: !ready → CatalogFrame con «Preparazione del combattimento…»; !allowed → CatalogFrame con titolo «Zona bloccata», testo «Questa zona richiede il livello N. Il tuo livello è L.» e Next Link «Torna alla Foresta» con href del blocco Interfaces; altrimenti preparazione picked/Fight preesistenti. Il blocco non avvia Fight o timer. Importare Link da next/link, già dipendenza esistente. Riutilizzare struttura/stili correnti, senza aggiungere CSS.

- [x] **Step 11: proteggere le option del selettore già in Fight.**
  In `components/Battle.tsx:313`, per ogni z aggiungere `disabled={!resolveBattleZone(z.id, game.save.level).allowed}`. Mantenere etichette, valori e router.push esistenti. Nessun filtraggio distruttivo del catalogo e nessuna regola distinta dal contenitore.

- [x] **Step 12: verificare i tipi.**
  Run: `npm run typecheck`.
  Atteso: exit0. Se il codice cambia dopo un errore, rieseguire solo i controlli interessati; un fallimento non è motivo per aggiungere dipendenze o rifattorizzare altri moduli.

- [x] **Step 13: effettuare una sola passata GREEN browser con la checklist seguente.**
  Ricostruire il bundle QA sul codice finale. Per ogni caso registrare stato/UI, delta dei contatori e salvataggio, usando controlli/DOM della fixture. Valori baseline sempre dopo bootstrap o modifiche deliberate del seed.

| QA | Azione | Asserzioni che determinano PASS |
|---|---|---|
|1|Livello1, URL Torre e poi Città|Titolo Zona bloccata; richiesto8/5 e attuale1; nessun Fight/comando; ΔpickEnemy=0, ΔenemyTurn=0, Δwrites=0 e saveJson identico|
|2|Città4→5, Torre7→8; tutte le zone a8|Blocco sotto soglia, Fight esattamente alla soglia; accessi a8 consentiti; nessuna soglia cambiata|
|3|URL `zone=citt%C3%A0`, poi link Torna alla Foresta|Policy Città; link verso Foresta con la stessa carta canonica e corretta codifica del nome; nessuna scrittura dal blocco/ritorno|
|4|Zona assente, vuota o ignota; card assente/ignota|Foresta; fallback nome/statistiche Michele Castaldo come prima, senza cambiamenti al catalogo|
|5|ready=false con livello8 e Torre, poi ready=true|Prima solo preparazione e nessuna estrazione/Fight; poi Torre consentita, nessun falso blocco persistente|
|6|Prima Torre consentita, poi altra zona o ready=false|Nessun nemico precedente mostrato nella nuova zona o mentre il provider non è pronto; picked invalidato, nessun timer rimasto attivo durante l'attesa|
|7|Select a livello1/5/8|Option abilitate: solo Foresta / Foresta+Città / tutte; requisiti visibili. Verificare anche URL diretto: la select da sola non costituisce PASS|
|8|Torre a8: attacco non letale, subito livello7|Fight smontato; dopo una finestra superiore ai700ms della risposta, ΔenemyTurn=0 e nessun premio tardivo. La fixture può esporre un segnale DOM dopo1s per attendere la verifica senza polling fitto|
|9|Foresta consentita a1: attendere turno pronto, poi livello2|Nessun nuovo pickEnemy, HP/log dello scontro non resettati, nessun remount per il solo aumento di livello|
|10|Blocco/ritorno e ripetizione dei casi senza vittorie|Valuta, XP, inventario, equipaggiamento e saveJson invariati rispetto al baseline; contare separatamente le scritture deliberate dei controlli QA|

  Salvare almeno la prova del blocco con livello/richiesta, il contatore zero e il ritorno con carta preservata. Non usare salvataggi reali. Se compare una regressione B6, documentarla e fermarsi: non ampliare questo lotto.

- [x] **Step 14a: eseguire la suite completa sul codice finale, una volta.**
  Run: `npm test`; atteso exit0 e tutti i test passati. Riutilizzare il typecheck del passo12 se il codice non è cambiato; altrimenti eseguirlo sul nuovo codice finale. Non richiedere una mutazione deliberata della persistenza: B9 non cambia dati/valuta/schema.

- [x] **Step 14b: verificare la build locale, una volta, ripristinando il dev.**
  Identificare e fermare il server dev locale effettivamente in uso; run `npm run build`, atteso exit0, poi ripristinare il dev sulla porta precedente, ad esempio `npm run dev -- --hostname 127.0.0.1 --port 3103` solo se quella è la porta rilevata. Non avviare Vercel. Il warning noto del lockfile esterno va registrato, non corretto in questo lotto.

- [x] **Step 15: aggiornare soltanto la memoria B9 con prove effettive.**
  In PROGRESS annotare comportamento, comandi/esiti reali, limiti e prossimo obiettivo B10 senza inventarne le regole; in ROADMAP e BUG-RILEVATI segnare B9 concluso solo se tutti i QA passano, portando i problemi funzionali da4 a3; aggiornare la sola riga B9 dell'audit storico. Conservare percentuali approvate e note B10 preesistenti. Piano, specifica e rapporto accompagnano il fix.

- [x] **Step 16: controllare il diff e preparare uno staging selettivo.**
  Run: `git diff --check`; leggere il diff del lotto e confrontare il checkpoint del passo1. Stage: `git add lib/game/battle.ts components/Battle.tsx tests/battle.test.ts`; per i documenti già modificati usare hunk selezionati, ad esempio `git add -p PROGRESS.md ROADMAP.md docs/BUG-RILEVATI.md docs/AUDIT-BUG.md`, mai git add indiscriminato. Per i soli tre documenti locali della pianificazione autorizzata: `git add docs/superpowers/plans/2026-10-25-b9-accesso-zone.md docs/superpowers/specs/2026-10-25-b9-accesso-zone-design.md docs/superpowers/reviews/2026-10-25-bugfix-readiness.md`. Includere solo gli hunk B9; se mescolati con modifiche utente non separabili, fermarsi e concordare il confine. Leggere `git diff --cached` ed eseguire `git diff --cached --check`; i file estranei devono restare fuori dallo staged.

- [x] **Step 17: creare il solo commit della correzione dopo le verifiche.**
  Quando l'utente avrà autorizzato l'esecuzione: `git commit -m "Corregge B9: accesso alle zone vincolato al livello"`. Verificare messaggio, file e stato locale; riportare SHA, test e limiti. Nessun commit separato dell'helper, nessun secondo commit di sole note post-push, nessuna modifica ai file non tracciati dell'utente.

## Pubblicazione e recupero, separati dall'avvio dell'implementazione

La richiesta originaria autorizzava soltanto la scrittura del piano; l’utente ne ha poi approvato l’esecuzione locale, limitata a B9, con arresto prima di merge/push. La pubblicazione non è autorizzata in questo lotto.

Per pubblicare il lotto verificato: controllare eventuali nuovi commit dei collaboratori, preservare la storia; verificare nel commit `vercel.json` con `git.deploymentEnabled: false`; merge --no-ff in main e unico push GitHub. Controllare SHA remoto e stati una volta, senza dichiarare aggiornato il sito e senza secondo push documentale. Niente force push o cancellazioni di branch/PR altrui. In caso di blocco conservare il lavoro e dire cosa resta locale.

Annullamento del solo fix: `git revert <SHA-del-commit-B9>`; il segnaposto va sostituito dallo SHA reale riportato al passo17. Non usare reset --hard, non cancellare salvataggi/chiavi legacy, non coinvolgere i lotti B6 o le modifiche B10 preesistenti. Se viene annullato il merge in main, valutare il parent appropriato prima di revertire: non duplicare l'annullamento del fix e del merge.

## Copertura e auto-revisione

| Criterio della specifica | Passi di copertura |
|---|---|
|Livello giocatore, soglie e fallback|Interfaces, test A/B/C, QA1–4|
|ready, nessuna scelta nemico/Fight prima dell'accesso|Step9–10, QA1/5/6|
|Testo esatto e carta preservata nel ritorno|Step10, QA3/4|
|Select e bypass URL|Step11, QA1/7|
|Cambio livello/salvataggio e cleanup|Step9, QA6/8/9|
|Nessuna modifica dati o nuove regole B10|Constraints, QA10, Step14–16|
|Verifiche, memoria, commit e ripresa|Step12–17, pubblicazione/recupero|

Auto-revisione eseguita durante la scrittura: un solo deliverable, firme e campi coerenti, cinque Review Focus con test proprietario, nessun requisito della specifica lasciato senza copertura. I corpi delle funzioni applicative non sono trascritti nel piano. Alla stesura i test/QA sopra erano soltanto pianificati; gli esiti successivi sono registrati nella sezione finale.

## Handoff originale (superato dall’approvazione dell’esecuzione)

Specifica approvata; chiedere la revisione di questo piano, mantenendo il metodo diretto e sequenziale già scelto. Non proporre di nuovo una scelta fra modalità di esecuzione.

Comando testuale utilizzabile **dopo la revisione del piano**:
> Approvo il piano `docs/superpowers/plans/2026-10-25-b9-accesso-zone.md`. Implementa soltanto B9 direttamente e in sequenza con superpowers:executing-plans, test-driven-development e verification-before-completion, leggendo anche la specifica collegata. Preserva le modifiche locali e fermati a fine lotto con le prove; non passare a B10 e non eseguire merge, push o deploy senza mia autorizzazione.

Fermarsi se cambiano i requisiti, serve una migrazione o una nuova regola, manca un controllo richiesto, una verifica fallisce senza causa o non si riescono a separare gli hunk utente nello staging. Aggiornare il solo piano interessato, senza ripartire con un audit generale.

## Esito dell’esecuzione — 2026-10-25

- Tre test B9 RED (ERR_ASSERTION su contratto assente, namespace import transitorio poi rimosso), quindi GREEN15/15 in battle.test e battle-stats.test. RED UI: Torre giocabile a livello1 e Fight visibile anche con ready=false; corretti entrambi.
- `npm run typecheck` exit0; `npm test`223/223, exit0; `npm run build` exit0. Il primo npm test non ha avviato test per EPERM sul socketIPC di tsx; prima escalation scaduta, unico ritento autorizzato riuscito. Suite effettiva eseguita una sola volta. Build con dev3103 fermato e poi ripristinato; solo warning preesistente sul lockfile esterno.
- QA1–10 PASS: URL Torre/Città a1 bloccati con pick0/turni0/scritture0; confini4/5 e7/8; select1/5/8; URL Città codificato e ritorno con Michele e Cesarini; fallback Michele Castaldo19/100/11/24; ready=false/true a8 senza avvio prematuro, nemici coerenti al cambio zona.
- Timer: attacco Torre400→328, subito livello7, oltre1100ms nessuna risposta/premio/scrittura tardiva. Foresta1→2 conserva pickEnemy, HP e cronaca. Ogni snapshot conserva tutti i campi del salvataggio eccetto gli aggiornamenti deliberati del livello nei controlli QA.
- Fixture locale fuori repository: `/private/tmp/b9-zone-access-qa.cjs`, evidenze `/private/tmp/b9-browser-evidence.json`, immagine `/private/tmp/b9-blocked.png`; temporanei non distribuiti e non necessari ai test CI. Battle/store reali, provider in memoria e router/Link sostituiti: non E2E del server Next, nessun salvataggio reale usato.
- Auto-revisione di diff/contratti e Review Focus completata; nessun subagente secondo richiesta diretta/sequenziale. Il solo helper e le due guardie condividono availableZones; nessun cambiamento B6/persistenza/formule. Modifiche documentali B10/B1 già presenti e file utente preservati fuori dallo staging selettivo.
- Punto di arresto: solo commit locale B9. Nessun merge/push, nessun deploy o preview; vercel.json invariato con blocco globale Git. Ulteriori regole B10 non implementate.

## Autorizzazione all’integrazione — turno successivo, 2026-10-25

L’utente ha approvato merge e push GitHub del fix B9, preservando le modifiche locali e Vercel disabilitato. Questa autorizzazione sostituisce il precedente punto di arresto. Commit del fix `3b415e0` preservato; merge --no-ff e unico push del lotto. Memoria dell’autorizzazione inclusa nel merge, note B10/B1 e file utente esclusi. Riutilizzare suite223/typecheck/build/QA solo dopo verifica che il contenuto applicativo sia identico. Controllare SHA/stati GitHub dopo il push; esiti nella risposta finale, nessun secondo push documentale.
