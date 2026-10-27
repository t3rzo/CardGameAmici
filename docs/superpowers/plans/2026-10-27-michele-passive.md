# Michele passive — Implementation Plan

Aggiornamento richiesto dall'utente: revisione grafica con durata5s e ki persistente; implementata e verificata sotto, senza cambi ai valori delle passive.

> Esecutore: superpowers:executing-plans, diretto e sequenziale secondo istruzioni del repository; nessun subagente automatico.

**Goal:** completare le tre passive di Michele, trasformazione audiovisiva e verifica senza cambiare salvataggi.
**Architecture:** helper puri in lib/game/michele-passives.ts, integrazione locale in Fight e anteprime, presentazione dedicata. Nessun engine generico.
**Tech Stack:** TypeScript, React, CSS, Web Audio, node:test già presenti.
**Spec:** ../specs/2026-10-27-michele-passive-design.md

## Vincoli e fonti
Worktree work/michele-passive da ebf22c3; Desktop dirty intatto. Graphify Obsidian consultato per Battle/Fight/playerBattleStats/calcDamage e import; non segue questo worktree, verificare sorgenti reali. Nessuna dipendenza, schema, deploy o salvataggio reale. Rendering incumbent Risonanza, animazione scoped arena e reduced-motion. Audio da controllare: il gioco attuale ha mute per audio carte ma nessun volume globale SFX; aggiungere controllo condiviso soltanto per la trasformazione se necessario, senza alterare altri audio.

## Review Focus
Colpo letale e Trappola nello stesso evento; revoca accesso/unmount in animazione; doppio clic e premi unici; anteprime con trasformazione e terzo colpo; assenza di alterazioni per duo/altre carte e cancellazione audio/mute.

### Task 1 — Regole pure
- [x] Test tests/michele-passives.test.ts: conteggio 0/1/2, floor +33%, Furia/critico, abilità non offensive escluse, Fondatore una volta, soglia 33% esatta, 150HP/49→143, esiti/riflessi, trasformazione unica, statistiche/equip/Scudo e reset/duo.
- [x] Eseguire node --import tsx --test tests/michele-passives.test.ts, osservare RED.
- [x] Implementare lib/game/michele-passives.ts: createMichelePassives(name), passiveStats(base,state), resolveMicheleAttack, resolveMicheleResponse, completeMicheleTransformation. Nessun RNG aggiuntivo o scrittura.
- [x] GREEN mirato e commit con specifica/piano/memoria.

### Task 2 — Combattimento e presentazione
- [x] Copiare immagine fornita in public/images/michele-ssj3.jpg ottimizzata senza alterazione del contenuto.
- [x] Integrare helper in components/Battle.tsx, anteprime accurate e descrizioni passive anche in CardDetail. Stato transforming in ref, blocco comandi, timer puliti; ripresa beginPlayerTurn una volta.
- [x] Aggiungere components/MicheleTransformation.tsx, CSS scoped e lib/transformation-audio.ts con suono sintetico cancellabile e impostazioni volume/mute. Cura/forma applicate a fine sequenza; reduced-motion, focus e responsive.
- [x] Test comportamentali audio e presentazione/integrazione prima del codice corrispondente; GREEN e typecheck.

### Task 3 — Verifica e consegna locale
- [x] QA browser fixture in memoria con provider reale/adattato e routing isolato, viste desktop/mobile, audio e reduced-motion, no salvataggi reali.
- [x] Suite completa, typecheck, build, diff-check, detector impeccable e autorevisione (divieto repository di subagenti automatici prevale sulla skill).
- [x] Aggiornare docs/PROGRESS-GAMEPLAY.md, ledger e rapporto con risultati reali. Commit locali, nessun merge/push prima della revisione visiva richiesta dal repository.

## Ledger conclusivo
- Task 1: complete — 9 test regole RED (modulo assente) → GREEN; nessuna scrittura del salvataggio.
- Task 2: complete — 4 test presentazione/audio RED → GREEN, integrazione browser. Fix osservati RED/GREEN: mute perso a Nuovo incontro; frazioni della difesa visualizzate con artefatti floating point.
- Task 3: complete — suite320/320, typecheck/build PASS, detector [], 21 voci browser, diff-check prima del commit.
- Ruling: esecuzione e revisione dirette, senza subagenti — istruzioni del repository; limite: nessuna revisione indipendente.
- Ruling: volume/mute dedicati alla trasformazione nel componente Battle — nessun controllo globale SFX esistente; conservati tra incontri, nessuna nuova chiave di salvataggio.
- Ruling: formule pregresse di Furia e critico conservate, bonus Il Terzo sul danno finale; niente arrotondamento delle statistiche trasformate. Evita cambi alle altre carte.
- Ruling: unico commit del personaggio con codice, test e memoria — lotto coeso, revisione visiva prima di merge; nessun push o deploy.

## Revisione grafica successiva — completata
- [x] Regressione audio: tutte le sorgenti durano5s, test iniziale2s fallisce, poi GREEN; durata condivisa da timer, CSS e audio.
- [x] Ki procedurale Canvas attorno alla carta e nella rivelazione,30fps massimi, nessun uso del RNG di gioco; sospensione via visibilità/intersezione e pulizia dei listener/frame. Badge opaco durante SSJ3 per evitare backdrop blur sopra una sorgente animata.
- [x] Browser desktop/mobile e reduced-motion, suite321/321, typecheck/build/diff-check, detector `[]`. Rimane revisione visiva prima dell'integrazione.
