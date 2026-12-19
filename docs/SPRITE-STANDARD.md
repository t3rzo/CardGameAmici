# Standard sprite del combattimento

## Standard Pipeline Personaggi Sprint 2+ — Web + Mobile Lossy WebP & VRAM Budget (2026-12-17)

Standard definitivo confermato per **tutti i nuovi personaggi e boss da Sprint 2 in poi** (Stepan, boss Zone 2–5, duo bespoke Epico/Leggendario/Mitico/Segreto):

- **Dimensioni massime atlante & cella standard:**
  - Atlante singolo massimo: **`≤ 2048×2048`** (compatibilità WebGL2 100% su iOS Safari e Android, tetto VRAM ≤ 16 MB RGBA8 per foglio).
  - Cella standard: **`320×320`** in griglia **`6×4`** (24 frame pieni, zero pad neri → foglio **`1920×1280`** = 9,375 MB RGBA8 in VRAM, ~0,25–0,30 MB WebP su disco; `main.gd` fissa comunque l'altezza di display a ≤ `230px`, quindi celle `512×512` sprecano 2,56× VRAM senza guadagno visivo).
- **Tetti per pack & VRAM (verificati da `npm run assets:check`):**
  - **Solo body (`packs/<id>.pck`)**: massimo **`≤ 7` fogli attivi** (`≤ 3,5 MB` `.pck`, ≤ 65 MB VRAM totale, ≤ 20 MB VRAM live grazie alla cache LRU a 3 slot di `fighter.gd`).
  - **Duo bespoke (`packs/<duo>.pck`)**: massimo **`≤ 12` fogli attivi** (`≤ 6,5 MB` `.pck`, ≤ 40 MB VRAM live con caricamento lazy per azione).
  - **Soglia warning hard in `npm run assets:check`**: **`10 MB`** per singolo pack (`SINGLE_FIGHTER_PACK_WARN_MB = 10`).
- **Import Godot Web + Mobile (obbligatorio su tutti gli sprite sheet e proiettili illustrati):**
  - **`compress/mode=1`** (Lossy WebP), **`compress/lossy_quality=0.85`**, `metadata={"vram_texture": false}`, `mipmaps/generate=false`, `process/fix_alpha_border=true`.
  - Garantisce compatibilità WebGL2 100% su desktop e smartphone senza dipendere da estensioni S3TC, riducendo i `.pck` di ~65–85% rispetto a Lossless (`mode=0`).
  - Le mappe arena (`godot/assets/battle/maps/*.png.import` + `arena-atlas.png.import`) usano `compress/mode=1`, `compress/lossy_quality=0.88` lasciando intatti i `.png` sorgenti (bloccati via SHA-256 da `tests/battle-maps.test.ts`).
- **Eccezioni legacy mantenute intatte:**
  - `michele-original` (`3072×2048`, celle `512×512`) e `antonio-idle.png` (`1920×3840`) restano invariati per preservare la qualità/allineamento esistenti e sono protetti su mobile dalla cache LRU a 3 slot (`idle` + 2 azioni recenti in `godot/battle/fighter.gd`) e dallo svuotamento di `_effect_textures`/`_canine` al cambio combattente in `godot/live/main.gd`.
- **Pack on-demand:** ogni nuovo personaggio vive in `godot/assets/illustrated-cast/<id>/` + `<id>.json`, escluso dal preset `Integrated Web` (`index.pck`) e caricato on-demand tramite il proprio preset `Pack <Nome>` → `build/integrated/packs/<id>.pck` in `godot/export_presets.cfg`.
- **Esportazione & Despill:** griglia `6×4` (24 frame pieni, zero pad neri), taglio mirato di pause/hold morti, `colorkey=0xFF00FF:0.18:0.06` seguito da `tools/sprite_despill.py` (`--largest-only` per azioni singolo corpo, `--min-component 45` se un prop si stacca temporaneamente; Pass 3 azzera RGB su `alpha == 0`), mantenendo identica scala del corpo e allineamento sub-pixel dell'`offset` con `idle` frame 0.
- **Locomozione & Confini:** con sheet `*-advance.png`, usare `locomotion: { "mode": "burst" }` + `advance` (24 frame, `loop: false`, stesso glide con scia di Mario Postongino / Antonio / Marco Manna). Il renderer (`godot/live/main.gd`) mantiene guardia `idle` fuori dalla finestra `[0.40, 0.70)` e rientro `advance`/`retreat` fino a `t < 1.0`, prevenendo qualsiasi flash di frame `attack` al rientro. Senza `advance`, subentra automaticamente il dash-glide riutilizzabile. Non includere fogli `run`/`walk` inutilizzati in modalità `burst`.

### Regole permanenti pipeline 2D (Path A, Loop Zero-Cut, Fidget & QA — 2026-12-19)

1. **Standard visivo e cattura (Path A):** arte 2D shonen/fumetto cel-shaded piatta, contorni neri decisi, luce calda costante, sfondo puro `#FF00FF` senza ombre a terra (Godot disegna le ombre ellittiche dinamicamente). Cattura nativa **`720p`** (`1280×720`, `16:9`, `x1`, **`3s`** default oppure **`2s`** per hit/colpi rapidi; mai upscale `1080p`, mai clip `6s` per singoli fogli da 24 frame). Tutti gli arti e prop restano nel quadrato centrale `1:1` (`x = 21.9%..78.1%`); usare **cremisi scuro** anziché rosso-rosato affinché `colorkey` non fori i dettagli. Bloccare **entrambi** i frame `Inizio` e `Fine` su `*_base.jpg` su Google Flow quando serve identica lunghezza di fasce/code/accessori.
2. **Spec Web Sprint 2+:** griglia `6×4` (`24` frame), celle `320×320` → foglio **`1920×1280`**, `.import` con `compress/mode=1` (Lossy WebP), `compress/lossy_quality=0.85`, `mipmaps/generate=false`, `process/fix_alpha_border=true`, `vram_texture: false`. Target pack 6 fogli: ~`1.6–2.0 MB`.
3. **Legge del Loop Zero-Cut (`13 + 11 = 24` Ping-Pong):** MAI tagli asimmetrici inizio/fine sui loop (`idle`, `sleep`). Campionare `13` frame in avanti (`0..12`) da un mezzo ciclo pulito e accodare gli `11` frame interni (`11..1`) al contrario = `24` frame (`0..12..1 → 0`, salto giunzione `1.00×`, zero pausa doppia).
4. **Architettura Idle `1 Base + 1 Fidget` (`idle_alts`):** ogni combattente ha **1 loop base calmo (`idle`)** + **1 fidget opzionale di personalità (`idle_alt` nell'array `idle_alts`)** che inizia e finisce sull'ancora `base` esatta. Lo scheduler in `godot/battle/fighter.gd` conta i cicli `idle` completati al ritorno a Frame 0, avvia un `idle_alts` casuale ogni **`2–4`** cicli (one-shot `loop = false`) e torna pulito a `idle` Frame 0; qualsiasi evento combat/`sleep`/KO interrompe `idle_alt` istantaneamente senza bloccare l'input di turno.
5. **Locomozione & FX Procedurali:** i combattenti corpo a corpo usano dash-glide `advance` sincronizzato al tween orizzontale; i tiratori fissi (es. Manichino di prova) usano `"locomotion": { "mode": "stationary" }` e renderizzano muzzle flash, tracciante proiettile, aura pericolo, glint metallico e `Zzz` fumetto proceduralmente in `godot/live/tactical_fx.gd`.
6. **Versioning, Despill & QA Automatico (fuori da Git):** mantenere snapshot `versions/vN/` + `versions.json` + `qa-report.json/md` + `index.html` in `C:\Users\Admin\Desktop\sprite-pipeline\_qa\<personaggio>\` (mai copiare `.mp4`, ancore `.jpg` o `_qa/` dentro il repo Git). Dopo ogni esportazione eseguire in ordine:
   - `python tools/sprite_despill.py --in <raw.png> --out <clean.png> [--largest-only | --min-component 45]`
   - `python tools/sprite_qa.py --sheets-dir godot/assets/illustrated-cast/<char> --prefix <char> --out-dir "C:\Users\Admin\Desktop\sprite-pipeline\_qa\<char>" --loops idle,sleep --base idle` (verifica `1920×1280`, alone magenta, clipping bordi, isole disconnesse, cadenza + stabilità `defeat[f22]→[f23]`, e matrice transizioni allineata sulla base/piedi)
   - `python tools/build_qa_dashboard.py --qa-dir "C:\Users\Admin\Desktop\sprite-pipeline\_qa\<char>"` (anteprima CSS `background-position` senza letture canvas CORS, selettore `#00FF00` e simulatore completo sequenza di battaglia).

*(Nota storica 2026-12-15: la pipeline Marco Manna utilizzava inizialmente `compress/mode=0` lossless e celle `384×384`, ora aggiornata a Lossy WebP `mode=1`/`0.85` e tetto `≤ 2048×2048` / `320×320` qui sopra.)*

## Direzione vigente 2026-11-16

**Lotto successivo autorizzato:** Michele completato localmente; nuova richiesta Ugo e Cesarini con design originali, pose idle differenti e diverse espressioni per entrambi, aura ed effetti dedicati al duo. Corpi separati riutilizzabili nelle altre combinazioni quando autorizzate; stati jackpot riusano le azioni con FX separati. Non estendere automaticamente il lotto alle altre carte. Master nuovi sempre da rivedere prima delle animazioni. [Ambito](../art/ugo-cesarini/higgsfield/SCOPE.md).

**Preferenza esplicita successiva:** Seedance2.5 per TUTTE le animazioni future, esclusivamente nelle configurazioni coperte dalle illimitate. Nessun fallback su crediti o altro modello senza nuova indicazione. Lotto attuale SOLO Michele fino a completamento; altri personaggi richiedono autorizzazione separata. Gli invii2.0/GIF già effettuati prima della conferma restano tracciati come precedenti, non autorizzano altri invii con quei modelli.

Nuovi set richiesti in2D illustrato anime/fighting-game, linee morbide, niente pixel art, fotorealismo o3D. Per il nuovo pilota sono superati finitura pixel/palette ridotta/alpha binaria/nearest/corpo128px e il vecchio divieto Higgsfield. Restano identità, scala e registrazione comuni, azioni leggibili, eventi autorevoli, corpi separati nei duo e QA. Set precedenti invariati fino a integrazione verificata e revisionata.

Dopo il blocco Seedance `ip_detected`, l'utente chiede esplicitamente design ORIGINALI: Michele senza riferimenti Dragon Ball e Ugo/Cesarini senza riferimenti Jujutsu Kaisen. Preservare identità e regole delle passive ma riprogettare costumi, forme ed effetti. Nuovo master originale da rivedere prima delle animazioni. [Stato del pilota](../art/michele-castaldo/higgsfield/README.md). Le regole pixel sottostanti descrivono il percorso storico.

Standard base richiesto dall'utente il2026-11-05 dopo l'approvazione del duo Ugo/Cesarini; applicato a Matteo Iazzetta. I prossimi personaggi useranno questo riferimento, senza richiedere nuovi sistemi di gioco.

- Un master riconoscibile dalla foto, approvato prima delle animazioni. Stile pixel coerente con i master del duo; proporzioni adulte e silhouette specifica. Nemici rivolti a sinistra,alleati a destra.
-24frame per azione: idle,attacco,gesto skill/difesa,reazione,sconfitta. Il dominio è previsto soltanto per personaggi che lo possiedono già nelle regole. Avere24frame non garantisce da solo la fluidità.
- Corpo in guardia128px,canvas200×180,appoggio100,170. Una sola scala per tutte le azioni: la sconfitta piega il corpo senza ridimensionarlo. Registrazione fissa,nessun adattamento al bounding box di ogni frame. Varianti di taglia richiedono una scelta esplicita.
- Idle ciclico,altre azioni one-shot; preparazione,colpo e recupero leggibili. Guardia condivisa ai confini di attacco/skill/hit,sconfitta mantenuta. Le carte duo hanno corpi e animazioni separati.
- Alpha binaria,palette stabile tra azioni,sampling nearest nel gioco. Una palette può estendere quella del cast per abiti nuovi conservandone i colori esistenti.
- Percorso attuale: generazioni raster reali con host image_gen,quindi strumenti generate2dsprite e finitura pixel; niente PixelLab né video/API esterne a pagamento. Prompt,master,sorgenti,provenienza e QA restano nel progetto. Modello/costo non esposti si registrano come null.
- Accettazione: controllo visivo a dimensione di gioco,mani/piedi/occhiali,silhouette e scala,contatto/ritorno,loop,tagli e alpha su sfondo chiaro/scuro. Riportare gli avvisi quantitativi; i numeri non approvano la qualità artistica. Verificare il renderer e il pacchetto con dati sintetici.
- L'art non governa danni,RNG,timer o premi. Gli eventi del gioco restano la fonte dei tempi; niente modifiche al salvataggio per provare gli sprite.

## Passive e animazioni — richiesta permanente 2026-11-06

- Ogni passiva che si attiva deve avere una presentazione sprite riconoscibile e coerente con il suo effetto. Riutilizzare questa pipeline, i master e gli strumenti esistenti; generare soltanto l'azione/FX mancanti. Non rigenerare il set completo, né aggiungere adesso animazioni alle altre carte.
- Il resolver della regola è l'unica fonte dell'attivazione. Trasmettere nel cue del colpo un identificatore tipizzato e consentito (`passive`), dopo la risoluzione; non ricontare attacchi nel renderer, non dedurre l'evento da HP, timer o log. Un solo cue e una sola animazione per attivazione, anche per abilità offensive, pause, reinvio degli snapshot e colpi letali.
- Primo caso: Michele, «Il terzo» → `michele-il-terzo` → corpo `kamehameha` base/SS3 e raggio azzurro separato. I primi due attacchi restano normali; cure/difese non consumano il contatore. Il renderer valida carta, lato e tipo di azione; gli altri personaggi non ereditano questa animazione.
- Conservare24frame,canvas/root/scala e palette del personaggio; carica,rilascio e recupero alla guardia comune. Raggio/particelle su layer separati, allineati alle mani e allo stesso clock. Nessuna modifica automatica a percentuali, tempi delle regole, RNG, premi o salvataggi.
- Test minimo riutilizzabile: cicli1–6,abilità offensive/non offensive,forme,pause/duplicati,recupero ed esito finale; controllo visivo nel renderer a dimensione reale su desktop/mobile. Salvare prompt,provenienza,QA e anteprima; riportare WARN/FAIL e richiedere la revisione grafica prima del merge.

Mappa dei punti d'ingresso: `lib/game/michele-passives.ts` (esito), `components/Battle.tsx` (cue), `lib/godot-battle.ts` (snapshot), `godot/live/main.gd` (presentazione), `tools/godot/package_michele_passive.py` (nuovi asset). I percorsi futuri si cercano prima con Graphify e si verificano nel checkout corrente.

Riferimenti: [duo](../art/ugo-cesarini/frames24/README.md),[Matteo](../art/matteo-iazzetta/README.md).

Ordine richiesto dopo Matteo: mappa,poi nemici iniziando da Michele Castaldo. Nessuna estensione automatica dell'ambito corrente.

## Leggibilità dei tempi — correzione utente2026-11-06

- Il numero di frame non determina la durata: nel renderer reale attacco/skill durano almeno800ms,reazione almeno600ms; cinematiche già più lunghe mantengono i propri tempi. Cue sorgente intatti,tempi più leggibili nell’adattatore di presentazione. Le azioni successive attendono il gesto per non tagliarlo.
- Mario usa idle10fps e sconfitta16fps; il riepilogo della sua sconfitta attende1.5s dopo la risoluzione unica dei premi. Nessuna nuova percentuale,danno,ricarica o formato salvataggio. Questi tempi sono il riferimento per i prossimi sprite.
