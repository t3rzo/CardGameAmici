# Rilascio completo — equipaggiamenti, bilanciamento e altre chat

## Autorizzazione e perimetro

Richiesta diretta dell'utente2026-10-27: deploy manuale Vercel del fix equipaggiamenti, del bilanciamento **e delle modifiche delle altre chat**, mantenendo disabilitati i deploy automatici e verificando i contenuti online. Questa richiesta supera il precedente divieto di deploy manuale per questo rilascio; `git.deploymentEnabled:false` resta invariato.

Base GitHub verificata e aggiornata: `d3640f8`. Ramo isolato `work/rilascio-completo-2026-10-27`; nessun cambio di branch, reset o pulizia nei checkout delle altre chat.

## Lotti inclusi

- Fix equipaggiamento `9db1943` e bilanciamento `55d88bb`, già nel merge `d3640f8`: bonus validati, HP dopo×5, critico additivo, snapshot per scontro, carte/oggetti/nemici ritarati.
- Giornaliere `0ec50c6`, integrate con merge `f481358`: avanzamento da vittorie/evocazioni, notifiche, giorno italiano, badge e riscossione unica.
- Boss/ricompense `625caba` e chiarezza `45c98f6`, integrati con merge `946b8d8`: boss riconoscibile, bonus XP/Fragment, drop e rarità per zona, dettaglio premi e gestione dell'oggetto.
- Grafica/mobile/animazioni/caricamenti `b778b08`, Galleria `c3d24f9`, incontri boss `cf53bc4` e possesso equipaggiamenti `d530351` già antenati del main corrente e conservati.
- Il vecchio worktree B10 contiene copie non committate del fix possesso: nove file applicativi/test confrontati con `d530351`, tutti identici. Nessuna nuova modifica da importare da quel checkout.
- Altri file locali: note interfaccia, strumenti e configurazioni personali non sono modifiche applicative; preservati nei loro checkout.

## Adattamenti d'integrazione

Conflitti risolti conservando sia lo snapshot e i bonus del combattente sia ricompense boss e `recordBattleWin`. Il riepilogo mantiene sia i premi dettagliati sia la disponibilità dei premi giornalieri. Entrambe le cronologie documentali conservate.

Rimosso dal pannello ricompense il vecchio avviso «bonus non ancora applicati»: ora indica che l'oggetto va equipaggiato e i bonus valgono dal nuovo combattimento. Etichetta HP coerente con i punti vita effettivi. Test rendering aggiornati ai valori del catalogo bilanciato (Fucile+8, Macheta critico+4%); regressione sul vecchio avviso osservata rossa, poi verde. Nessuna nuova regola introdotta in questo rilascio.

## Verifiche prima della pubblicazione

-38/38 test combinati ricompense/giornaliere/equipaggiamento PASS.
- `node --import tsx --test tests/*.test.ts`:304/304 PASS sul risultato integrato.
- `npm run typecheck -- --incremental false`:PASS.
- `npm run build`:PASS; warning Next preesistente sul lockfile esterno.
- `git diff --check`:PASS; blocco globale dei deploy Git Vercel mantenuto.
- Browser: componenti e store reali, provider/router adattati, solo Map in memoria. Torre con Trio equipaggiato112ATK/505HP/100DEF/98SPD; Stepan boss83ATK/420HP. Vittoria con bonus180XP/60Fragment, totali400XP/96Fragment, Kanabo mitico+16ATK/+4SPD/+7%crit e pozione. Messaggio coerente sui bonus equipaggiati.
- La stessa vittoria aggiorna la giornaliera1/1 e il riepilogo segnala il premio. Riscossione50Fragment: saldo320→416→466, pulsante «Riscosso» disabilitato, flag canonico persistito nella sola fixture. Nuovo incontro non accredita altri premi.
- Prova visiva temporanea: `/private/tmp/release-giornaliere-verificate.png`. Nessun salvataggio reale letto o modificato; nessuna prova pubblica che elimini carte, assegni premi o alteri inventari.

## Pubblicazione e prova online

Unico push del ramo integrato su main, poi deploy manuale production sul progetto esistente `gachamico`, team `GachaCardGameFriends`, dominio canonico `https://gachamico.vercel.app`. Nessun progetto, dominio, accesso o impostazione Vercel cambiato; niente preview o deploy Git automatici.

Deployment precedente rilevato in sola lettura: `dpl_FYnWVG1wEpLD3mxbwWHWesafiz2Q`, targetproduction, READY. Esito del nuovo deployment, SHA finale e controllo dell'alias vengono verificati dopo la pubblicazione e riportati nella risposta, senza secondo push di sole note.

Verificatore di contenuti in `/private/tmp/verify-cardgame-online-release.py`: cinque route pubbliche (hub, galleria, collezione, combattimento, evocazioni), asset diretti e referenziati dai payload Next, ricerca nei bundle di statistiche effettive, nuovi intervalli/profili, Glitch bilanciata, boss/ricompense, avviso corretto e giornaliere. Decodifica Unicode comprese coppie surrogate; nessuna modifica al sito durante i controlli. Dati e hash degli asset in `/private/tmp/cardgame-online-release/result.json`.

Baseline prima del nuovo deploy:5 route HTTP200,26 asset letti, soltanto1/12 controlli di rilascio vero (assenza del vecchio avviso). Gli11 marcatori dei nuovi lotti risultano assenti: il sito pubblico serve ancora il rilascio precedente. Risultato di confronto in `/private/tmp/release-online-before.json`.

## Limiti conservati

Taratura e probabilità sono quelle approvate e documentate nei rispettivi lotti; non si dichiarano prove longitudinali o divertimento certificato. Le epiche richiedono set migliori sul boss Torre e le segrete con set massimo restano dominanti. I controlli online di route/bundle dimostrano quali moduli vengono serviti; i percorsi che assegnano premi sono verificati esclusivamente nella fixture per proteggere i salvataggi reali.
