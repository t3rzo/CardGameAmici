# Rilascio completo rifiniture Ugo — 2026-10-29

L’utente ha approvato ingresso del dominio, suoni, dado leggibile e correzione HUD e richiesto esplicitamente merge main, push GitHub e deploy Vercel completo. Includere4e0ea23 e9a31f94 sopra la base main5438d66, che già comprende tutte le precedenti funzionalità, tema e audio.

## Inventario

Fetch effettuato; origin/main5438d66. Tutti52rami locali sono antenati della feature;10worktree controllati. I9sorgenti nel vecchio worktree B4 coincidono byte per byte con d530351 già integrato. Non ripristinarli. Dieci documenti tracked dirty e untracked del Desktop devono restare locali: backup/stash dei soli tracked, merge --no-ff, riapplicazione e confronto dei contenuti delle modifiche. Nessun salvataggio reale coinvolto.

## Verifica del codice finale

434/434 test (`node --import tsx --test --test-concurrency=4 tests/*.test.ts`), `npm run typecheck -- --incremental false`, `npm run build`, diff check PASS. QA in memoria già effettuata sullo stesso codice: layout1280/768/320, ritratto/nome/HP liberi, nessun overflow, modificatori/Rapidità e stato attesa leggibili. Intro mani2500ms, parole600/1250ms, due impatti1,1s; dado1600ms. Mute, movimento ridotto e sospensione/ripresa verificati. Nessun cambio di regole/audio al momento del rilascio.

## Pubblicazione

Unico push main dopo merge --no-ff. Conservare `git.deploymentEnabled:false`. Deploy manuale da archivio pulito del commit main esatto, senza.env.local, note private o file untracked. Riusare soltanto l’identità Vercel gachamico esistente.

Controlli remoti: SHA GitHub e stati; Vercel READY/production/meta SHA/alias;7route HTTP200; bundle aggiornati con DOMAIN/EXPANSION/sottotitolo, impatti, tempi1600/2500 e pannello sotto i combattenti. Hash/MIME di tutti21audio Ugo, font Anton/BlackOps, video/poster e asset/audio precedenti. Confermare byte-range MP4. Esiti remoti nella risposta e in/private/tmp, senza secondo push di note.

Limite: Safari/iPhone fisico non verificato; la precedente segnalazione generale SFX resta separata.
