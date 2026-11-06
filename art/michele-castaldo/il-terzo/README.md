# «Il terzo» — Kamehameha di Michele

Richiesta2026-11-06: un'animazione sprite riconoscibile all'attivazione reale della passiva. L'utente ha confermato di mantenere **+33%**, aggiungendo soltanto la presentazione. Regole, contatori, RNG, timer dei turni e salvataggi invariati.

[Anteprima animata](preview.gif) · [renderer base](base-desktop.png) · [renderer SS3](ss3-desktop.png) · [mobile390px](ss3-mobile.png) · [ritorno in guardia](recovery-mobile.png) · [tutti i WARN/FAIL verbatim](qa-findings.json) · [contratto](contract.json) · [provenienza](provenance.json).

## Asset e collegamento

Due azioni corpo da24posizioni (base/SS3) e un FX da24posizioni:72posizioni temporali. I due estremi del corpo sono copie esatte dell'idle approvato, dichiarate nella provenienza. Carica con mani al fianco, doppia spinta, fascio azzurro, recupero; aureola e identità conservate. Corpo200×180/root100,170/scala0.8758169934640523/palette88, FX300×180 con palette propria18colori; alpha binaria. Il fascio ha un emettitore a scala uniforme e un segmento estensibile, così non deforma la sfera né copre tutto il personaggio.

Route **host-image_gen**, art_source **host_image**, modello/costo non esposti (`null`), tre generazioni raster dai master già approvati. Nessun PixelLab, video o API esterna a pagamento. Prompt in `prompts/`; sorgenti originali conservate. Il doctor registra ffmpeg, resvg e route API mancanti, non necessari alla produzione PNG effettuata.

Il cue `attack.passive = michele-il-terzo` nasce solo da `resolveMicheleAttack.empowered`, anche nelle abilità offensive. Il renderer non riconta attacchi: valida carta/lato/azione, campiona il corpo e il raggio sul clock condiviso e mantiene il combattente fermo. I primi due attacchi e le skill non offensive mantengono le animazioni normali. Sono conservati i350ms dell'attacco:24posizioni disegnate non garantiscono24fotogrammi effettivamente mostrati su ogni frequenza di schermo. La GIF mostra tempo normale e ×3, etichettato; è una composizione dei frame, gli screenshot sono del renderer effettivo.

## Verifiche

- Regressione Node osservata RED→GREEN: prima il selettore scartava l'identificatore della passiva. Coperti cicli1–6 ed entrambe le forme, payload sconosciuti e scadenza. Suite completa **478/478**, typecheck e build PASS.
- Sei suite Godot PASS, compresi1043vettori delle regole e il nuovo test di forma,validazione,duplicati,pausa,emettitore non deformato,recupero e colpo letale. Import/export completati; errori ambientali macOS CA/log/editor_settings conservati nei log temporanei, senza errori delle suite.
- Runtime `761dd3c3bb3a50ee`:9file con hash/byte verificati. Review indipendente:0Critical/Important; confronto pixel con HEAD dimostra che tutte le righe precedenti degli atlas base/SS3 e i metadati delle animazioni esistenti sono identici.
- Browser: renderer1280×720 e390×844, origine sulle mani, SS3, rientro senza raggio e larghezza senza overflow. Combattimento reale locale con fixture sintetica preesistente: Michele/Matteo Città,avvio automatico; colpi1 e2 avanzano il contatore, trasformazione32→129/155HP conserva il terzo, colpo3 infligge59 con critico e+33% e riporta il contatore a0. `real-third-hit.png` documenta il log/contatore, non il momento del fascio. Nessuna vittoria/premio provocata, nessun salvataggio personale o azione in produzione.

## Avvisi e revisione

`qa-findings.json` conserva integralmente27risultati WARN/FAIL, comprese le prove escluse e i lint corretti. Non dichiarare che tutta la QA artistica è PASS.

- Base `identity_head_ratio` FAIL:0.833–1.019, soglia[0.95,1.05]. Il rilevatore include la fascia superiore e cambia con inclinazione/posa; rimane richiesta la revisione di anatomia e movimento, non è una prova automatica della loro correttezza.
- Body `near_duplicates` WARN (soglia0.95): pause di carica e mantenimento del rilascio; `torso_drift`13.24base/12.29SS3 contro2.0, `row_baseline`2.0contro0.5, `seam`2.2contro1.5. Parte del movimento del busto è intenzionale; piccole variazioni tra disegni restano. I valori originali e tutti gli indici sono nel rapporto, senza modifiche alle soglie.
- `pixel-reduction`1.142contro4.0 nei tre finish: il disegno sorgente ha dettaglio limitato e la riduzione non crea risoluzione inesistente. FX `rest-height`7.118contro1.5 riguarda il primo minuscolo scintillio rispetto al fascio completo.
- Spill SS3 `safe_frame`6contro0; FX `safe_frame`19contro0 e `empty_cells`FAIL[[3,5]],soglia[]: l'ultimo fotogramma è quasi dissolto. Zero componenti attraversano le celle. Il renderer spegne l'effetto dal frame21.
- Primo `beam-keyed` escluso per `output_edge_touch_frames` WARN; `beam-keyed-v2`, usato nel runtime, è PASS e non taglia il fascio. I primi clip builder segnalavano due nomi di chiave sconosciuti ciascuno; `base-clips-v2` e `ss3-clips-v2` hanno0warning e restano `needs-visual-review`.

Approvazione artistica ricevuta2026-11-06: «Approvo l’animazione, integra il lotto». Integrazione/GitHub autorizzati; esito remoto da verificare separatamente. I27WARN/FAIL rimangono documentati. Nessun nuovo deploy Vercel richiesto. Dispositivi fisici non verificati. Il metodo riutilizzabile per le passive successive è in [SPRITE-STANDARD](../../../docs/SPRITE-STANDARD.md#passive-e-animazioni--richiesta-permanente-2026-11-06).
