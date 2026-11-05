# Undici fondali di battaglia a tema

Data: 2026-11-05. Stato: design approvato dall'utente con istruzione «procedi con produzione e verifiche». Ambito **sei ambientazioni più cinque varianti boss**; non sono previsti nuovi sottolivelli. La ricognizione verificata è in `docs/MAPPE-STAGE-RICOGNIZIONE.md`.

Builder check indipendente completato il2026-11-05: «nothing important left». Nessuna domanda bloccante per la pianificazione; non equivale ad approvazione artistica o a verifica dell'implementazione.

## Intento e risultato

Ogni zona deve avere una propria identità visiva e ogni incontro boss una variante riconoscibile, con qualità pixel coerente con Ugo, Cesarini e Matteo. Il pavimento deve sostenere visivamente gli attori, senza tagli, salti di prospettiva o variazioni di scala. Consegnare tutti gli undici fondali nel gioco locale, con originali, prompt, provenienza, contratti geometrici, anteprima comparativa e QA. Dopo una revisione approfondita delle mappe, il prossimo personaggio è Michele Castaldo.

Non sono inclusi esplorazione, nuovi percorsi, collisioni, sottolivelli, nuovi nemici, sprite o regole. I livelli 1/5/8/12/16 restano requisiti di accesso alle zone esistenti. Salvataggi, statistiche, RNG, premi e tempi di combattimento restano quelli del sito. Nessun merge, push o deploy in questo lotto.

## Approcci e scelta

L'utente ha scelto undici fondali rispetto all'alternativa minima di sei; l'alternativa con sottolivelli nuovi è esclusa. Per realizzarli c'è una soluzione coerente con il gioco attuale: **scene raster di battaglia a camera fissa**, modalità `baked_scene_mode` di generate2dmap. Tilemap o mappe esplorabili richiederebbero controlli e geometrie di gioco assenti, mentre un grande sistema parallax aggiungerebbe livelli e carico non necessari a questi fondali. Questa scelta tecnica è proposta dall'agente sulla base del renderer attuale.

## Direzione artistica proposta dall'agente

Pixel art di ambientazione dettagliata ma leggibile: cluster di pixel intenzionali, silhouette architettoniche chiare, profondità atmosferica resa con palette e contrasto. Il dettaglio maggiore sta negli elementi lontani e laterali; il terreno centrale è più calmo per lasciare leggere mani, vestiti ed effetti. Niente personaggi, folle, sagome umane, boss seduti, testi, insegne leggibili, interfaccia o oggetti raccoglibili dipinti. Il trono è vuoto: il boss sarà uno sprite separato in un lotto successivo.

| Fondale | Scena normale | Variante boss |
|---|---|---|
| Foresta di Marzabot | Radura luminosa, alberi stratificati, ruderi muschiosi; verdi salvia e luce miele | Stessa radura e pavimento; arco antico e radici più solenni sullo sfondo, luce radente per Matteo |
| Città di Napoli | Piazzetta lastricata tra vicoli di tufo, balconi e panni lontani; ocra, terracotta, azzurro | Stessa piazzetta; crepuscolo indaco, finestre ambrate e ombre architettoniche per Cesarini Shadow |
| Torre del Cazzeggio | Terrazza interna di una torre antica, arcate e cielo profondo; ardesia e oro spento | Stesso piano; arco cerimoniale, stendardi distanti e luce alta per Stepan il Guerriero |
| Lungomare del Parthenopeo | Passeggiata di pietra, golfo e Vesuvio, ringhiera soltanto dietro i combattenti; turchese e calcare | Stesso piano; terrazza costiera monumentale, cielo più drammatico e accenti azzurri per Stepan Il Parthenopeo |
| Trono dell’Ammiraglio | Sala monumentale, colonne e trono vuoto lontano; blu acciaio, pietra scura e ottone | Stesso piano; controluce cremisi, bracieri lontani e maggior solennità per Pinguino (Posa Akainu); nessuna lava sul terreno |
| Combattimento di prova | Cortile di allenamento sobrio, archi bassi, attrezzi lontani e pavimento netto; pietra chiara e legno | Nessuna variante boss |

Sono scelte scenografiche, non nuovi poteri o fatti narrativi attribuiti ai personaggi. La variante boss può cambiare lo sfondo superiore e la luce della scena, ma non spostare camera, terreno, linea dei piedi o silhouette degli ostacoli al suo margine. Non basta applicare un filtro al fondale normale: deve esserci una variazione scenografica leggibile.

## Camera, scala e geometria

- Camera fissa laterale a tre quarti molto lieve, coerente con gli sprite attuali e il piano di combattimento; niente camera isometrica o vista dall'alto.
- Progetto 16:9. Runtime previsto **640×360 pixel logici**, nearest in Godot e `image-rendering: pixelated` nel browser. Originali generati più grandi conservati. Se il modello restituisce un rapporto differente, applicare un solo adattamento uniforme `ground-fit` documentato prima della riduzione; mai stirare assi indipendentemente.
- Origine in alto a sinistra. Larghezza del mondo uguale al fondale: nessuno scrolling o zoom dinamico. Appoggio di riferimento `v=0.87`; terreno asciutto, pianeggiante e libero almeno in `v=0.72..1.00` per tutta la larghezza. Gli attacchi attraversano il centro: niente pali, rocce, voragini, acqua o ringhiere nel corridoio.
- Il layout Godot mantiene la proiezione attuale del pavimento: scala cover uniforme e `ground=min(viewH*0.90, displayedH*0.87)`. Eliminare il valore sorgente fisso 1182×665 a favore delle dimensioni effettive della texture; stessa proiezione per fondale e piedi.
- L'unità alleata resta centrata a 25% della larghezza e il nemico a 75%; Ugo e Cesarini hanno offset locali ±36 come oggi. Corpo base128px, canvas200×180 e appoggio100,170 invariati. Comporre con entrambi i membri del duo separati; non usare un solo riquadro per rappresentarli.
- Tutti gli undici fondali condividono camera e banda del terreno, facilitando anche il passaggio al dominio. Rendere leggibile il tema nelle porzioni visibili a 1280×720, 844×390, 704×238 e 316×240; gli elementi decorativi possono essere tagliati, il terreno e gli attori no.
- Contratto per ogni scena `generate2dmap.stage.v1`: dimensioni reali, `fit=cover`, `objectPosition`, poligoni di terreno, banda, slot, zone protette e `bakedContent.actors=false`, `collectibles=false`. Il contratto descrive il fondale; non introduce un walkmesh di gioco.
- Il validatore della skill non replica esattamente il layout Godot, specialmente con il ritaglio vincolato ai piedi. Le sue immagini sono un controllo separato: l'accettazione include sempre composizioni con la trasformazione reale e prova nel renderer.

## Produzione delle immagini

Route confermata disponibile: strumento incorporato `image_gen`, `art_source=host_image`. Nessun PixelLab, video generato o API esterna a pagamento. Il capability check ha verificato numpy/Pillow/scipy; ffmpeg fuori PATH e resvg assente non bloccano i fondali PNG. Modello e costo non esposti si registrano `null`, senza dichiarare costi verificati.

Per ciascuna delle sei basi: contratto pianificato → guida geometrica della skill → generazione con guida e riferimento del cast approvato → ispezione → adattamento uniforme e finitura pixel → contratto sulle dimensioni effettive. Produrre poi le cinque varianti usando la rispettiva base, mantenendo espliciti gli invarianti di camera e pavimento.

Le immagini sono generate realmente; il codice serve a conformare, ridurre, comporre e impacchettare, non a disegnare la scenografia. Se l'edit generativo modifica il pavimento, richiedere una correzione o rigenerare la variante; non ripristinare pixel per nascondere un fallimento di località. Una modifica della luce globale dichiarata richiede un controllo geometrico e visivo esplicito e non può essere descritta come edit locale immutato. Conservare l'esito del controllo applicabile e ogni WARN/FAIL pubblicato.

L'agente decide palette puntuali, dettagli decorativi, prompt e correzioni necessarie al risultato. Non interrompere la produzione per chiedere approvazione di ogni singolo fondale: presentare l'intero set con confronto normale/boss al termine delle verifiche. Questo lotto consegna immagini statiche; non promette loop ambientali né applica arbitrariamente lo standard24frame dei personaggi agli sfondi.

## Integrazione nel gioco

Un catalogo tipizzato di presentazione associa i sei ID zona ai percorsi normali e, dove presenti, boss. Il sito usa l'esistente `encounterRewards(...).isBoss` come autorità del tipo d'incontro; mai dedurlo da HP, rarità o nome parziale. Prova usa sempre la propria scena normale. I nomi canonici delle zone e dei boss non cambiano.

**Vista classica:** sostituire la decorazione generica di `ArenaScenery` con i nuovi fondali per tutte le zone. Lo sfondo resta dietro carte, testo ed effetti, con protezione di contrasto per l'interfaccia; eliminare solo gli elementi decorativi ridondanti dell'attuale arena. Nessuna modifica al layout dei comandi, all'accessibilità o al comportamento delle carte. In caso di errore immagine mantenere un fondo leggibile e i controlli funzionanti.

**Godot integrato:** aggiungere al solo snapshot di presentazione una descrizione della scena (ID zona e booleano boss). `Battle.tsx` passa i valori reali; il selettore non riceve né scrive il salvataggio. Per compatibilità i vecchi snapshot privi di scena usano Foresta normale; se il campo è presente, validare tipo e ID prima di accettare il pacchetto. Le regole di sessione/origine/revisione restano intatte. Il renderer seleziona la texture, con cache per ID, senza caricare/rimpiazzare risorse a ogni snapshot di animazione.

La funzione `supportsGodotBattle` mantiene gli abbinamenti attuali Ugo/Matteo in Foresta/Napoli. Le restanti mappe sono visibili nel gioco classico e nell'anteprima con il cast rappresentativo, senza mostrare Matteo come sostituto di un altro nemico negli incontri reali. Il prototipo autonomo conserva Foresta/boss Matteo come incontro sintetico.

**Dominio:** conservare il fondale casinò verde esistente come spazio speciale condiviso, titolo DOMAIN EXPANSION, gesti separati e tempi già approvati. Non generare altre undici immagini di dominio. Il ritorno a normal/rest o un esito ripristina la scena normale/boss corretta, non la vecchia foresta universale. Nel classico mantenere gli effetti Ugo esistenti sopra il nuovo fondale. Nessuna GIF o filmato aggiunto.

Catalogo e file di runtime devono servire sia il sito sia l'export Godot con riferimenti verificati e hash; è ammessa una copia deterministica dei PNG nelle due destinazioni. Il nuovo pacchetto web viene esportato e verificato in locale; conservare le vecchie versioni già tracciate e non aggiornare il sito remoto.

## Consegna e file pertinenti

- `art/stage-maps/`: sei basi e cinque varianti originali, prompt, guide, provenienza/hash, contratti, trasformazioni, QA, comparazioni con il cast e galleria HTML locale.
- `public/images/battle-maps/`, catalogo di presentazione in `lib/`, `components/Battle.tsx` e CSS combattimento pertinente: tutti i fondali nella vista classica.
- `godot/assets/battle/`, `godot/battle/arena.gd`, `godot/live/main.gd`, `godot/battle/battle_scene.gd`: selezione scene e dimensioni/appoggio; preservare manifest e atlas degli attori.
- Test pertinenti in `tests/` e `godot/tests/`, strumenti di packaging strettamente necessari, export versionato in `public/battle-2d/`.
- README del lotto, `PROGRESS.md`, `ROADMAP.md`. Nessuna nuova dipendenza senza necessità dimostrata.

## Criteri di accettazione e verifiche

1. Esistono esattamente sei scene normali e cinque boss, tutte leggibili e identificabili, con riferimenti validi e nessun personaggio dipinto. Prova non ha variante boss. Mostrare tutti gli undici originali/finali in una galleria e ogni coppia normale/boss fianco a fianco.
2. `validate_stage.py` eseguito su tutte le scene; leggere ogni overlay/layout pubblicato. Riportare tutti i WARN/FAIL con ID,valore,soglia e file. La qualità pittorica resta da approvare visivamente (`needs-visual-review`). Non eseguire check di navigazione per una mappa esplorabile inesistente.
3. Comporre i tre attori approvati nelle quattro dimensioni reali con la proiezione effettiva; ispezionare terreno, appoggio, leggibilità e assenza di tagli. Prova nel browser della galleria di tutti gli undici casi e delle viste classiche con fixture sintetiche. Godot reale: Foresta/boss Matteo e Napoli normale; verificare attacco, dominio e ripristino al fondale corretto.
4. Test mirati sulla copertura catalogo rispetto a `BATTLE_ZONES`, scelta normale/boss/prova, compatibilità e validazione degli snapshot, ripristino dominio e appoggio alle varie dimensioni. Osservare fallimento prima della nuova integrazione per i comportamenti aggiunti.
5. Suite Godot disponibile, test Node pertinenti, typecheck, export e controllo del pacchetto web, build Next per validare risorse e integrazione. Diff finale senza modifiche a regole/salvataggi o asset degli attori. Non estendere alla suite completa senza necessità o merge.
6. Registrare limiti di console, dispositivi fisici e prestazioni non misurate. Nessuna promessa su FPS/mobile basata sulle sole immagini statiche. L'utente rivede l'intero set prima di proseguire con Michele Castaldo.

## Decisioni lasciate al costruttore

Nomi interni dei file e del campo scena, implementazione minima della cache, organizzazione della galleria e strumenti di verifica; dettagli artistici coerenti con la tabella. Correzioni automatiche non cambiano numero dei fondali o ambientazioni. Se una scena non regge a640×360, ritoccare densità e art mantenendo camera e piano; un'eventuale diversa risoluzione comune deve essere documentata e rivalidata con tutto il cast.
