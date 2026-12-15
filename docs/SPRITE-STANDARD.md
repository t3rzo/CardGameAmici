# Standard sprite del combattimento

## Standard Pipeline Personaggi Google Flow / Web + Mobile (2026-12-15)

Standard definitivo confermato dall'utente per Marco Manna e **tutti i futuri personaggi** da aggiungere e deployare in produzione:

- **Import Godot Web + Mobile (obbligatorio su tutti gli sprite sheet e proiettili):** `compress/mode=0` (Lossless), `metadata={"vram_texture": false}`, `mipmaps/generate=false`, `process/fix_alpha_border=true`. Allineato a tutti gli altri 121 asset del cast: riduce il peso dei `.pck` on-demand di ~5× rispetto a VRAM S3TC (`compress/mode=2`) e garantisce compatibilità WebGL 100% su desktop e smartphone senza dipendere da estensioni S3TC.
- **Pack on-demand:** ogni nuovo personaggio vive in `godot/assets/illustrated-cast/<id>/` + `<id>.json`, escluso dal preset `Integrated Web` (`index.pck`) e caricato solo quando entra in campo tramite il proprio preset `Pack <Nome>` → `build/integrated/packs/<id>.pck` in `godot/export_presets.cfg`.
- **Esportazione & Despill:** griglia `6×4` (24 frame pieni, zero pad neri), taglio mirato di pause/hold morti, `colorkey=0xFF00FF:0.18:0.06` seguito da despill dei bordi magenta (`0` pixel magenta residui). Celle standard `384×384` (`2304×1536`) oppure celle larghe a rapporto esatto (`crop_w = 15×k` → `scale_w = 8×k, scale_h = 384`) per attacchi/avanzate ampie senza clipping, mantenendo identica scala del corpo e allineamento sub-pixel dell'`offset` con `idle` frame 0.
- **Locomozione & Confini:** con sheet `*-advance.png`, usare `locomotion: { "mode": "burst" }` + `advance` (24 frame, `loop: false`, stesso glide con scia di Mario Postongino / Antonio / Marco Manna). Il renderer (`godot/live/main.gd`) mantiene guardia `idle` fuori dalla finestra `[0.40, 0.70)` e rientro `advance`/`retreat` fino a `t < 1.0`, prevenendo qualsiasi flash di frame `attack` al rientro. Senza `advance`, subentra automaticamente il dash-glide riutilizzabile.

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
