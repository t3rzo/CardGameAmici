# Dominio Ugo60fps — verifica e rilascio

Richiesta: migliorare fluidità/nitidezza dello stesso gesto e concludere su main/GitHub/Vercel. Base62bfdc3; nessuna modifica a regole, audio o durata dell’apertura.

## Sorgente e qualità

Cercati Tenor, Roy Animeshon e NinjaristicNinja. Roy usa un gesto diverso. Recuperati pubblicamente1920×960 e frammenti1920×1080 da mirror Bilibili (BV1hp4y1Z7Fh/BV1Bu411J731) con riferimento al MMV eoJEn7MDht0; le sequenze recuperate non contengono lo specifico gesto blu, quindi non usate. I server principali erano indisponibili; i backup pubblici indicati dai player hanno consentito l’ispezione, senza account/Premium.

Mantiene il riferimento originale498×282 richiesto. File finale1280×724, H264High4.1/yuv420p,60fps,150fotogrammi e2,500s, senza audio, faststart. È un upscale: non aggiunge dettagli originali assenti. Interpolazione MCI con scene-cut protection8, Lanczos e sharpening0,30. Dita e sovrapposizioni confrontate con fotogrammi originali; la piega centrale fa parte dell’animazione, nessun dito aggiunto evidente nei punti controllati. Non si garantisce ricostruzione anatomica perfetta per ogni frame sintetico. Ultimi3frame mantenuti per completare150frame dopo la latenza dell’interpolatore.

## Rendering e verifiche

Canvas: apertura segue requestAnimationFrame del display; gli altri stati restano limitati30fps. Il secondo limite temporale iniziale perdeva frame per jitter, eliminato nell’apertura. Proporzioni ricavate da video/poster anziché costante498/282. Pausa, reduced motion e pulizia del video conservate.

434/434 test e30 mirati PASS; typecheck/build finali PASS; diff check e detector Impeccable senza rilievi. Browser reale in memoria: video1280×724/durata2,5s;59,9667fps RAF misurati(109frame in1801ms del tratto osservato). I due impatti1,1s partono a2,2027s e2,8533s dal primo input: dado1600ms + ingressi600/1250ms. Desktop e320px leggibili, nessun overflow; screenshot /private/tmp/ugo-domain-60fps-final-mobile.png. Media decodificato interamente:150frame a60fps,2,50s. Audio e logica sono byte-invariati dalla base.

## Pubblicazione autorizzata

Merge --no-ff e unico push main, preservando tracked/untracked Desktop. Deploy manuale da archivio pulito del commit esatto, progetto gachamico esistente, git.deploymentEnabled:false. Verificare SHA/READY/alias e i controlli pubblici precedenti; hash e metadata video aggiornato. Esiti remoti in risposta e/private/tmp, senza secondo push documentale. Safari/iPhone fisico non verificato.
