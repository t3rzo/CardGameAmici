# Rilascio completo aree e prova —30 ottobre2026

Approvazione esplicita dell’utente: «Va bene, approvo. Unisci le nuove aree e il combattimento di prova su main e pubblica tutto su GitHub. deploy su vercel». Supera il divieto storico Vercel per questo rilascio. Non riattivare i deploy Git automatici.

## Perimetro
Base main/origin/main cb33c9baedd5e34408c96eb53fc697517557c79c. Integrare e967b9a (LungomareLv12/Stepan2500HP,TronoLv16/Pinguino5000HP,foto originali,normali avanzati,aree iniziali intatte) ed e45a2fa (prova100000HP da selettore zone,cambio carta posseduta,nessun premio/penalità/giornaliera). Tutte le precedenti passive, audio, tema e dominio60fps già inclusi nella base.

Inventario:54rami locali tutti antenati della feature,11worktree. Desktop ha dieci documenti tracked dirty e strumenti/config locali untracked: non pubblicarli, preservarli. Vecchio B4: sei file dirty più due untracked; i file diversi dalla versione corrente coincidono con d530351 già integrato, gli altri sono identici al rilascio. Non ripristinare codice vecchio.

## Verifiche
Codice applicativo invariato dopo447/447test (`npm test`), `npm run typecheck -- --incremental false`, `npm run build` PASS. Ultimo ritocco solo distacco12px fra selettori, compreso nel controllo tipi/build e browser finali. Revisione indipendente senza problemi importanti,37test mirati PASS; due mutazioni rilevate e ripristinate. Browser reale1280/320 su fixture solo in memoria: foto/HP,accessoLv1,cambio carta,attacco/Termina/riavvio,vittoria/sconfitta senza scritture,nessun overflow/errore console. Nessun salvataggio reale usato. Dettagli in2026-10-30-aree-avanzate-esito.md.

## Procedura autorizzata
Backup recuperabile di tutte le note dirty Desktop; stash dei soli file sovrapposti, merge --no-ff della feature in main e riapplicazione delle note, risolvendo eventuali conflitti senza perdere contenuti. Verificare albero applicativo uguale alla feature, tutti gli antenati e git.deploymentEnabled:false. Unico push main, controllo SHA remoto e stati GitHub.

Deploy manuale da `git archive` pulito del commit main esatto al progetto esistente gachamico/team GachaCardGameFriends. Copiare soltanto identificazione progetto .vercel/project.json, nessun.env locale o strumento privato. Verificare READY/production,meta SHA,alias gachamico.vercel.app,route HTTP200,bundle con entrambe le aree/prova/HP e foto byte-identiche. Controllare anche asset e dominio/audio delle funzionalità precedenti. Esiti post-push in risposta e/private/tmp; nessun secondo push di sole note.

Limiti: Safari/iPhone fisico non verificato; segnalazione generale SFX Safari precedente resta separata. Nessuna modifica a dominio,accessi o impostazioni del progetto.
