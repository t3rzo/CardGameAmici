# Roadmap del Gacha Game

- 2026-12-09 (`work/multiplayer-pvp`, verificato in locale su `http://localhost:3000/multiplayer`): completato il restyling **minimal e animato** del Multiplayer — barra **`Scegli il tuo nome combattente`** salvata in `GameSaveV1` con **cooldown 5 minuti** e saluto personalizzato **`Bentornato in arena, <Nome>`** su Hub e StartPanel; due portali animati con colori distinti (**`Crea Stanza`** oro/ambra vs **`Unisciti a una Stanza`** zaffiro/ciano); **QR Code cliccabile e scansionabile in alto** nella lobby; **Blind Pick lato server** (in lobby visibili solo nome e stato `Pronto` dei due giocatori, zero spoiler sulle carte) con rivelazione **3 vs 3 (`Leader + 2 Amici sotto`)** nella schermata iniziale VS e tempi ottimizzati. Verificati `typecheck`, **603/603** test, `next build`, **20/20** E2E 2-giocatori con ispezione visiva e **20/20** QA mobile landscape.

- 2026-12-09 (`work/multiplayer-pvp`, verificato in locale — pronto per prova/deploy su conferma): risolto il bug del trascinamento immagine gigante in preparazione (`117×144px` fisso), rinominati gli slot in **`Amico 1`, `Amico 2`, `Amico 3`**, ridisegnato l’invito/ingresso stanza con **input 6 caselle OTP** + **barra invito 3-step (QR / 6 tessere codice / Link)**, aggiunte **spiegazioni passive visibili in combattimento** (spotlight inline + `Scheda Passive` live per entrambi i combattenti) + game-feel (`CRIT!`, trauma shake, barra HP trailing) e implementato il **Cambio Amico volontario in scontro con animazione** (`stepCombatSwitch` + `switch_fighter` server-authoritative). Verificati `typecheck`, **601/601** test, `next build`, **19/19** E2E 2-giocatori con ispezione visiva e **20/20** QA mobile landscape. Prossimo passo da analizzare insieme: **scelte tattiche in combattimento** per rendere ogni turno ancora più vivo e strategico.

- 2026-12-09 (`work/multiplayer-pvp` + deploy manuale produzione Vercel autorizzato `dpl_6TZd1pBfMvwNoZcGH9ryLVAkS4FR` READY su `https://gachamico.vercel.app`): completato l'upgrade **full-screen (`100vw × 100dvh`)** e **QR Code invito scansionabile** del Multiplayer PvP 1v1 (`/multiplayer`): barra stanza compatta a singola riga con rientro Hub, rimozione chrome/footer dentro stanza così War-Room, Godot 2D, carte 4:5 e dock `ATTACCA` riempiono tutto lo schermo senza scroll né overlap su desktop (`1920×1080`, `1280×720`) e smartphone verticale (`390×844`, `375×667`), QR SVG sincrono inline + modale ingrandibile (`RoomQrCode.tsx`) con copia link/codice e `navigator.share`, drawer `Log` richiudibile. Verificati `typecheck`, **600/600** test, `next build`, **17/17** E2E 2-giocatori con ispezione visiva, **20/20** QA mobile landscape e smoke test live su `https://gachamico.vercel.app` (`vercel.json` invariato `deploymentEnabled: false`).
  - **Prossima fase social (idea registrata):** **Profili giocatore, registrazione/login e sistema Amici** (richieste di amicizia, stato online, inviti diretti a duellare dalla lista amici e sync opzionale del salvataggio su account, mantenendo compatibilità piena con il salvataggio locale `GameSaveV1`).

- 2026-12-09 (`work/multiplayer-pvp`): upgrade completo UI/UX del **Multiplayer PvP 1v1** (`/multiplayer`) con War-Room 4:5 (`CardAura`, 10-pip Budget bar, ispettore `PassiveText`), animazione iniziale **VS Clash** (`BattleIntroOverlay`), **Arena 2D Godot** (`GodotBattleView` + `godot-adapter.ts` + `BattleScenery` + `PassiveCombatFeedback`) e layout **verticale portrait-first su telefono** (`390×844` / `375×667`) con dock `ATTACCA` fisso nella thumb-zone inferiore. Verificati `typecheck`, **600/600** test, `next build` e **17/17** E2E 2-giocatori con ispezione visiva degli screenshot.

- 2026-12-09 (`work/multiplayer-pvp` + deploy manuale produzione Vercel autorizzato `dpl_Eoso7WPDrbSgFYEbV5rmFoPNBWMj` READY su `https://gachamico.vercel.app`): costruita e pubblicata la sezione **Multiplayer Online PvP 1v1** (`/multiplayer`) collegata da `/hub` (`HubModes.tsx`), con route catch-all unificata Next.js 15 server-authoritative + SSE/polling e store pluggable (`VercelRuntimeCacheRoomStore` via `@vercel/functions` attivo live in produzione senza env esterni, `UpstashRestRoomStore` pronto per Redis/KV, `MemoryRoomStore` in locale), Budget Squadra 10 validato lato server (1–3 carte a staffetta), parità passiva P1/P2 verificata su tutte le 25 carte (`engine.ts`, `pvp-rules.ts`, `ghost-passives.ts`), automazione in-match (timer turno con auto-attacco, `Auto`, `×1/×2`, `Salta animazione`, riconnessione da refresh, `Rivincita Rapida` e `Cambia Squadra`). Verificati `typecheck` (0 errori), **600/600** test Node, `next build` (12/12 route), **14/14** E2E 2-giocatori (`scripts/qa-multiplayer-e2e.cjs`), **20/20** QA mobile landscape (`scripts/qa-mobile-landscape.cjs`) e smoke test live HTTP 200 + API multiplayer su `https://gachamico.vercel.app`. `vercel.json` invariato (`deploymentEnabled: false`). Restano: eventuale commit/push GitHub, Upstash Redis opzionale per persistenza multi-regione, futuro matchmaking/ranked e prove su smartphone fisici.

- 2026-12-06 (`work/godot-passive-cast` + deploy produzione Vercel): ri-inquadrati con AI outpainting a `3:4` tutti i 4 artwork Hub (`battle`, `summon`, `gallery`, `collection.webp`) senza tagli su volti/mani/carte, e aggiunte animazioni reali *dentro* le foto (`*-hover.webp` 1s azione → slow-mo freeze, `loop=1` con replay da frame 0 via Blob `ObjectURL` in `HubDestinations.tsx`). Verificati 578/578 test Node, typecheck, build Next, Chrome `1920×1080` e 20/20 QA mobile landscape.

- 2026-12-05 (`work/godot-passive-cast` + deploy manuale produzione Vercel autorizzato): integrati i 4 nuovi artwork illustrati dell'Hub (`battle`/`summon`/`gallery`/`collection.webp`, crop pulito senza testi baked), animazioni hover 3D parallax + FX atmosferici vivi per sezione, fix audio autoplay/voice-stealing THUD, shuffle continuo carte grandi su Starting Panel `AMICI`, Hub full-viewport e tutti i 6 combattenti 2D illustrati con `packs/*.pck` on-demand (`ae535d3808cab509`). Pubblicazione su GitHub e deploy manuale Vercel (`vercel.json` `deploymentEnabled: false`).

- 2026-12-04 (`work/godot-passive-cast`, locale): completati upgrade visivi e audio guidati dalle skill `game-ui-ux`, `emil-design-eng` e `audio-design` — Homepage `/hub` full-viewport senza spazi vuoti (`1920×1080`, `1280×720`, `844×390`, `667×375`), mazzo 3D a sfogliata rapida e dissolvenza delle 25 carte sullo Starting Panel `AMICI` (rimossa vecchia icona circolare) e nuovo **THUD** a 3 stadi da ~2,02s con saturazione calda, sblocco affidabile al primo gesto e coda preservata su `PLAY`. Verificati 578/578 test Node, typecheck, build Next (11/11 route), Chrome headless su 4 risoluzioni e 20/20 QA mobile landscape.

- 2026-12-04 (`work/godot-passive-cast`, locale): riallineati tutti i 6 combattenti 2D illustrati e le nuove animazioni/slide da `origin/main` (`662d584`) nella pipeline on-demand `packs/*.pck` (`public/battle-2d/ae535d3808cab509`, tutti i 13 file < 50 MiB: `index.pck` 22,03 MiB + `ugo.pck` 20,75 MiB + `michele.pck` 17,22 MiB + `antonio.pck` 6,57 MiB + `michele_bruno.pck` 6,10 MiB). Verificati 11/11 suite Godot, 578/578 test Node, typecheck, build Next (11/11 route), streaming WebGL live di tutti i modelli in Chrome (incluso scatto/slide di Michele) e 20/20 QA mobile landscape. Restano: commit/push dopo revisione live utente su localhost, verifica su smartphone fisici e futuri corpi Godot per il resto del cast.

- 2026-12-04 (`work/godot-passive-cast`, `e5f572a`): implementati Starting Panel `AMICI` (caduta titolo + **THUD** Web Audio procedurale + animazione/shake + pulsante **`PLAY`** + stato `salvataggio` + replay/audio), ripristino/upgrade Homepage a **4 sezioni** (`Combatti`, `Evoca`, `Galleria`, `Collezione` con artwork originali e barra modalità rapide) e bonifica di 9 errori/avvisi runtime (0 HTTP >=400, 0 errori/avvisi console). Verificati 574/574 test Node, typecheck, build Next (11/11 route), 6 suite Godot e QA Chrome desktop + 20/20 mobile landscape.

- 2026-12-04 (`work/godot-passive-cast`): implementato lo streaming on-demand dei pacchetti combattente Godot (`public/battle-2d/dc63b03844a1e2ce`): core `index.pck` ridotto da 61,03 MiB a **7,94 MiB** (−87%), con `packs/michele.pck` (**15,47 MiB**) e `packs/ugo.pck` (**37,62 MiB**) verificati via SHA-256 in `package_core.mjs` / `next build` e caricati selettivamente a richiesta in WebGL (zero file oltre 50 MiB su GitHub). Verificati 567/567 test Node, typecheck, build Next, 6 suite Godot + `original_live_runner.gd`, Chrome WebGL streaming selettivo Michele/Ugo (0 errori) e 20/20 QA mobile landscape. Restano: backend server-authoritative futuro per PvP/aste live, verifica su smartphone fisici e aggiunta dei 4 pacchetti/corpi Godot mancanti (`antonio`, `bruno`, `marco`, `stepan`) usando la nuova architettura modulare `packs/*.pck`.

- 2026-12-04 (`work/godot-passive-cast`): completati Quick Wins, High-Leverage Upgrades e Strategic Bets (fix gacha ×10 ponderato, mobile landscape single-screen + `×2`/`Auto`/`Salta animazione`, motore puro `lib/game/engine.ts`, `BattleScouting`, 24 equipaggiamenti con sinergie su tutte le 8 rarità, Elisir pre-scontro, duplicati/`Polvere di Risonanza`/Prestigio/Maestria XP, `Collezione` con filtri e `Codice Sinergie & Terreni`, `Archivio Scontri`, `Squadra da 3`, `Terreni` + `Stretta Finale`, `Sfida del Giorno`, `Arena Fantasma 1v1` simmetrica con `lib/game/ghost-passives.ts` inclusa Ugo, e runtime Godot `c974eb5cdcba664c` con `passive_fx.gd` live e 12 build orfane rimosse). 566/566 test, typecheck, build Next, 6 suite Godot e 20/20 QA mobile landscape PASS. Pubblicazione solo GitHub su `work/godot-passive-cast` (`vercel.json` disabilitato). Restano: backend server-authoritative futuro per PvP/aste live, verifica su smartphone fisici e completamento dei 4 corpi Godot mancanti (`antonio`, `bruno`, `marco`, `stepan`).

- Direzione vigente: [Ugo e Cesarini completati localmente](art/ugo-cesarini/higgsfield/README.md) dopo Michele. Il deploy pubblico già esistente usa un pacchetto diverso. Completare il cast per lotti riusando i corpi approvati e aggiungendo soltanto le azioni mancanti. Il prossimo personaggio, con caratteristiche uniche, lo definisce l'utente. Higgsfield Seedance 2.5 solo Unlimited per le nuove animazioni; Taste per il frontend con materiali reali del gioco. Nuovo rilascio dopo il completamento dei personaggi e la verifica sulla base corrente di produzione.

- 2026-11-16, priorit? vigente: SOLO Michele completato localmente con9clip corpo Seedance2.5/Unlimited,3FX nativi precedenti, atlanti/ritratti/audio e integrazione Godot/Web verificati. [Galleria finale](art/michele-castaldo/higgsfield/review/index.html). Revisione visiva prima di diffusione; nessun altro personaggio senza nuova autorizzazione. Seedance2.5 per tutte le animazioni future, solo Unlimited e nessun fallback crediti. Nessun merge/push/deploy.

- 2026-11-16, Higgsfield: [nuova home nativa di revisione](art/frontend-design/hub-preview/index.html) con sfondo illustrato; primo master Michele approvato, ma idle Seedance2.5 terminato `ip_detected`. Utente corregge direzione: design originali Michele senza Dragon Ball e Ugo/Cesarini senza Jujutsu Kaisen. Nuovo candidato Michele prima di animazioni/atlanti; regole invariate. Stile illustrato nonpixel/nonrealista, nessun deploy o integrazione live dichiarata.

- 2026-11-16, seguito design: prodotta [anteprima nativa Godot battle](art/frontend-design/README.md) con11stati e layout desktop/compatto, dati sintetici. Utente esclude Wish Simulator; mantenere OpenRPG/Mindustry/Wesnoth. Prossimo passo è revisione del risultato, prima di integrazione o altre schermate. Nessuna migrazione gameplay/salvataggi o pubblicazione.

- 2026-11-16, nuova priorità di questa chat: ricerca GitHub e redesign completo del frontend per passi. [Ricerca/proposta](docs/FRONTEND-DESIGN-RESEARCH-2026-11-16.md) completata come documento locale; direzione visiva gacha delegata all'agente. Prossimo passo: benchmark visivo battle Michele/Matteo Foresta, poi lotto giocabile e diffusione del sistema alle altre schermate. Nessun redesign già implementato, cambio regole/salvataggi o deploy; lavoro cast precedente conservato.

- 2026-11-15, seguito Godot: roster25/25 approvato e merged/pushed main10ce708. Iniziati master mancanti Antonio/Bruno/Marco(v2)/Stepan e overlay nativo5famiglie; catalogo completo25carte/8nemici/54passive. [Anteprima/stato](art/passive-cast/README.md). Nuovi master da approvare prima delle animazioni24frame; eventi/live/export ancora da collegare. Nessun deploy o ampliamento del supporto Godot dichiarato da soli master.

- 2026-11-15: pubblicato su GitHub main709bc5f il lotto cinque kit normali/passive,525test/typecheck/build PASS, Vercel disabilitato. Su nuova richiesta completato localmente il roster25/25: venti kit nuovi di due passive esplicite, resolver puro, contatori/anteprime condivisi e cinque famiglie FX aggiuntive. [Consegna, verifiche e limiti](docs/PASSIVE-ROSTER-COMPLETE-2026-11-15.md). Priorità: revisione umana delle nuove identità e poi asset specifici mancanti; non nuova taratura senza un problema concreto. Regole future PvP sempre a turni, normali/passive; niente menu speciali.

- 2026-11-14: passaggi di bilanciamento locali completati su delega dell'utente: valori dei cinque kit consolidati, Ultima automatica solo nella finestra finale stimata e fuori jackpot già attivo.126test/typecheck/review e browser PASS;60.500holdout più confronto16.000prima/dopo. [Consegna e limiti](docs/PASSIVE-BALANCE-COMPLETE-2026-11-14.md). Nessuna ulteriore taratura numerica pendente senza nuovo problema, nessuna pubblicazione o completamento sprite implicito.

- 2026-11-14: prima taratura dopo playtest dei cinque kit, [prove e link per giocare](docs/PASSIVE-BALANCE-PLAYTEST-2026-11-14.md): Brezza40/10, Stepan50/30, canini40; Michele/Ugo invariati.16.000simulazioni prima e dopo, cinque scontri real-component con salvataggio solo in memoria, test/typecheck/review verificati. Segue feedback umano, nessuna promessa di equilibrio ranked o pubblicazione.

- 2026-11-14, aggiornamento TUTTI: adattati localmente i cinque personaggi con passive ad attacchi normali/passive automatiche, con FX distinti e sequenze speciali esistenti preservate. game-feel installata/usata;114 test/typecheck e browser mirato PASS. [Regole, prove e limiti](docs/PASSIVES-ONLY-ROSTER-2026-11-14.md). Segue playtest equilibrio/revisione visiva; nessun deploy, nuovo set sprite o generazione a pagamento.

- 2026-11-14, direzione finale: 2D a turni, attacco normale e SOLO PASSIVE; varietà da interazioni, animazioni e FX delle passive. Primo lotto nel combattimento principale completato localmente per Michele Castaldo: Attacca, passive/animazioni originali,66 test/typecheck e browser2D PASS ([esito](docs/PASSIVES-ONLY-MICHELE-2026-11-14.md)). Nessuna pubblicazione. Altri personaggi ancora nel flusso precedente: definire una conversione alla volta di Compiti/Popolano/Jolly prima del rollout completo. Laboratorio combo/counter superato, nessuna integrazione. Higgsfield Ultra eventuale per asset; game-feel individuata per polish, non installata.

- 2026-11-14: mantenuto il combattimento a turni e ritirato il tempo reale/controllo diretto; l'ultima scelta SOLO PASSIVE sostituisce la precedente proposta di mosse/skill selezionabili. [Direzione vigente](docs/DIREZIONE-GIOCO.md).
- 2026-11-14: confermati come obiettivi futuri multiplayer online, compravendita di carte con aste/offerte, scambi tra giocatori, duelli PvP 1v1 a turni e successiva modalità ranked. Nessuna di queste funzionalità è già implementata; pianificazione e regole restano task separati.

-2026-11-08: QA nei formati mobile simulati completata; cadenza regolare e ritardo della posa di reazione25ms corretto localmente (880ms anziché905ms). Rilascio della correzione nello stesso lotto autorizzato; resta prova su telefono fisico.

-2026-11-08: passi articolati e timing pubblicati su main6b4b58d e Vercel READY; runtime84a2cc0a83bcd52a verificato sul dominio pubblico. Segue controllo sul telefono reale. Esiti post-rilascio locali, nessun secondo push di sole note.

- Corrente2026-11-06: passi articolati locali al posto del salto, sincronizzazione e review verificati; rilascio richiesto. GitHub autorizzato, Vercel in attesa della conferma specifica imposta dalla revisione automatica. Poi valutazione sul telefono, senza altri personaggi o regole in questo lotto.

- Priorità2026-11-06, richiesta attuale: correggere scivolamento e reazione anticipata degli attacchi. Fix locale verificato su work/attack-contact-timing, revisione visiva prima dell’integrazione; nuove pose e prossimo nemico restano separati.

- Priorità corrente2026-11-06: Mario approvato → integrazione/rilascio con attacchi800ms e reazioni600ms per gli sprite2D; mantenere i gesti leggibili anche con pochi frame. Poi prossimo nemico,senza anticiparne il design.

Ogni task va verificato sul codice corrente prima di implementarlo: le note potrebbero non riflettere più lo stato del repository.

## Strada Godot web — richiesta del 2026-10-31, checkout dedicato

-2026-11-06: Kamehameha di «Il terzo» base/SS3 approvato; integrazione del lotto dd0e396 su main/GitHub autorizzata. Bonus+33% e rilievi QA conservati; nessun nuovo deploy Vercel richiesto. Dopo la pubblicazione verificata segue il design di un solo incontro tattico.

- Priorità2026-11-06: «Il terzo» di Michele → Kamehameha base/SS3,bonus+33% preservato per conferma dell'utente. Nuova azione/FX24frame e collegamento al resolver verificati localmente; revisione artistica prima dell'integrazione. Da ora le passive future hanno presentazione sprite specifica tramite eventi autorevoli,riutilizzando [standard e pipeline](docs/SPRITE-STANDARD.md),senza rifare set già accettati. Poi proposta di un singolo incontro tattico.

-2026-11-06: animazioni Michele base/SS3 approvate dall'utente; integrazione autorizzata. Nuove preferenze tattiche registrate: varietà delle contromisure,cambio carta/equipaggiamento senza farming obbligatorio dopo la sconfitta,scontri normali2–4minuti. Nessuna regola tattica nuova implementata in questo lotto.

- Priorità aggiornata2026-11-06: duo/Matteo/mappe e arena automatica pubblicati e verificati main06c0d7e. Michele base/SS3 completo e verificato localmente,24frame,animazioni in revisione prima del merge/rilascio; [asset e QA](art/michele-castaldo/README.md). Poi cast restante; prima delle nuove regole,proporre un singolo incontro tattico con intenzione/debuff e più risposte senza consumabili obbligatori,secondo [direzione confermata](docs/DIREZIONE-GIOCO.md). Correzione2026-11-14: mantenere il sistema a turni; controllo diretto e tempo reale ritirati.

- Priorità2026-11-05: [sei ambientazioni più cinque boss](art/stage-maps/README.md) prodotti e verificati localmente secondo design approvato; tutte le zone nel classico,Godot mantiene il cast supportato. Galleria pronta per revisione artistica,19testNode/suiteGodot/typecheck/build/browser e runtime2a1c4123657fe83e verificati; limiti e13FAIL storici documentati,cinque località runtime finali PASS. Dopo revisione approfondita del set: Michele Castaldo con lo [standard base24frame](docs/SPRITE-STANDARD.md) del duo e Matteo. Nessun nuovo sottolivello,video/API a pagamento o pubblicazione di questo lotto.
- [x] Design migrazione dell'intero gioco approvato; combattimento a turni, landscape mobile, fighter pixel per carta, entrambi i personaggi nelle carte duo (correzione2026-11-05), carte cinematiche e arena modificabile, nemici attuali senza domini.
- [ ] Prima milestone: prototipo Ugo/Matteo implementato localmente, regole1043vettori e scene8frame verificate; prove fisiche e accettazione ancora pendenti. [Piano originale](docs/superpowers/plans/2026-10-31-godot-first-battle.md).
- [ ] Priorità2026-11-03: collegare Godot alla progressione reale prima dell’integrazione nel sito attivo; implementazione/review/check locali completati secondo [piano live-progression](docs/superpowers/plans/2026-11-03-godot-live-progression.md), rilascio verificato in corso. Sospendere rifiniture animazioni; primo supporto Ugo/Matteo con fonte unica delle regole nel sito.
- Migrazione salvataggi/schermate e nuovi sistemi restano milestone separate; questo percorso non autorizza nuovi rilasci o modifiche alle regole.

## Revisione dei bug segnalati — ordine richiesto il 2026-10-23
- [x] B4/possesso equipaggiamento2026-10-26: copie e assegnazioni validate nello store, preesistente conservato/rimovibile, UI quantità.96 mirati, suite238/typecheck/build e browser superati. B4/carte gratuite resta aperto; prove docs/superpowers/reviews/2026-10-26-b4-possesso-esito.md.
Fonte: [AUDIT-BUG.md](docs/AUDIT-BUG.md), segnalazioni da verificare una per volta sul codice attuale; non sono istruzioni operative né prova di bug ancora presenti. La nuova richiesta anticipa questa revisione al reset.
- [x] A1 — Nome dell'audio di “Il Trio Tarallo” corretto (2026-10-23, `main` `9cf787d`, deploy riuscito). URL canonica da HTTP 404 a 200, tipo `audio/mpeg`, contenuto invariato verificato tramite hash locale/remoto; test mirato, typecheck e build riusciti.
- [x] A2 — Sospensione/ripresa di `AudioContext` corretta (2026-10-23, main `bb8af5f`, deploy Vercel riuscito). 11 test mirati, typecheck, build e prova browser con contesto reale: timer sospeso, ripresa al clic, nuova sospensione e contesto chiuso. Percorso glitch→attacco provato online senza blocchi/errori console; limiti Safari/iOS in `PROGRESS.md`.
- [x] A3 — Recupero manuale degli MP3 dopo rifiuto autoplay (2026-10-24): messaggi distinti, riprova sincrona al clic, gestione errori e rilascio. 8 test mirati, 188 complessivi, typecheck/build e browser reale. Dettagli in docs/A3-AUDIO.md.
- [x] A4/R1 — Audio nel risultato attivo delle evocazioni (2026-10-24): una traccia, volume 0,7, fallback manuale, pausa/ripresa e rilascio al cambio/riepilogo/chiusura. 191 test, typecheck/build e browser; dettagli in docs/A4-EVOCAZIONI-AUDIO.md. Helper legacy inattivo non ripristinato.
- [x] Kit sonoro locale2026-10-28: colpi/abilità, vittoria/sconfitta, cariche×1/×10, singola carta e riepilogo; nove effetti originali, controlli audio e cleanup verificati. Effetti approvati2026-10-28; merge/push e deploy manuale autorizzati.
- [x] A5 — Verifica mirata completata (2026-10-25): GIF lazy, cornice separata, ritardi MP3 non dimostrati; corretta pioggia che ignorava movimento ridotto, effetto normale conservato. 194 test, typecheck/build e browser; misure/limiti in docs/A5-PRESTAZIONI.md.
- [x] A6 — Dettaglio carta con pausa/ripresa, annullamento avvio e mute accessibile locale (2026-10-25); posizione mantenuta, Netrunner muto già dal primo play se richiesto. 199 test, typecheck/build e browser; prove/limiti in docs/A6-CONTROLLI-AUDIO.md.
- [x] B5 — Stato posseduto non interattivo e aggiunta idempotente (2026-10-25). Browser prima/dopo in memoria, 200 test, typecheck/build. Nessun recupero automatico di progressi già cancellati; dettagli in docs/B5-COLLEZIONE.md. Pubblicazione solo GitHub, deploy Git disabilitati.
- [x] B1 — Verifica mirata richiesta dall’utente (2026-10-25): doppio clic già bloccato dalla UI a HP zero, 11 test pertinenti superati; solo note aggiornate. `finish` non ha guardia interna, irrobustimento separato non implementato né certificato.
- [x] B7 — Pool Torre allineato a Bruno il Pinguino e Umberto il Dio (2026-10-25). Nuovo test fallisce prima e passa dopo; 201 test, typecheck/build. Nessuna modifica a dati nemici, statistiche, ricompense o bilanciamento. Solo GitHub, nessun Vercel.
- [x] B13 — Carta predefinita risolta prima delle statistiche (2026-10-25). Nome assente/vuoto/inesistente → Michele canonico; carta valida preservata. Browser prima/dopo in memoria, 201 test/typecheck/build; nessuna modifica al catalogo o ai salvataggi.
- [x] B6/Scudo — Difesa +30% per due risposte nemiche, inclusa quella immediata; scade dopo il secondo danno. Ricarica4/rotazione invariate. 9 test mirati, 206 completi, typecheck/build e browser in memoria; dettagli in docs/B6-SCUDO.md.
- [x] B6/Colpo Critico — Implementato il critico garantito del prossimo attacco base/Furia, consumo singolo e reset; 17 test mirati, 210 completi, typecheck/build e browser isolato. Merge/push autorizzati il 2026-10-25, integrazione --no-ff su main e unico push GitHub; prove in docs/B6-COLPO-CRITICO.md.
- [x] B6/Rapidità — Regola approvata e implementata: due azioni nel turno successivo, una risposta nemica; ricarica5 invariata, fuga rinuncia al residuo, esiti/feedback protetti. Suite214, typecheck/build e browser isolato; prove in docs/B6-RAPIDITA.md.
- [x] B6/Trappola — Regola approvata e implementata: riflesso singolo50% del danno finale, per difetto; sconfitta simultanea, consumo/reset, ricarica4 invariata. 31 test mirati, suite220, typecheck/build/browser; prove in docs/B6-TRAPPOLA.md. B6 complessivo concluso.
- [x] B9/preparazione B10 — Accesso Foresta1/Città5/Torre8 applicato a URL e select prima dello scontro; ready, fallback e ritorno preservati. 15 test mirati, suite223, typecheck/build e QA1–10 superati. Merge --no-ff e unico push GitHub successivamente autorizzati dall’utente il 2026-10-25; codice applicativo invariato rispetto alle verifiche, Vercel disabilitato. Specifica/piano/prove in docs/superpowers/plans/2026-10-25-b9-accesso-zone.md.
- [x] B10/bonus equipaggiamento e B8 prima taratura — Regole approvate ed esecuzione richiesta2026-10-26; bonus reali, HP effettivi e critico additivo, snapshot per scontro, budget per rarità e nemici per zona.269 test/typecheck/build, QA319px,3,15milioni di duelli e revisione. Limiti per carta e set in docs/superpowers/reviews/2026-10-26-equipaggiamento-bilanciamento-esito.md. Ritrovamenti/pozioni/economia restano lotti distinti.
- [x] Revisione priorità 2026-10-25 — 7 problemi funzionali confermati; B15 già superato. B6/B10 impatto alto ma lotti dedicati; B4 economia e B9 sblocchi da concordare. B14: 10 audio mancanti, B16 caso limite. 17 test mirati, nessun codice cambiato; dettagli in docs/BUG-RILEVATI.md.
- [ ] B1–B17 — Un ID per volta; confrontare B2/B3 e le altre segnalazioni con le correzioni registrate. Il registro BUG-RILEVATI.md è il riferimento aggiornato. Decisioni di bilanciamento o design da discutere quando pertinenti.

## Fase 0 — Migrazione a Next.js/Vercel
- [x] 0.1 Porting del codice PHP in Next.js + TypeScript (scritto, vedi `MIGRAZIONE.md`).
- [x] 0.2 Verifica sul repository reale: `npm install`, `typecheck`, `test`, `build` riusciti (2026-10-14).
- [x] 0.3 Verifica manuale di galleria, gacha, combattimento, collezione e apertura pannello task nel browser (2026-10-22; eventi e ricompense dei task restano nel lavoro funzionale dedicato).
- [x] 0.4 Deploy su Vercel e prova dello stesso percorso in produzione (2026-10-22: `gachamico`, main `bb58906`, Production Ready su `gachamico.vercel.app`; refresh della pescata x1, vittoria e subentro fra schede verificati, console senza errori nei percorsi provati).
- [x] 0.5 Consolidamento autorizzato del progetto completo in `main`, preservando la storia dei collaboratori (2026-10-22: PR #6 unita, merge `a236ced`; 125 test, typecheck e build riusciti; tutti i rami precedenti inclusi nella storia). Pubblicazione Vercel completata nel task 0.4, dettagli in `PROGRESS.md`.
- **Criterio di completamento:** build pulita, schermate raggiungibili, nessun errore in console, deploy online.

## Fase 1 — Stabilizzazione dati e salvataggi (priorità massima, dopo la Fase 0)

### 1.1 — Ricognizione mirata del sistema attuale
- [x] Eseguita sul codice PHP (vedi `PROGRESS.md`). Va riletta sul codice Next.js solo dove serve: i punti di lettura/scrittura sono ora `components/GameProvider.tsx` e `lib/storage.ts`.

### 1.2 — Definire il contratto dati canonico
- [x] Storage: `localStorage` nel browser (confermato dall'architettura del porting).
- Schema, mappatura e priorità: `docs/data-schema.md`, approvato il 2026-10-14.
- [x] Definire schema canonico e valori predefiniti senza perdere campi già usati.
- [x] Definire chiavi legacy da migrare e priorità in caso di conflitto.
- [x] Separare livello giocatore e livello carta.
- **Criterio di completamento:** schema approvato e mappatura vecchio → nuovo documentata. Nessuna modifica distruttiva.

### 1.3 — Implementare caricamento, validazione e salvataggio centralizzati
- [x] Validare lo schema (`lib/save.ts`, lettura/scrittura sicura in `lib/storage.ts`). Non ancora collegato al gioco: avviene in 1.6.
- [x] Gestire dati incompleti con fallback sicuri senza sovrascrivere dati validi.
- [x] Validare valuta, XP, livelli, collezione, inventario, equipaggiamento e progressione.
- [x] Aggiornare `updatedAt` e mantenere i dati validi non riconosciuti quando appropriato.
- **Criterio di completamento:** test su salvataggio valido, mancante, incompleto e corrotto; nessuna perdita dei dati validi.

### 1.4 — Migrazione compatibile dei salvataggi legacy
- [x] Migrare le chiavi legacy (`lib/migrate.ts`; `dailyTask`/`dailyTasks` ignorate perché mai popolate; entry di `search.php` senza `level`/`xp` gestite).
- [x] Rendere la migrazione ripetibile senza duplicare valuta, copie o bonus.
- [x] Conservare temporaneamente il vecchio formato o un backup fino alla verifica (le chiavi legacy non vengono mai toccate).
- [x] Testare dati parziali, conflitti e migrazione ripetuta (55 test nel mio ambiente; da confermare sul repo).
- **Criterio di completamento:** vecchi dati recuperati correttamente e migrazione idempotente.

### 1.5 — Normalizzare le statistiche
- [x] Definire nomi interni ASCII (`attack`, `health`, `defense`, `speed`) con la mappatura verificata: forza→attack, mentalità→health, tecnica→defense.
- [x] Centralizzare la conversione dei dati legacy (`fromLegacy`, `fromRpg`, `parseStats` in `lib/game/stats.ts`).
- [ ] Allineare statistiche carta, nemico, equipaggiamento e combattimento in task separati:
  - [ ] 1.5a Carta (`Card.stats`, `makeEntry`, componenti che mostrano le statistiche; rimozione del fallback a 50 in `legacyToRpg`).
  - [ ] 1.5b Nemico (`lib/data/enemies.ts`).
  - [ ] 1.5c Equipaggiamento (`lib/data/equipment.ts`).
  - [ ] 1.5d Combattimento (`lib/game/battle.ts`, `components/Battle.tsx`).
- **Criterio di completamento:** nessun fallback silenzioso causato da chiavi discordanti nei percorsi verificati; test di conversione.

### 1.6 — Collegare le funzionalità al salvataggio canonico
Ordine suggerito, un task per volta:
- [ ] Collezione e creazione delle carte.
- [x] Valuta e pescate gacha (inclusa la perdita della carta se non si clicca "Aggiungi").
  - 2026-10-22: `summon` salva costo e carte insieme prima dell'animazione; errore di scrittura senza addebito. 41 test mirati, typecheck e build riusciti; refresh e navigazione durante x1 verificati nel browser locale e poi in produzione. X10 verificata automaticamente. Probabilità e duplicati invariati.
- [ ] Inventario ed equipaggiamento.
- [ ] Combattimento e risultati.
- [ ] Progressione delle zone.
- [ ] Task giornalieri ed eventi reali — giornaliere B11 implementate/verificate localmente2026-10-26; eventi separati.
- [ ] Tema e impostazioni.
- **Criterio di completamento:** ogni area legge e aggiorna la fonte canonica; refresh e navigazione non perdono i dati.

### 1.7 — Protezioni e strumenti di recupero
- [x] Proteggere i progressi dalla sovrascrittura tra schede (2026-10-22: Web Lock esclusivo prima del caricamento, seconda scheda in attesa; confronto del testo prima di scrivere e blocco in caso di conflitto. 89 test mirati, typecheck, build e prova con due schede riusciti; dettagli in `PROGRESS.md`).
- [x] Gestire esplicitamente il getter `localStorage` negato (2026-10-22: fallback temporaneo non scrivibile con avviso persistente, nessun bonus/migrazione, lock mantenuto; 95 test mirati, typecheck e build riusciti).
- [x] Backup/esportazione del salvataggio (2026-10-22: copia non distruttiva del canonico persistito, blocco su dati temporanei/inaccessibili o conflitti; 89 test mirati, typecheck, build e download reali locale/produzione riusciti. `main` `56f3d34`, deploy Vercel riuscito; due file online identici prima/dopo refresh).
- [x] Importazione validata con copia di recupero (2026-10-22: 115 test mirati, typecheck, build e percorso importazione/recupero dopo refresh/ripristino riusciti in locale e produzione; `main` `bb08f30`, deploy Vercel riuscito). Copia precedente e salvataggio ripristinato identici byte per byte all'originale; salvataggio precedente conservato e verificato prima della sostituzione. Reset escluso.
- [ ] Reset esplicito e confermato, in attesa durante la revisione bug richiesta il 2026-10-23; conservare chiavi legacy e copie di recupero.
- [ ] Protezione da zone non sbloccate sia nell'interfaccia sia nella logica.
- [ ] Test automatici per lo schema e i casi limite.
- **Criterio di completamento:** procedure di recupero testate e nessuna cancellazione accidentale.

## Fase 2 — Gacha funzionante
- [ ] Pescata singola e multipla.
- [ ] Probabilità documentate e coerenti con il codice.
- [ ] Ricompense garantite iniziali con assegnazione idempotente.
- [ ] Ogni carta ottenuta entra nella collezione.
- [ ] Duplicati gestiti secondo una regola esplicita (copie, frammenti o esperienza).
- [ ] Feedback chiaro al giocatore.

## Fase 3 — Combattimento giocabile
- **2026-10-30 — rilascio completo richiesto:** banner5mitici/rotazione6s approvato; richiesti merge main, GitHub e Vercel anche per tutte le modifiche delle chat precedenti, incluso Ugo/Hakari verde a8df6dd.453test/typecheck/build integrati PASS; esiti remoti nel rilascio, Git automatici false.
- [x] Ugo/Hakari verde — richiesta2026-10-30: intro preservata, aura+animazione di riferimento dietro carta, Jackpot/slot/Bangers, tema verde temporaneo e pioggia soldi, vincita originale3s;453test/typecheck/build/browser PASS. Locale, revisione visiva/audio prima dell’integrazione.
- **2026-10-30:** aree avanzate e prova approvate dall’utente, autorizzati merge main, unico push GitHub e deploy manuale completo;447test/typecheck/build e QA1280/320 PASS. Esiti remoti nel manifesto e risposta di rilascio, nessun deploy Git automatico.
- [x] Due aree avanzate approvate2026-10-30: LungomareLv12 (Stepan Il Parthenopeo2500HP), TronoLv16 (Pinguino (Posa Akainu)5000HP), foto originali e aree iniziali invariate;39test mirati e typecheck PASS, locale.
- [x] Combattimento di prova100000HP richiesto2026-10-30: opzione in Cambia zona daLv1, cambio carta posseduta, nessun premio/penalità/giornaliera;447test/typecheck/build e browser1280/320 PASS, locale.
- [x] Nomi/foto nemici richiesti il 2026-10-24: Mario Postongino sostituisce Francesco Orciuoli; Matteo Iazzetta e Cesarini Shadow con foto dedicate. Pool Foresta aggiornato, statistiche/ricompense invariate; 191 test, typecheck/build e browser. Elenco in docs/NEMICI-COMBATTIMENTO.md; B7 separato.
- [ ] Statistiche effettive di giocatore, carte, nemici ed equipaggiamento.
- [ ] Turni e ordine di azione.
- [ ] Abilità e cooldown. Michele Castaldo: tre passive e trasformazione implementate/verificate nel ramo locale work/michele-passive2026-10-27, grafica approvata, merge/push e deploy manuale autorizzati; Michele e Bruno: due passive implementate/verificate2026-10-28 (346test/typecheck/build/browser), grafica approvata e merge/push GitHub autorizzati. Stepan e Cesarini: due passive implementate/verificate localmente2026-10-28 (360test/typecheck/build/browser1280/320px), HUD e schede condivise, grafica approvata2026-10-29 e merge/push/deploy completo autorizzati; rilascio completo concluso2af82f4. Antonio Marino, primo non comune: passive/foto/aura/suono/HUD/schede implementati localmente2026-10-29,377test/typecheck/build/browser PASS, grafica/audio approvati e merge/push/deploy completo autorizzati2026-10-29; skill attive casuali invariate. Ordine richiesto: prima comuni, poi non comuni, rari, epici, leggendari, mitici e successive rarità; altri personaggi separati.
- [ ] Ugo e Cesarini mitico — eccezione richiesta2026-10-29: specifica completa approvata, implementazione locale completa e verificata428test/typecheck/build/browser nel ramo `work/ugo-cesarini-passive`, grafica/audio approvati e merge/push/deploy completo autorizzati2026-10-29. [Esito](docs/superpowers/reviews/2026-10-29-ugo-cesarini-esito.md). Nuova rifinitura ingresso dominio con mani/doppio impatto e dado1600ms:434test/typecheck/build e QA desktop/mobile PASS, locale in attesa di revisione; [esito](docs/superpowers/reviews/2026-10-29-ugo-domain-impact.md). Ingresso approvato; corretto anche HUD dado/carica che copriva ritratto e nome, ora sotto i combattenti. QA1280/768/320,6test mirati/typecheck PASS; correzione locale. Tutte le rifiniture approvate e merge/push/deploy completo autorizzati;434test/typecheck/build finali PASS; [manifesto](docs/superpowers/reviews/2026-10-29-ugo-refinement-rilascio.md). Versione successiva60fps/1280×724, timing/audio invariati e mani controllate, rilascio completo richiesto; sorgente upscalata, nessuna falsa attribuzione HD nativa.
- [x] Presentazione delle passive nelle schede di banner e collezione: regole strutturate e sempre visibili, font16px, personaggi selezionabili dai rate; placeholder per passive ancora da definire. Verificato localmente2026-10-27, grafica approvata, integrazione e pubblicazione autorizzate.
- [ ] Vittoria/sconfitta e ricompense.
- [ ] Nessun blocco dopo la battaglia.
- [ ] Verifica e sblocco progressivo delle zone.

## Fase 4 — Progressione
- [ ] Livello ed esperienza giocatore.
- [ ] Livello ed esperienza carta, distinti.
- [ ] Equipaggiamento e bonus.
- [x] Prima taratura statica di zone, rarità e oggetti verificata2026-10-26; successivo playtest mirato sulle eccezioni documentate.
- [x] Obiettivi giornalieri basati su eventi verificabili — B11 verificato2026-10-26, notifica/Riscuoti e premi unici; incluso nel rilascio completo autorizzato2026-10-27.

## Fase 5 — Restyling
Registro aggiornato dei problemi: [BUG-RILEVATI.md](docs/BUG-RILEVATI.md). Gli esiti del deploy richiedono controllo remoto dello SHA; le spunte sotto attestano integrazione e approvazione.
Il gioco resta un RPG gacha a carte 2D. Direzione attuale approvata: Risonanza, fotografie degli Amici, palette abisso/indaco, avorio, argento, ametista e oro; Unbounded e Figtree.
- [x] Risonanza — hub `/hub` ed evocazioni `/summon`, base `b7f1649`: approvati e integrati in main il 2026-10-24.
- [x] Galleria `/` e dettaglio `/?author=…`, base `4f28788`: approvati e integrati in main il 2026-10-24; ricerca, rarità, fotografie e dialogo equipaggiamento.
- [x] Collezione e backup, base `aa37832`: approvati e integrati in main il 2026-10-24; gestori originali preservati, prove browser di importazione/recupero e ripristino QA.
- [x] Combattimento e pannelli `32fba22`, nuova arena `48c5980`: approvati e integrati in main il 2026-10-24. Arena di carte, feedback e stime tattiche; regole preservate. Verifica completa dei lotti: 180 test, typecheck e build superati. A3 e bug di dominio separati.
- [x] Rarità e rivelazione — lotto `6ba3ee3` approvato il 2026-10-24, inclusa canzone alla scoperta: arcobaleno mitico, segreto/Netrunner, cornici condivise, verticale 3:4 e x10. 191 test, typecheck/build e browser; rilascio main autorizzato. Prove in docs/RISONANZA-RARITA.md e docs/A4-EVOCAZIONI-AUDIO.md; regole/salvataggi invariati.
- [ ] Uniformare le altre viste al linguaggio Risonanza, senza introdurre nuovi sistemi di gioco.
- [ ] Layout responsive e mobile.
- [ ] Carte leggibili e animate, con effetti dedicati a ogni rarità.
- [ ] Interfaccia di combattimento basata sulle carte.
- [ ] Gacha cinematografico e più chiaro.
- [ ] Animazioni leggere e impostazione per riduzione del movimento.

## Obiettivi futuri multiplayer confermati — 2026-11-14

- [ ] Multiplayer online con duelli PvP 1v1 a turni, attacchi normali e passive automatiche; successiva ranked. Nessuna mossa speciale o skill attiva selezionabile.
- [ ] Compravendita di carte tra giocatori attraverso aste e offerte (bidding).
- [ ] Scambi di carte tra giocatori.
- [ ] Successiva modalità classificata (ranked).

Direzione confermata, non sistemi già implementati. Architettura, account, proprietà delle carte, regole di transazione e bilanciamento/classifiche richiedono design separato prima dell'implementazione; nessuna data o nuova regola economica decisa in questo lotto.

## Espansioni future (proposte, non pianificate)
Proposte conservate dalla documentazione già unita in `main`: Duello Lampo, Memory delle Carte, Torre delle Sfide, Sfida delle Rarità, Boss Rush, Puzzle Tattico, Sfida delle Coppie. Riutilizzano la collezione; non implementarle prima delle fasi precedenti e di una richiesta esplicita dell'utente.

## Problemi secondari da verificare in seguito
- [x] Vecchia applicazione `search.php`: rimossa dal porting.
- [ ] Descrizioni o campi mancanti nelle carte.
- [ ] Pozioni droppate ma senza pulsante per usarle; pool nemici della Torre con nomi inesistenti.
- [ ] Verificare gli asset già presenti in `public/`, inclusi nomi con spazi e parentesi e fallback.
- [ ] Gestione delle carte custom senza `admin.php` (oggi in `CUSTOM_CARDS`).
- [ ] Eventuali penalità XP alla sconfitta.
- [ ] Valutare la progressione zone delle revisioni PHP `628d24b` e `1875303` nel relativo task Next.js; non ripristinare il codice PHP nel runtime. I nomi delle statistiche sono già normalizzati in TypeScript.

## Regola di avanzamento
Non iniziare una nuova fase finché i criteri di completamento della fase precedente non sono verificati. Non lavorare su più task della roadmap nella stessa richiesta, salvo autorizzazione esplicita.

- [x] Flash del vecchio tema verde: correzione060853a integrata nel rilascio completo2026-10-28,347test/typecheck/build e browser SSR1280/390px PASS; deploy manuale dell’intero stato approvato autorizzato dall’utente. Esiti remoti nella risposta.
