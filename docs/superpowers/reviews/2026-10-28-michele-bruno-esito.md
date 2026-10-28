# Michele e Bruno — esito locale 2026-10-28

## Implementazione
- `lib/game/michele-bruno-passives.ts`: stato temporaneo esclusivo del duo; cura floor(min(25% HP persi,8% massimo effettivo)), consumo una volta prima del turno; contatori saturi1/2 e bonus ATT/DIF×1.20 senza arrotondamento intermedio.
- `components/Battle.tsx`: HP persi dopo Scudo, esiti prima della cura, beginPlayerTurn (non seconda azione Rapidità), conteggio dopo azioni valide e prima della risposta, stime e statistiche coerenti; reset finale/fuga/retry.650ms di lettura dell'impatto soltanto per il duo.
- `lib/data/passives.ts`, `components/CharacterPassivesPanel.tsx`, `components/redesign/passives.css`: due regole complete e HUD, stesso pannello da banner e collezione; stile esistente mantenuto.
- Test dedicati, test catalogo e due controlli aggiuntivi nella fixture in memoria. Nessuna modifica a salvataggi, skill assegnate, audio, economia o altre passive.

## Verifiche eseguite
Baseline15/15. RED: modulo mancante; catalogo/pannello senza le due passive. GREEN27/27 con `node --import tsx --test tests/michele-bruno-passives.test.ts tests/character-passives.test.ts tests/michele-passives.test.ts tests/player-actions.test.ts`.

`npm test`:346/346. `npm run typecheck -- --incremental false`:PASS. `npm run build`:PASS (warning preesistente di Next sul lockfile esterno). `git diff --check`:PASS. Impeccable detect sui tre target UI:[] (nessun rilievo).

Browser sulla fixture `QA_PORT=3131 node scripts/qa-michele.cjs`, store Map senza accesso ai salvataggi reali:
-100HP,24danni →76HP e6pendenti →82HP a inizio turno; turno non disponibile prima della cura.
-Furia/attacco/Scudo →compiti completi,ATT36 e DIF15.6 con Scudo (snapshot30/10); risposta successiva20danni, cura5. Stato a49HP.
-Due Furia con ricarica: danni36+attacco24+Furia36, nessun bonus retroattivo; solo dopo ATT36/DIF12.
-Rapidità:97HP prima e dopo entrambe le azioni; una sola cura, compiti1/1+1/2.
-Rigenerazione a HP pieni:conteggia una skill. Fuga:stato azzerato. Colpo letale:sconfitta senza cura. Vittoria riflessa:38HP senza recupero successivo. Retry:100HP e contatori0/0.
-Collezione→scheda e banner→scheda: testi identici, zero scritture.320px:larghezza e scrollWidth320, regole leggibili.

Prove salvate in `/Users/afppar017/.codex/visualizations/2026/10/27/01a17ecc-48d5-7930-9d53-68bb2ea2c6a2/duo-browser-evidence.json`, screenshot `duo-compiti-desktop.png`, `duo-brezza-pendente.png`, `duo-scheda-desktop.png`, `duo-scheda-320.png`, `duo-passive-mobile.png`.

## Revisione e pubblicazione
Revisione diretta rispetto alla specifica approvata: nessun rilievo bloccante. Non eseguito un ribilanciamento globale, fuori ambito. Il lotto rimane locale per la revisione grafica richiesta dal metodo; nessun merge, push o deploy. I deploy Git automatici restano disabilitati.


## Approvazione del rilascio
Grafica approvata esplicitamente dall’utente2026-10-28, con richiesta di merge su main e push GitHub. Codice applicativo invariato rispetto alle verifiche346/346/typecheck/build/browser; riutilizzata la prova già eseguita secondo Metodo. Vercel non richiesto per questo lotto: git.deploymentEnabled=false preservato. Esito remoto nella risposta finale, senza secondo push di sole note. Prossimo passo autorizzato: intervista sulle passive di Stepan e Cesarini.
