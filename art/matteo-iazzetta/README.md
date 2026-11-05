# Matteo Iazzetta — cinque animazioni da 24 frame

Master v2 con occhi più socchiusi approvato dall'utente il 2026-11-05. Identità dalla foto del progetto e dal fotogramma del video fornito; corporatura robusta, occhiali e camicia a quadri. Stile del duo Ugo/Cesarini approvato, orientamento a sinistra.

Route **host-image_gen**, art_source **host_image**: cinque generazioni raster reali, una per azione. Nessun PixelLab, video generato o API esterna a pagamento. Modello e costo non esposti dallo strumento: null. Prompt in `frames24/prompts`, sorgenti originali 1536×1024 in `frames24/raw`, riferimenti effettivi e hash in `frames24/provenance.json`. Le revisioni precedenti del master restano conservate.

120 pose sorgente, cinque sequenze di 24 frame: guardia, attacco, difesa/skill, reazione e sconfitta. Guardia ciclica a 12fps; altre azioni one-shot a 20fps nei metadati. Nel gioco attacco/reazione vengono campionati sui tempi degli eventi esistenti, senza alterare danni, turni o timer. Il gesto skill è una difesa generica già supportata dal renderer: non introduce una nuova abilità né un dominio nemico.

Finitura pixel su canvas 200×180, corpo in guardia 128px e root 100,170. Un'unica scala finale **0.8513513513513513** per tutte le azioni, anche la sconfitta in ginocchio. Palette di 64 colori: estensione della palette del duo che ne conserva i primi 48 colori e aggiunge i toni degli abiti di Matteo. Alpha binaria e sampling nearest. Il packaging copia le pose accettate senza disegnarle; primo frame di ogni azione e ultimo di attacco/skill/hit condividono la guardia canonica. Quelle tre sequenze hanno quindi 24 posizioni temporali e 23 immagini distinte, intenzionalmente; nessun frame aggiunto per gonfiare il conteggio. `boundary-poses.json` documenta i raccordi. La sconfitta mantiene l'ultima posa.

[Anteprima animata](frames24/matteo-preview.gif), [fasi su chiaro/scuro](frames24/phases-review.png), [confronto con il duo](frames24/cast-lineup.png), [QA completa](frames24/qa-summary.json). La GIF è rallentata per leggere le pose, serve solo per la revisione esterna e non viene caricata nel gioco; non rappresenta i tempi degli eventi di combattimento.

Elaborazione: generate2dsprite `process`, griglia 4×6, celle 256px, registered, anchor 128,215, align feet, LANCZOS e strict-qc. Profilo di scala creato da idle e applicato alle altre azioni; `finish_frames.py pixel` con riferimento alla scala di idle e `--no-area-norm`. Il controllo iniziale della sconfitta si è fermato per `profile body-scale drift 0.1325 exceeds 0.1000`: misura l'altezza media ridotta dalla posa in ginocchio. Per quella sola azione è consentito un inviluppo medio di 0.20; scala e registrazione restano bloccate al profilo. Nessun ridimensionamento indipendente dei singoli frame. Intermedi keyed/registered esclusi da Git, metadati di processing conservati. Clip ed export Godot SpriteFrames prodotti dalla skill; atlas runtime 1200×3600 creato da `tools/godot/package_matteo_frames.py`.

QA: 120 frame non vuoti, nessun contatto con i bordi del canvas, nessun attraversamento fra celle, alpha binaria. Builder: zero lint; export engine con round-trip PASS. Seam idle RGBA MAE 1.4310694444444445, massimo cambiamento interno 3.5300555555555557; i numeri non provano la naturalezza o l'anatomia. Fasi ispezionate a dimensione di gioco, con sfondi chiari/scuri e confronto con il duo.

Avvisi pubblicati, riportati integralmente per id/valore/soglia e file. Non sono un esito “tutta la QA superata”.

| File (rispetto a frames24/) | id | value | threshold |
| --- | --- | --- | --- |
| qa-raw-attack/sheet-qc.json | safe_frame | 6 | 0 |
| qa-raw-defeat/sheet-qc.json | safe_frame | 24 | 0 |
| matteo-idle-pixel/finish.json | pixel-reduction | 1.175 | 4.0 |
| matteo-attack-pixel/finish.json | pixel-reduction | 1.175 | 4.0 |
| matteo-skill-pixel/finish.json | pixel-reduction | 1.175 | 4.0 |
| matteo-hit-pixel/finish.json | pixel-reduction | 1.175 | 4.0 |
| matteo-defeat-pixel/finish.json | pixel-reduction | 1.175 | 4.0 |

`safe_frame` segnala disegni oltre il margine prudenziale del 15%, senza tagli o invasione di altre celle. `pixel-reduction` segnala che i sorgenti sono già piccoli e con aspetto pixel: riduzione moderata, senza ingrandirli artificialmente per tacitare il controllo.

Verifiche eseguite: test di presentazione osservato RED sul precedente set da 8 frame, poi suite Godot shell/rules/presentation/live PASS con 1043 vettori; 15 test Node mirati PASS; `npm run typecheck`, `npm run build`, export Web/Integrated Web e `package_web.mts --check` PASS. Runtime locale **1b0948465f18e175**, 9 file verificati. Nessuna modifica alle regole, ai salvataggi, all'arena o agli atlas del duo.

Browser con fixture sintetica e tempi progressivi: arena 702×238 e 844×390, tre corpi completi, contatto a175ms, guardia a349ms, difesa, reazione e posa finale in ginocchio osservati. Console: `Uncaught TypeError: Failed to execute 'observe' on 'MutationObserver': parameter 1 is not of type 'Node'.` Origine non stabilita, già rilevato nella QA precedente del duo; nessun errore Godot osservato. Non certificati dispositivi fisici, FPS sostenuti, touch o audio. Implementazione locale pronta per revisione visiva dell'utente, nessun merge/push/deploy.

Standard base: [SPRITE-STANDARD.md](../../docs/SPRITE-STANDARD.md). Dopo l'accettazione di Matteo: mappa, poi gli altri nemici iniziando da Michele Castaldo.
