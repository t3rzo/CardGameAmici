# Mario Postongino — master approvato, animazioni in revisione

Master approvato esplicitamente dall'utente il 2026-11-06. Berretto verde, volto maturo rasato, felpa bianca con ortensie azzurre sopra camicia/cravatta, pantaloni e scarponi marroni, piccola patch USA. Nemico della prima isola rivolto a sinistra. La nuova richiesta riguarda le animazioni di questo solo personaggio.

Seguito lo [standard del progetto](../../docs/SPRITE-STANDARD.md): cinque generazioni raster reali con **host-image_gen**, art_source **host_image**, una per azione. Nessun video o API esterna a pagamento. La pipeline raster del progetto prevale sul percorso video generico della skill; modello e costo non esposti sono registrati come null. [Prompt, hash e provenienza](frames24/provenance.json); il master approvato e i sorgenti restano conservati.

Cinque sequenze di 24 posizioni temporali: guardia ciclica, pugno breve, blocco difensivo, reazione al colpo, sconfitta in ginocchio. Guardia a 12fps e singoli gesti a 20fps nei metadati; nessun nuovo dominio, potere, danno o timing di gioco. Attacco/difesa/reazione condividono la guardia ai confini: 24 posizioni, 23 immagini distinte ciascuna. Guardia e sconfitta hanno 24 immagini distinte. La sconfitta mantiene la posa finale.

Canvas **200×180**, corpo in guardia **128px**, root **100,170**. Scale profile registrato e un'unica scala finale **0.8456375838926175** per tutte le azioni, anche quando il personaggio si piega. Alpha binaria, zero contatti con i bordi, palette di **96 colori** che conserva i 64 colori della palette di Matteo e aggiunge i toni di berretto/fiori/costume. Sampling nearest. Il precedente PNG statico234px è conservato come bozza: il set definitivo di questa revisione usa lo standard200×180.

- [Anteprima animata](frames24/mario-preview.gif): rallentata, ripete le azioni soltanto per la revisione.
- [Fasi a dimensione di gioco su chiaro/scuro](frames24/phases-review.png).
- [QA riassunta](frames24/qa-summary.json), [tutti i21WARN e4FAIL senza omissioni](frames24/WARNINGS.md), [dati esatti](frames24/warnings.json).
- [Atlas e metadati runtime](frames24/runtime/fighter.json), [clip della skill](frames24/clips/animation-clips.json), [export Godot/Aseprite verificato](frames24/engine/engine-export.json).

Verifiche tecniche:120frame non vuoti;200×180 costante;alpha0/255;nessun contatto con i bordi o colore fuori palette;stessa scala e guardia condivisa ai confini;builder con zero lint;export con round-trip PASS. Le cinque sorgenti non invadono altre celle né tagliano figure. Revisione visiva di tutti i fogli e delle fasi a dimensione di gioco completata; proporzioni e naturalezza restano da sottoporre all'utente.

I **21WARN/4FAIL artistici non sono accettati automaticamente**. Comprendono `safe_frame` (attacco/reazione oltre il margine prudenziale ma dentro la cella), `pixel-reduction` (riduzione1.183 contro riferimento4.0: sorgenti già piccole), `near_duplicates`, `torso_drift`, `seam` e `identity_head_ratio` (quattro azioni con variazioni rilevate della testa). Non sono stati allentati i controlli per nasconderli. Il profilo consente0.4 di differenza nell'altezza media della sola sconfitta perché si inginocchia: la scala effettiva rimane bloccata.

Riproduzione con Pillow/NumPy/SciPy già disponibili: `python art/mario-postongino/frames24/build_bundle.py`, poi `python art/mario-postongino/frames24/review_bundle.py`. La prima elaborazione idle è documentata anche in `scale-profile.json` e `idle-keyed/pipeline-meta.json`; gli intermedi si possono rigenerare. I comandi successivi sono in `frames24/commands.json`.

**Stato:** asset locali pronti per revisione, non integrati nel renderer del gioco. Nessun codice applicativo, regola, salvataggio, altro personaggio o pacchetto pubblico modificato. Test/build del prodotto e prove browser/dispositivi non eseguiti: appartengono al successivo collegamento nel gioco, dopo la revisione artistica. Nessun merge/push/deploy.
