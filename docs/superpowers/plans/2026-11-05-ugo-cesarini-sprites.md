# Ugo e Cesarini: sprite separati e movimento

Risultato atteso: due personaggi riconoscibili dalle foto, pixel art coerente e animazioni individuali; DOMAIN EXPANSION resta, il filmato è sostituito da una speciale dei due sprite. Regole, tempi di combattimento, audio e salvataggi invariati. Modelli approvati dall’utente il2026-11-05: Ugo maglia chiara; Umberto/Cesarini occhiali e maglia nera.

File necessari: art/ugo-cesarini (sorgenti, master, palette, piani delle azioni e QA); godot/battle/fighter.gd (campionamento pose); godot/live/main.gd (un solo tempo per posa e traiettoria); godot/battle/battle_scene.gd (attacco/rientro coerenti); godot/tests/test_live.gd e test_presentation.gd (regressioni). Memoria del solo percorso B.

- [x] Master da foto tramite host image_gen, scontorno della skill e palette condivisa48 colori; controllo alla scala128px.
- [x] Approvazione visiva dell’utente di entrambi i master.
- [x] Riprodurre RED: il renderer live muove subito il personaggio senza anticipazione, lo riporta con velocità non nulla e lascia la posa attiva oltre la durata del cue. Poi GREEN: campionamento pose e spostamento dallo stesso tempo, anticipazione/contatto/recupero e velocità nulla a casa. Verificare anche il prototipo.
- [ ] Animazioni idle/walk/run/attack/hurt/cast/defeat per ciascuno: un video da master per azione, nessun ridisegno casuale o rig sostitutivo. Per la speciale: gesto distinto e coordinato, camera e piedi stabili, ritorno al master.
- [ ] Integrare i due set finiti nei renderer, togliere il filmato e conservare titolo, dominio e tempi; prove mobile/desktop, pausa/riapertura e QA dei clip.

Limite rilevato: route_media resolve --kind video restituisce no-route: XAI_API_KEY/ARK_API_KEY/FAL_KEY assenti e Grok CLI non installato. I piani dei clip si possono preparare, i video non si possono dichiarare generati. Non usare corpi statici come finta consegna delle animazioni richieste. Nessun merge/push/deploy finché il lotto visivo non è completo e rivisto.

## Correzione richiesta: percorso senza video
L’utente esclude servizi video/API a pagamento e richiede generate2dsprite con obiettivo24frame per azione, flessibile se serve alla qualità. Questa richiesta sostituisce il passaggio video e il relativo blocco: generazione di pose raster con image_gen già disponibile, elaborazione/registrazione/palette/export della skill; nessuna chiamata API esterna. Cinque azioni per personaggio (idle,attack,domain,hit,defeat),240disegni richiesti. Idle in ciclo; le altre azioni una volta con recupero, sconfitta finale mantenuta. L’animazione skill può usare il gesto del dominio anche per le abilità conservando le regole. Successo: due corpi distinti,5azioni24frame,loop senza salto visibile,ritorno guardia,nessun video di dominio, titolo/tempi/regole invariati. File: fighter, arena.tscn, due renderer, manifest/asset,test e pacchetto web; nuove generazioni fuori dai master approvati.

## Esito del lotto raster
Implementati e verificati due atlas,24frame per tutte le5azioni,gesti distinti del dominio,alternanza dei personaggi e rientro; pacchetto localee2a739f63e2ee538. Requisiti video precedenti sostituiti dalla correzione dell’utente senza servizi a pagamento. Le24posizioni descrivono il ciclo/azione,non una promessa di24fps: i cue di presentazione mantengono i tempi originali. QAavvisi e prove/limiti in art/ugo-cesarini/frames24/README.md. Resta revisione visiva dell’utente prima dell’integrazione,pubblicazione non eseguita.
