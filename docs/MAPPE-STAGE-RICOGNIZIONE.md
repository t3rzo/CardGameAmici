# Mappe degli stage — ricognizione del 2026-11-05

Stato: ambito e [design completo](superpowers/specs/2026-11-05-stage-maps-design.md) approvati dall'utente. Sei ambientazioni più cinque varianti boss implementate e verificate localmente: [consegna e QA](../art/stage-maps/README.md). La ricognizione sotto descrive il punto di partenza,prima della produzione.

## Risultato atteso

Ambientazioni pixel art riconoscibili per tutte le zone esistenti, coerenti con il cast approvato, con pavimento libero e appoggio stabile nei formati reali. Nessuna modifica a progressione, ricompense, nemici o salvataggi. Dopo la revisione delle mappe segue Michele Castaldo.

## Inventario verificato nel checkout

Fonte: `lib/data/zones.ts`. I livelli sono requisiti di accesso, non sottolivelli numerati.

| ID | Zona | Livello minimo | Boss esistente | Direzione visiva proposta |
|---|---|---:|---|---|
| foresta | Foresta di Marzabot | 1 | Matteo Iazzetta | Bosco luminoso, radici e ruderi muschiosi sullo sfondo, radura sgombra |
| città | Città di Napoli | 5 | Cesarini Shadow | Vicoli napoletani, tufo, balconi e luce calda, piazzetta lastricata |
| torre | Torre del Cazzeggio | 8 | Stepan il Guerriero | Torre antica, archi e aperture verso il cielo, terrazza di pietra |
| lungomare | Lungomare del Parthenopeo | 12 | Stepan Il Parthenopeo | Golfo, Vesuvio e architettura costiera, passeggiata ampia |
| trono | Trono dell’Ammiraglio | 16 | Pinguino (Posa Akainu) | Sala monumentale, trono vuoto lontano, pavimento cerimoniale |
| prova | Combattimento di prova | 1 | Nessuno | Cortile di allenamento, materiali neutri, riferimenti visivi di pratica |

Scelta dell'utente: sei ambientazioni e cinque varianti boss, undici fondali complessivi. Le varianti boss cambiano atmosfera e scenografia senza introdurre stage o regole. Non sono previsti nuovi sottolivelli.

## Vincoli del renderer osservati

- Godot usa oggi un solo atlante foresta/foresta-dominio (`godot/assets/battle/manifest.json`). Anche Napoli mostra quella foresta.
- `godot/battle/arena.gd` usa sorgente 1182×665 e appoggio al 87% della sorgente; proietta il pavimento nei ritagli larghi. La nuova art deve dichiarare dimensioni, appoggio e trasformazione reali.
- Viewport nominale 1280×720; verifiche esistenti 1280×720, 844×390, 704×238 e 316×240. Controllare i quattro ritagli con i tre corpi del duo/Matteo, oltre alla composizione completa.
- Gli snapshot di `lib/godot-battle.ts` non trasportano ancora zona o stato boss. L'integrazione richiede metadati di sola presentazione e la corrispondente validazione Godot.
- Il 2D reale è limitato a Ugo/Cesarini contro Matteo in Foresta/Napoli. Preparare fondali per tutte le zone non abilita automaticamente sprite di nemici ancora non prodotti.
- `ArenaScenery` in `components/Battle.tsx` distingue Foresta/Napoli, ma usa la stessa silhouette torre per le altre zone. Valutare i nuovi fondali anche nella presentazione classica per coprire tutte le zone senza estendere il cast Godot.
- Il dominio Ugo esistente deve conservare titolo e gesti sprite, senza reintrodurre GIF/video. La sua resa sui nuovi fondali va inclusa nel design; non aggiunge domini ai boss.

## Produzione e accettazione da fissare nel design

- Strategia coerente con il gioco: fondali di battaglia a camera fissa (`baked_scene_mode`), non mappe esplorabili con nuovi controlli/collisioni.
- Skill `generate2dmap`, route `host_image` tramite strumento incorporato `image_gen`; nessun PixelLab o servizio video/API esterno a pagamento. Capability check eseguito: route immagini disponibile, numpy/Pillow/scipy disponibili; video non necessario.
- Conservare prompt, originali, dimensioni restituite e provenienza. Generare guide geometriche prima della pittura; niente personaggi, testi o interfaccia dipinti nei fondali.
- Dichiarare risoluzione logica e sampling nearest; evitare dettagli che diventino rumore dietro gli sprite. Il piano finale deve scegliere dimensioni e densità dopo un confronto con il cast.
- Per ciascuna scena: contratto `stage.json`, pavimento e posizioni espliciti, validazione della skill, ispezione delle immagini con attori alla scala reale e dei ritagli. Lo stato massimo automatico di un fondale è `needs-visual-review`.
- Verificare selezione per zona/boss, ripristino dopo dominio, caricamento/fallback, renderer e pacchetto web. Riportare WARN/FAIL con dati originali; nessuna promessa di prestazioni mobili senza prova fisica.

## File candidati, da confermare dopo il design

`art/stage-maps/` (sorgenti, prompt, contratti, QA e anteprima), `godot/assets/battle/` (runtime), `godot/battle/arena.gd`, `godot/live/main.gd`, `godot/battle/battle_scene.gd`, `lib/godot-battle.ts`, `components/Battle.tsx`, CSS combattimento pertinente, test renderer/adattatore e pacchetto, `PROGRESS.md` e `ROADMAP.md`.

Graphify consultato come indice dei punti d'ingresso: snapshot 59d26af, diverso dall'HEAD locale 2bcdd47. Le conclusioni sopra sono state controllate sui file locali. Nessuna modifica al codice prodotto durante questa ricognizione.
