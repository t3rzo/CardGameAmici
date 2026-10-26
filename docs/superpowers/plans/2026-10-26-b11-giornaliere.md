# B11 giornaliere — Implementation Plan

> Esecuzione diretta con superpowers:executing-plans e TDD, senza subagenti come richiesto dal progetto.

**Goal:** rendere operative le quattro missioni con notifica e Riscuoti una sola volta.
**Architecture:** progressi opzionali retrocompatibili nel salvataggio v1, eventi e riscossione nello store, vista unica nei pannelli. Non cambiare le formule di combattimento.
**Tech Stack:** TypeScript, React19, Next15, node:test/tsx, esbuild già presente.
**Spec:** ../specs/2026-10-26-b11-giornaliere-design.md (approvata).

## Vincoli e rischi da coprire
- Giorno Europe/Rome, ×10 e duplicati inclusi; premi 50/120/80/100 invariati.
- Una scrittura per premio+flag, eventi solo riusciti; nessuna modifica a chiavi legacy/salvataggi reali.
- Test per doppio clic, riavvio/import, quota, conflitto, ID sconosciuti, data scaduta, ora legale.
- File condivisi del checkout originale preservati, nessun deploy o push implicito.

## Task 1 — Registro, eventi e riscossione
Files: lib/save.ts, lib/data/tasks.ts, lib/game/daily-tasks.ts (nuovo), lib/game/store.ts, tests/daily-tasks.test.ts (nuovo).
Interfacce: DailyTaskSnapshot {day,tasks,claimable}; GameStore.recordBattleWin(), claimDailyTask(id,day), refreshDailyTasks(). Stato UI: progress/target/completed/claimed.
- [x] Test regressione su summon3 senza notifica/registro; eseguire RED.
- [x] Implementare progressi opzionali sanitizzati, giorno italiano e transazione di claim con persistenza richiesta.
- [x] Testare soglie, ×10/duplicati, fallimenti, import/riavvio, flag preesistenti, cambio giorno/DST; verifica di sensibilità togliendo deliberatamente la guardia doppia riscossione.

## Task 2 — Collegamenti e pannelli
Files: components/GameProvider.tsx, components/Battle.tsx, components/Shell.tsx, components/redesign/RisonanzaPanels.tsx, components/redesign/panels.css; nuovo componente condiviso solo se evita divergenze.
- [x] Collegare una vittoria esclusivamente nel finish vittorioso già protetto contro doppie chiamate, senza cambiare premi/formule.
- [x] Esporre API e snapshot dal provider; refresh del giorno con timer/focus/visibilità, nessuna scrittura per il solo passare del tempo.
- [x] Sostituire letture legacy dei pannelli con vista comune, contatori, stato, indicatore premi disponibili e Riscuoti accessibile; aggiornare descrizioni gacha/duplicati.
- [x] Browser con store in memoria: completamento/notifica, pannello, claim/doppio clic, ricaricamento, mobile e tastiera; nessuna lettura o scrittura di salvataggi reali.

## Task 3 — Verifica e consegna
- [x] Typecheck, test proporzionati e build finale una volta sul codice finale; ispezionare il diff.
- [x] Aggiornare PROGRESS.md e docs/PROGRESS-GAMEPLAY.md solo con prove effettive.
- [x] Un commit del bug con codice/test/memoria sul branch work/b11-giornaliere; niente merge/push/deploy senza autorizzazione del lotto.

## Esito e decisioni di esecuzione
15 test nuovi, suite269/269, typecheck/build PASS; RED iniziale e prova di sensibilità del claim documentati nei progressi. La suite ha rilevato11 regressioni del contratto di identità snapshot: corretta getState mantenendo lo snapshot corrente se il giorno non cambia, suite finale verde. Il browser ha mostrato che il dialog vittoria copre il toast: aggiunto status visibile nel dialog, prima riprodotto da test RED. Storage errore/quota produce log diagnostici attesi nei test. Autorevisione diretta, nessun subagente automatico. Prova mobile tramite iframe390×844, nessun telefono fisico/E2E Next. Unico lotto/commit locale; integrazione e pubblicazione sospese in attesa dell'autorizzazione specifica.
