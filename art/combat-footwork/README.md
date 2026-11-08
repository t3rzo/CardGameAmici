# Passi di avvicinamento e rientro

Richiesta2026-11-06: sostituire il balzo con un movimento che porta al colpo e pubblicare la correzione verificata.

Art source **existing**; route **local continuous raster mesh / inverse kinematics**. Nessuna nuova immagine generata per gli asset pubblicati. I pixel provengono dal frame idle0 approvato di Ugo, Cesarini, Matteo, Mario e Michele base; volto e vestiti sono conservati. Il primo upload Grok è stato respinto dalla revisione automatica; dopo l’autorizzazione esplicita dell’utente, una prova via Grok locale è fallita con HTTP403 `personal-team-blocked:spending-limit` (crediti/abbonamento mancanti). Nessun clip prodotto o usato; modello e costo non restituiti. Preparazione e log locali non vengono caricati nel deploy.

`tools/godot/package_footwork_frames.py` ricava16pose per personaggio con mesh continua e due gambe: sostegno/swing alternati, ginocchio e caviglia articolati, appoggio a terra e assestamento del busto di0–3px. Nessun nuovo disegno e nessun salto dell’intero personaggio. Stride88px sorgente, corpo128px e canvas200×180/root100,170 invariati. Giro completo, senza ping-pong. La corsa di ritorno guarda verso casa e recupera la guardia alla fine.

Il renderer sceglie la posa dalla distanza percorsa, inclusi i72px locali aggiuntivi del secondo componente del duo; il clock di rendering non anticipa i passi. Timeline1600ms: attesa0–128, avanzamento128–640, preparazione640–880, colpo880, fermo56ms, recupero fino1120, rientro1120–1568, guardia1600. Ki blast1290ms, fascio800ms, con gli eventi reali ancora autorevoli. Suono di impatto, popup e reazione aspettano il contatto; premi e dati vengono risolti come prima.

QA riproducibile in `qa.json`:80frame, cinque atlas800×720; per ciascun personaggio0pixel con alpha parziale e0frame a contatto con i bordi. Nessun WARN/FAIL numerico in questo rapporto. Questi numeri non certificano la qualità artistica. `review/contact.png` e le GIF mostrano il rig locale; non sono clip generati da un modello. Il primo esperimento con parti raster separate è stato scartato per discontinuità alle giunture; la versione continua pubblicata lo sostituisce.

Rigenera con Python/Pillow/NumPy già installati: `python tools/godot/package_footwork_frames.py`. Importa/esporta Godot, poi `node --import tsx tools/godot/package_web.mts`. Per la prova sintetica: `node --import tsx art/combat-footwork/preview.mts`, quindi servire `godot/build/integrated` su3197 e aprire `/review.html`. Nessun salvataggio reale viene usato dalla preview.

Review indipendente: due casi importanti riprodotti e corretti con regressioni: un nemico sconfitto dal riflesso non può tornare a correre; dialogo e suono dell’esito attendono il contatto e l’intera sconfitta (Mario1500ms). Browser nella build Next: Michele/Mario con fixture sintetica, attacco e risposta completati,141/155 e121/150HP, comandi riabilitati e console acquisita vuota.

Limiti: movimento ottenuto con deformazione di raster approvati; non è una nuova performance disegnata o generata. Le mani mantengono la guardia del frame approvato durante la corsa. Niente certificazione di fluidità su telefoni fisici. I rilievi artistici precedenti dei set originali restano nei rispettivi rapporti.

## QA mobile —2026-11-08

Controllati viewport390×844 e844×390 con arena316×240/702×238 in un browser desktop ridimensionato. Tre attacchi per scenario/formato, prima e dopo la correzione: mediana16.7ms, p95corretto16.9/17.0ms, massimo17.7ms, nessun intervallo>33.34ms. È una misura del requestAnimationFrame del browser host: non certifica FPS o fluidità della GPU di un telefono.

La clip hit iniziava con la stessa guardia del frame idle0; il primo cambiamento non neutro compariva a905ms,25ms dopo l’impatto programmato880ms. Per i soli impact ora si parte dal primo frame di reazione effettiva, mantenendo la durata600ms. Regressione sui pixel RED→GREEN; dodici casi4formati×Ugo/Cesarini/Mario confermano guardia a879.999ms e reazione al primo draw di contatto880ms, inclusi entrambi i componenti del duo. Review mirata senza rilievi,480testNode/6suiteGodot/typecheck/build PASS.

[Rapporto dettagliato](qa/mobile-contact-2026-11-08.json). Console QA:2errori browser non localizzati, messaggio «Uncaught TypeError: Failed to execute 'observe' on 'MutationObserver': parameter 1 is not of type 'Node'.»; nessun errore Godot osservato. Nessun salvataggio personale o azione in produzione durante la prova. Prova su telefono fisico ancora necessaria.
