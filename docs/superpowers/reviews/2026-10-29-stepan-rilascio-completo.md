# Rilascio completo Stepan e Cesarini — 2026-10-29

## Autorità e perimetro
Approvazione esplicita della grafica e richiesta di merge main, push GitHub e deploy completo Vercel. Pubblicare tutti i lavori completati e approvati delle altre chat, preservando salvataggi e modifiche locali. Deploy Git automatici sempre disabilitati.

## Inventario verificato
Base main/origin89b2969, feature7cffe7a. Tutti49rami locali sono antenati del ramo di rilascio, senza altri lotti esclusi;10worktree controllati. Restano10documenti modificati e untracked sul checkout principale: backup e stash temporaneo dei soli tracked prima del merge, ripristino dopo. Nel vecchio b10-incontri-boss,7sorgenti non committati risultano identici a d530351 già integrato; tre differiscono dal main solo perché questo contiene evoluzioni successive. Nessuna copia sovrascritta.
Il rilascio conserva tema iniziale Risonanza, equipaggiamenti/bilanciamento, boss, giornaliere, UI, dieci effetti audio incluso ki, Michele singolo e duo. Aggiunge Rimpatriata, Combinazione inaspettata, HUD e descrizioni di Stepan condivise fra banner e collezione. Il problema SFX su Safari resta aperto: presenza degli asset e collegamenti non sono prova di udibilità.

## Verifiche riutilizzate sullo stesso codice applicativo
360/360 npm test, npm run typecheck -- --incremental false, npm run build, git diff --check PASS.37test mirati e QA browser1280/320px con dati in memoria:esempio61HP, Furia/Scudo/Rapidità/cura, terzo/quarto colpo, doppio KO e nuovo incontro, stessa scheda da banner e collezione. Impeccable senza rilievi, revisione indipendente senza bug. Solo documenti cambiati dopo queste verifiche; warning Next lockfile esterno già noto.

## Pubblicazione e criteri di esito
Merge --no-ff che preserva la storia, un solo push main, controllo SHA remoto e stati GitHub; verificare deploymentEnabled:false prima del push. Deploy manuale da archivio pulito del commit main esatto, copia del solo collegamento al progetto Vercel esistente, nessun.env.local né documenti utente non committati.
Dopo il deploy verificare READY, commit metadata e alias gachamico.vercel.app; cinque route200, tema iniziale corretto, bundle con entrambe le nuove passive e HUD, funzioni precedenti conservate, dieci asset audio identici al commit. Controllo browser pubblico in sola lettura, senza scontri o evocazioni sul salvataggio reale. Esiti nella risposta e in artefatti /private/tmp, senza secondo push di sole note.
