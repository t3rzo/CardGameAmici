# Cast e rilascio del17 novembre2026

## Contenuto verificato

- Ugo e Cesarini: carta unica,due corpi alleati,HP/turno/passive condivisi,attacchi alternati e compagno fermo.22atlas illustrati,24pose per azione: aggiunti camminata,scatto e rientro distinti. Nel combattimento si usa un solo scatto per tragitto,rientro in guardia verso l'avversario e scie campionate dallo stesso clock.
- Ugo: passo compatto di spalla,pugno con FX dorati. Cesarini: passo laterale più elastico,palmo con onde azzurre. Dominio/esiti/sconfitta restano condivisi.
- Michele Castaldo: già integrato nel renderer principale con il set completo precedente,forma base/SS3,trasformazione,proiettile e «Il terzo»; regole e aspetto approvato conservati. Recuperate9clip illustrate dall'account,estratti7atlas di lavoro; NON sostituiscono il set completo in produzione. La trasformazione illustrata recuperata cambia luce/fodera e non coincide con la SS3 approvata: completamento separato.
- Mario: master approvato,6azioni Seedance2.5 estratte e collegate localmente,scatto basso/rientro senza voltarsi,gesto del berretto alternato nella guardia. Anteprima reale in `art/illustrated-cast/mario/integrated-preview.png`.
- Frontend: intestazione esplicita della carta,stato di caricamento/errore,layout compatto e margini mobile,FX ridotti secondo preferenza di sistema.

## Materiale aperto del cast

Matteo: master esaminato dall'utente e7azioni generate secondo la sua direzione: occhiali guardando a terra,mani strofinate/risata,corsa frenetica e pacche. La sequenza delle pacche richiede ancora rifinitura del contatto; conserva il set precedente nel renderer. Nuovi master Antonio e Bruno pronti per revisione; richieste Marco/Stepan rifiutate HTTP429 senza job né crediti e non reinviate durante la priorità deploy. Non dichiarare completo il roster25carte/8nemici dalle sole passive o da master statici.

## Pipeline e costi

Solo illimitate gratuite,`use_unlim:true`; video `seedance_2_5`,720p,silenziosi. Saldo iniziale/finale10crediti. Master gpt_image_2_6 e nano_banana_2_1 nelle configurazioni gratuite. Job,prompt e fonti sono nelle cartelle art.

Estrattore condiviso `tools/godot/extract_illustrated_duo.py`: selezione corpi/azioni,namespace e mirroring,alpha morbida,scala/root fissi derivati dall'idle. `prepare_duo_locomotion.py` applica una calibrazione fissa per corpo al nuovo video con due metà,separa i segmenti e registra hash/parametri; nessun adattamento al bounding box di ciascun frame.24pose non certificano da sole qualità artistica.

## Verifica e rilascio

Primo tentativo Vercel fermato correttamente dall'integrità: l'HTML Windows aveva CRLF,normalizzati da Git dopo la firma. Corretta `package_core.mjs` per normalizzare HTML/JS PRIMA di firmare e scrivere,con binari intatti. Nuova regressione cross-platform vista fallire e poi passare;4test packaging/522test totali PASS. Il runtime canonico0f98b6d22a90418a conserva PCK/WASM e comportamento del lotto verificato. Nessun bypass dell'integrità o della build.

10suite Godot PASS,inclusi1043vettori originali;521test Node PASS,typecheck e build produzione PASS;6test Python della pipeline PASS. Review indipendente senzaP1/P2. Browser reale desktop e390×844:due attacchi alternati,jackpot esposto a2703ms,una barra HP per la carta,due totali,ritorno a Michele,zero overflow/errori/richieste fallite. Rapporto `art/higgsfield-duo/integrated-browser-qa.json`,video `release-gameplay.mp4`. Non è una prova su telefono fisico;non confondere un job inviato o un push con un sito online aggiornato.

Destinazione autorizzata: production di `gachamico`,team `GachaCardGameFriends`,dominio `https://gachamico.vercel.app`,repo `t3rzo/CardGameAmici`. Conservare `git.deploymentEnabled:false`; rilascio manuale,nessuna modifica a regole,RNG,premi,salvataggi,dominio o accessi. Pacchetto finale locale `0f98b6d22a90418a`,9file verificati SHA256. Lo stato READY,lo SHA pubblicato e l'alias vanno verificati dopo il deploy e riportati nel resoconto trasferibile richiesto dall'utente.
