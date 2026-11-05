# Ugo e Umberto/Cesarini — modelli approvati

**Aggiornamento corrente:** integrate cinque animazioni raster24frame per ciascun personaggio,senza video/API esterne a pagamento. Entrambi visibili in battaglia,attacchi alternati e nuova speciale; filmato rimosso. Dettagli,anteprima,QA e limiti in [frames24/README.md](frames24/README.md). I piani video sotto documentano l’approccio precedente,sostituito dalla richiesta dell’utente.

Due generazioni reali con lo strumento integrato image_gen, route host-image_gen. Nessun PixelLab. Modello e costo API non esposti dallo strumento: null in provenance.json. Foto1=Umberto/Cesarini, foto2=Ugo; conferma dell’utente2026-11-05 insieme all’approvazione dei due modelli.

Master trasparenti: ugo-master/master_rgba.png e umberto-master/master_rgba.png. Originali e prompt conservati. Pixel finish della skill: target128px,48colori condivisi, alpha binaria e niente dithering. Anteprima modelli-approvati.png su fondi chiaro/scuro; misure effettive in qa-summary.json. I file master.json provengono dal comando tecnico approve; l’approvazione visiva è stata ottenuta esplicitamente dall’utente.

Set preparati: ugo-motion/set_plan.json e umberto-motion/set_plan.json, sette azioni ciascuno (idle,walk,run,attack,hurt,cast,defeat). Attacchi e gesti del dominio distinti; cast2500ms, attacco/reazione350ms per il renderer live. Il prototipo adatta la presentazione ai suoi eventi300+300ms. Tempi delle regole invariati. Ogni clip parte dallo stesso master; arti e corpo non si ridimensionano fotogramma per fotogramma.

STORICO — NON GENERATO: i14video e i relativi frame animati. route_media resolve --kind video restituisce no-route: nessuna chiave xAI/BytePlus/fal e Grok CLI assente. Servono una route configurata o clip forniti dall’utente; i piani sono riprendibili con sprite_set.py run. Nessun rig di deformazione spacciato per animazione generata. Due personaggi insieme e sostituzione del filmato con la speciale restano da integrare dopo i clip.

Qualità: nessun WARN nelle QA pubblicate di master/pixel finish; palette max_delta_e non sottoposto a soglia (skipped), non certificazione della somiglianza. Le due still finite sono state ispezionate. La fluidità non è verificabile prima dei clip. Nessun merge/push/deploy.
