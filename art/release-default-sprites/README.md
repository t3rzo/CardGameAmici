# Apertura automatica degli sprite — QA

Richiesta e conferma dell'utente: usare automaticamente gli sprite dove entrambi i combattenti hanno asset completi; conservare temporaneamente il classico per il cast non ancora prodotto. Nessun selettore ordinario per tornare alle carte.

Codice finale:473test Node PASS,typecheck/build PASS,hash runtime2a1c4123657fe83e(9file) e11mappe PASS,diff check PASS. Nuovo test osservato RED (`off !== loading`),poi GREEN; avvio,errore,retry,risposta tardiva e smontaggio coperti. I test di progressione confrontano premi/XP/giornaliere con e senza snapshot.

Browser locale Next production127.0.0.1:3199 con salvataggio sintetico della precedente QA. Napoli normale Ugo/Matteo: arena pronta senza clic,pulsante Apri Arena2D assente,tre corpi completi. Incontri non supportati Foresta/Mario e Prova conservati. Formati319×897 e1280×900.

Errore simulato temporaneamente nel solo HTML runtime locale: messaggio error autenticato per origine/window/sessione. Classico e retry visibili; dopo il ritardo iniziale Attacca abilitato. Ripristinati byte originali e verificato package_web --check; Riprova ripristina Godot. Nessuna variante QA pubblicata. Console warn/error catturata alla fine:vuota. Dispositivi fisici,FPS e timeout reale40s non misurati; timeout/scarto tentativi vecchi coperti dai test lifecycle.

Screenshot: [mobile](automatic-mobile.png),[errore](error-recovery.png),[desktop](automatic-desktop.png). Produzione e SHA registrati nel resoconto del rilascio dopo verifica remota.

Primo tentativo remoto fermato prima della pubblicazione: esclusione `godot/` troppo ampia eliminava anche `tools/godot/package_core.mjs`. Corretto con pattern ancorati alla root. `vercel deploy --dry --json` prima riproduce l'esclusione,poi include il validatore; build eseguita su fixture dei295file effettivi di upload PASS. Nessuna regressione delle regole; correzione del solo packaging richiede un commit/push aggiuntivo al lotto.

## Esito pubblico verificato

Main06c0d7e; deploymentdpl_AXnv9jB4jdQS9XUjoSv9KVwwdmoH READY,aliashttps://gachamico.vercel.app.7routeHTTP200,20asset identici byte per byte,13bundle con arena automatica e senza i vecchi selettori. [Rapporto completo](production-verification.json). [Hub pubblico osservato](production-hub.png). Git deploymentEnabled=false; nessun file locale Desktop sovrascritto.
