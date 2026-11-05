# Sei ambientazioni e cinque varianti boss

Undici fondali implementati nel gioco locale. Produzione con **generate2dmap + host `image_gen`**, `art_source=host_image`; nessun PixelLab,video generato o API esterna a pagamento. Modello e costo non esposti sono `null`. Il design e il numero delle scene sono approvati; l'accettazione artistica finale dell'intero set resta **needs-visual-review**.

Aprire [la galleria HTML](preview/index.html) oppure [il confronto normale/boss](preview/all-stages.png). La galleria permette quattro formati e la visualizzazione dei fondali con o senza il cast rappresentativo. Gli altri nemici avranno sprite propri nei lotti successivi; Matteo nella galleria è un riferimento di scala, non sostituisce i boss nel gioco reale.

| Zona | Normale | Boss |
|---|---|---|
| Foresta di Marzabot | Radura e ruderi luminosi | Arco cerimoniale,radici e luce radente |
| Città di Napoli | Piazzetta di tufo,balconi e panni | Crepuscolo indaco e finestre ambrate |
| Torre del Cazzeggio | Terrazza di pietra e arcate | Stendardi e arco monumentale |
| Lungomare del Parthenopeo | Golfo,Vesuvio e passeggiata | Padiglione costiero e cielo drammatico |
| Trono dell’Ammiraglio | Colonne blu e trono vuoto | Controluce cremisi e bracieri lontani |
| Combattimento di prova | Cortile con attrezzi sullo sfondo | Nessuna variante boss |

## Art, scala e integrazione

Originali in `raw/`,tentativi precedenti in `revisions/`,prompt esatti in `prompts/`,guida e contratto per ogni scena in `stages/`. [Provenienza e hash](provenance.json),[piano geometrico](plan.json),[capability check](doctor.json). La route attiva delle immagini è disponibile; le capacità video/SVG opzionali mancanti nel doctor non servono a questo lotto statico.

Le immagini restituite misurano1672×941,oppure1671×941 nelle revisioni selezionate. `conform_background.py ground-fit` applica un unico fattore uniforme e un ritaglio minimo,poi riduce con BOX a640×360; sampling nearest nel renderer. I report `conform.json` registrano dimensioni,rettangolo sorgente,scala e hash. Nessuna pittura della scenografia in codice; nessuna copia del pavimento per nascondere un edit fallito. Il runtime aggiunge complessivamente circa5,23MiB di PNG per il set.

Camera fissa,appoggio a87% della texture e pavimento libero nella banda72–100%. `arena.gd` usa le dimensioni della texture effettiva,anche nel dominio; la proiezione e i piedi condividono la trasformazione. I tre sprite approvati restano128px/canvas200×180/root100,170 e il duo conserva due corpi distinti.

Il catalogo `lib/data/battle-maps.json`,copiato deterministicamente in `godot/assets/battle/maps.json`,serve entrambi i renderer. Nel classico tutte le sei zone mostrano il proprio fondale. Il tipo boss arriva da `encounterRewards().isBoss`; Prova usa sempre la propria scena normale. Fallback per un ID sconosciuto nel selettore del sito: Foresta normale; fallback CSS leggibile se un'immagine non viene caricata.

Il cast Godot reale resta limitato agli incontri Ugo/Matteo in Foresta/Napoli. Snapshot vecchi senza scena restano compatibili; metadati presenti ma invalidi sono rifiutati. Le texture sono riutilizzate tra snapshot. Il dominio conserva lo scenario casinò verde esistente,titolo e gesti sprite; al termine o all'esito torna alla scena zona/boss corretta. Nessuna GIF/video o nuova regola.

## Verifiche e limiti

- `validate_stage.py`: undici contratti geometrici senza FAIL/WARN,stato `needs-visual-review`. Ogni overlay e layout è raccolto nei montaggi `preview/*-skill-review.png`,ispezionati anche nella review indipendente.
- Proiezione reale composta a1280×720,844×390,704×238,316×240: **132 bounding box di attori interamente dentro il viewport**,44composizioni. [Dati](preview/compositions.json),quattro montaggi `preview/cast-*.png`.
- Le cinque coppie finali a640×360 superano la località con soglie originali: differenza media dopo blur Foresta2,0093,Napoli2,8006,Torre2,5271,Lungomare2,8319,Trono1,4911; soglia MAE3. I controlli tollerano piccole differenze cromatiche e non certificano identità bit per bit.
- **Restano pubblicati13check FAIL storici e7riepiloghi di regione** dei tentativi iniziali e del primo runtime Napoli. Ogni ID,valore,soglia e file è riportato integralmente in [QA-FINDINGS.md](QA-FINDINGS.md) e [qa-findings.json](qa-findings.json). Le rigenerazioni non hanno sempre migliorato il sorgente: selezionate v1Foresta,v3Napoli,v2Lungomare. Alcuni originali mantengono un FAIL conservativo alla risoluzione sorgente; i PNG effettivamente serviti superano il controllo dopo la riduzione uniforme documentata. Nessuna soglia allargata. Nessun WARN pubblicato.
- Test nuovi osservati RED prima dell'integrazione,poi GREEN. **19testNode**,typecheck,buildNext; suiteGodot shell/regole1043vettori/presentazione/live PASS. Export Web e Integrated Web,parità di undici hash e pacchetto **2a1c4123657fe83e /9file** verificati. Suite npm completa non eseguita: nessun merge.
- Browser: tutte le immagini della galleria caricate nei quattro formati; fixture Godot con contatto,dominio e ripristino Foresta/boss e Napoli; vista classica reale nelle sei zone con fixture livello16 importata via interfaccia su un'origine locale nuova; layout mobile390×844; Arena2D reale Ugo/Matteo Napoli confermata. [Screenshot Napoli](preview/browser-napoli.png),[classico Prova](preview/browser-classic-prova.png),[mobile](preview/browser-classic-mobile.png).
- Console completa non certificata in questo turno; nessun log completo acquisito. Fallback immagine controllato nel codice,scenario404forzato non eseguito nel browser. Dispositivi fisici,FPS,tocco e audio non misurati. Queste prove non costituiscono certificazione delle prestazioni mobili.
- Review indipendente: **0Critical,0Important,0Minor**; Node10,catalogo/hash,diff e tutti i montaggi ispezionati. Browser/export/Godot verificati dall'esecutore principale. Nessun salvataggio personale letto o modificato; solo fixture locale. Nessun merge/push/deploy.

Risultati strutturati in [qa-summary.json](qa-summary.json). I fondali sono statici: non ci sono loop ambientali da certificare.

## Riproduzione

Con Python dotato di numpy/Pillow/scipy e le skill locali installate:

```sh
python tools/godot/package_stage_maps.py --check
python tools/godot/preview_stage_maps.py
node --import tsx --test tests/battle-maps.test.ts tests/godot-battle.test.ts tests/godot-progression.test.ts tests/godot-reference.test.ts tests/godot-web-shell.test.ts tests/godot-web-package.test.ts
npm run typecheck
node --import tsx tools/godot/package_web.mts --check
npm run build
git diff --check
```

I comandi di generazione sono conservati nei prompt/provenienza; i report della skill registrano i parametri di conformazione e validazione. Godot4.7.2 e i template coerenti sono strumenti locali,non dipendenze del server. Dopo la revisione visiva del set: Michele Castaldo,senza avviarlo automaticamente in questo lotto.
