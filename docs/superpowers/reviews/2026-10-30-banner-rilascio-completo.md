# Rilascio completo banner e chat precedenti —30 ottobre2026

Richiesta esplicita dell’utente: «va bene, approvo la grafica. fai il merge su main e pubblica su GitHub e su vercel ANCHE LA MODIFICA DELLE CHAT PRECEDENTI. tutto in vercel». Autorizza il rilascio manuale completo; git.deploymentEnabled:false resta invariato.

## Perimetro verificato
Base main/origin/main94be0a5. Banner a50efb9: tutti i5mitici, rotazione6s, dissolvenza600ms anche con immagini in cache, testo animato, pausa/riprendi e selezione manuale; stop riduzione movimento/documento nascosto/fuori schermo/evocazione occupata. Include Ugo/Hakari verde a8df6dd dell’altra chat: aura/video dietro carta, Jackpot/slot/Bangers/banconote, tema verde temporaneo e nuovo audio, intro e regole conservati. Merge di integrazione cd3f0fa sul ramo work/banner-mitici-animato.

56rami locali e12worktree censiti: il solo lotto mancante era a8df6dd, ora incluso. Tutto il resto è antenato del rilascio: tema iniziale, controlli giornalieri, audio/ki, equipaggiamenti/bilanciamento, passive Michele/Michele-Bruno/Stepan-Cesarini/Antonio/Ugo, dominio60fps, boss/aree avanzate e prova100000HP. Nel vecchio worktree B4, tutti i9file applicativi/test dirty o untracked coincidono con d530351 già integrato; non ripristinare versioni vecchie. Gli altri dirty sono soltanto note.

## Verifiche e limiti
`npm test`:453/453 PASS. `npm run typecheck -- --incremental false` e `npm run build`:PASS sul codice integrato, server dev fermato prima della build. Warning Next lockfile esterno preesistente. Revisione indipendente banner:nessun problema bloccante; review/QA del lotto Hakari documentate nel suo esito, applicazione invariata nell’integrazione. Diff-check sorgenti PASS; sola licenza font originale mantiene terminatoriCRLF e uno spazio del testo upstream, non riscritta.

Banner già verificato browser Next reale1280/320px (rotazione/ripresa dal quinto, pausa persistente, tutti i5nomi, immagini caricate, nessun overflow/intersezione testo-comandi). Hakari già verificato1280/320 con fixture solo memoria, pausa/riduzione/cold-cache/uscita e zero scritture. Nessun salvataggio reale o dispositivo fisico usato; SFX Safari fisico rimane limite precedente separato. Log integrati:/private/tmp/banner-release-{tests,types,build}.log.

## Procedura
Backup recuperabile dei10documenti dirty Desktop in/private/tmp/banner-release-local-backup-tywk60v8. Stash soltanto dei documenti sovrapposti, merge --no-ff in main, riapplicazione delle note e controllo della loro conservazione. Nessuna modifica ai file untracked dell’utente o alle altre chat. Unico push main dopo verifica deploymentEnabled:false; controllare SHA remoto e stati GitHub.

Deploy dal git archive pulito dello SHA main esatto: copiare soltanto .vercel/project.json del progetto gachamico/team esistente, nessun.env o strumento privato. Meta SHA e branch main. Controllare READY/production,alias gachamico.vercel.app,route HTTP200,bundle con rotazione e Hakari oltre ad aree/prova e asset nuovi/precedenti byte-identici. Nessuna modifica a dominio,accessi o impostazioni. Esiti post-push in risposta e artefatti temporanei, senza secondo push di sole note.
