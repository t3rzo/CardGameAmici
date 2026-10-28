# Rilascio completo con correzione tema — 2026-10-28

## Richiesta e perimetro
L’utente ha chiarito che il deploy deve pubblicare tutti i bugfix completati e approvati delle varie chat/worktree, incluso il tema, e non solo i singoli lotti della chat corrente. Autorizzati consolidamento su main, GitHub e deploy manuale Vercel. Deploy Git automatici restano disabilitati.

## Inventario verificato
- main2816cf2 conteneva già equipaggiamento/B4 e bilanciamento, controlli B6, zone/B9, nemici/B7/B13, boss/ricompense, giornaliere, pannelli Hub/Evocazioni, Galleria, audio e nuove passive Michele Castaldo/Michele e Bruno.
- Unico ramo completato non ancora antenato di main: work/fix-theme-flash,060853a. Integrato con --no-ff nel ramo work/rilascio-completo-2026-10-28; unico conflitto nelle note PROGRESS, conservate entrambe le cronologie.
- Audit di tutti i rami locali: tutti inclusi nel ramo di rilascio, nessun ramo completato escluso. Controllati gli stati di tutti i10worktree.
- Nel vecchio worktree b10-incontri-boss restavano9file sorgenti non committati: tutti identici al lotto B4d530351 già antenato di main. Sei sono anche identici al main attuale; CardDetail, GameProvider e store hanno le evoluzioni successive già integrate. Copie locali lasciate intatte.
- Documenti locali/untracked del checkout principale da proteggere prima del merge, senza sovrascriverli o includerli nella pubblicazione.

## Verifiche integrate
`npm test`:347/347; `npm run typecheck -- --incremental false`:PASS; `npm run build`:PASS; `git diff --check`:PASS. Nessun nuovo cambiamento applicativo dopo queste verifiche. Warning lockfile esterno Next preesistente.
Browser sulla vera build di produzione, proxy locale CSP script-src none, senza accesso a salvataggi reali:1280×900 e390×844. Body gallery-theme rs-premium-body, nessun body-forest, sfondo rgb(8,12,36), backgroundImage none; html stesso colore. Loader left0 e larghezza rispettivamente1280/390; scrollWidth coincide col viewport; transizione0s. Nessun verde anche prima di JavaScript/idratrazione.
Prove: /private/tmp/full-release-branches.json e screenshot tema-rilascio-desktop.png / tema-rilascio-mobile.png nella cartella delle visualizzazioni della chat.

## Pubblicazione
Unico merge --no-ff in main e push; archivio pulito del commit esatto per il deploy, senza.env.local o documenti utente. Verificare dopo deploy: READY, SHA main, alias gachamico.vercel.app, cinque route200, CSS/HTML iniziali corretti e tutti10audio identici al commit; mantenere i controlli delle passive e dei pannelli. Esiti remoti nella risposta e in un artefatto locale, nessun secondo push di sole note.
