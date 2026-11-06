# Michele Castaldo — base e Super Saiyan 3

Aggiornamento2026-11-06: [Kamehameha collegato a «Il terzo»](il-terzo/README.md), due nuove azioni24frame e FX separato, verificati localmente e in attesa di revisione. Le quantità e il runtime descritti sotto riguardano il bundle iniziale già approvato e pubblicato.

Modelli base/SS3 approvati dall'utente. Generazione reale **host-image_gen**, art_source **host_image**; modello e costo non esposti (`null`). Percorso raster24frame richiesto dall'utente come standard del cast: nessun PixelLab,video o servizio API esterno a pagamento.

11 clip del corpo: idle,attacco,skill,reazione,sconfitta per entrambe le forme; più trasformazione.2clipFX separati: aura e ki blast.24posizioni temporali ciascuno:264corpo+48FX,con guardie condivise ai confini delle azioni. Corpo circa128px,aureola sopra il corpo,canvas200×180,root100,170,palette88colori con i64del cast conservati,alpha binaria. Una sola scala0.8758169934640523 per ogni clip del corpo,nessun ridimensionamento per fotogramma o per sconfitta.

[Anteprima animata](frames24/preview.gif) · [contatti corpo](frames24/body-contact.png) · [contatti FX](frames24/fx-contact.png) · [provenienza e hash](provenance.json) · [tutti i WARN/FAIL verbatim](frames24/qa-findings.json).

Runtime Godot818cc217ce772ffa,solo locale,incontri Michele/Matteo in Foresta/Città. Il sito resta autorevole per statistiche,regole,danni,RNG,premi e salvataggi. La trasformazione conserva i5000ms e bonus preesistenti. Nessun potere nuovo,nessun ampliamento fittizio ai nemici privi di asset. Nei duelli supportati si avvia da sola; errore del renderer mantiene il recupero classico. Il vecchio overlay di trasformazione e l'aura dei ritratti sono esclusi mentre il renderer è attivo.

## QA tecnica e prove visive

- RED→GREEN: supporto Michele,forma trasmessa dal sito e altezza palmo/torso del ki blast.
-476testNode;5suiteGodot(shell,rules1043vettori,presentation,live,michele);typecheck,build e integrità dei9file runtime verificati. Nessun Critical/Important dalla review indipendente; un Minor audio sotto.
- Clip builder:6clipbase/144frame e5SS3/120frame,zero warning,l'intestazione resta `needs-visual-review`. Export Aseprite/GodotSpriteFrames/Sprite3D PASS.
- Browser reale con salvataggio **sintetico preesistente** su127.0.0.1:3199: avvio automatico,un solo Michele senza Cesarini,Matteo avversario,forma base e poi trasformazione naturale a32/155HP,recupero+97HP a129/155,ATT48.14/DIF43.89 invariati rispetto alle regole. Attacco SS3 e recupero provati; il test con azioni modifica soltanto questa fixture locale. Nessun salvataggio reale o produzione modificato.
- Revisore isolato senza salvataggi su127.0.0.1:3198: renderer effettivo con snapshot sintetici,trasformazione/ki/reazione/sconfitta osservabili per frame. Screenshot in `qa/`;1280×900 e319×897. Altezza del blast corretta dopo prova visiva e regressione RED→GREEN.

## Avvisi conservati e limiti

Il rapporto `frames24/qa-findings.json` riporta ogni check WARN/FAIL con id,valore,soglia,file e dettagli originali,senza cambiare le soglie. Non equivale a un'approvazione artistica.

- L'aura originale toccava celle vicine: esclusa dal runtime e conservata come near-miss. L'editv2 ha zero componenti tra celle; `empty_cells` FAIL[[3,5]],threshold[] riguarda l'ultima cella quasi dissolta. `safe_frame` resta WARN. Non sono state eliminate componenti per nascondere tagli.
- I finish segnalano `pixel-reduction`: i disegni nei fogli hanno circa155px di altezza,non8–12volte l'output. Il pixel finish conserva palette/alpha ma non crea dettaglio inesistente. L'auraFX ha anche `canvas-fit` e `rest-height`: è un effetto indipendente,il corpo non è ridotto per farla entrare.
- I controlli delle pose riportano WARN `identity_residual`,`near_duplicates`,`torso_drift`,`seam`. Gli idle sono volutamente contenuti; `seam` segnala anche cambi tra righe del foglio,non soltanto la giunta24→0. Variazioni minori tra disegni rimangono e richiedono revisione dell'utente.
- `identity_head_ratio` FAIL nei quattro set hit/defeat: base-hit0.918–1.0,base-defeat1.0–1.222,SS3-hit0.9–1.06,SS3-defeat0.818–1.0 contro soglia[0.95,1.05]. Il rilevatore usa la fascia superiore del corpo,che cambia con inclinazione,chioma e inginocchiamento. È un limite della misura e una richiesta di controllo visivo,non una prova automatica di anatomia corretta. Contatti e pose finali ispezionati; nessun ridimensionamento per aggirarlo.
- Minor differito: nascondendo la scheda a metà trasformazione,la timeline grafica si ferma ma AudioContext può continuare il suono e terminarlo prima della ripresa. Forma/effetti/regole restano sincronizzati al clock; il motore audio non è modificato in questo lotto.
- L'ambiente Godot sandbox emette l'errore macOS CA di sistema e non può salvare editor_settings fuori workspace; import/export e test producono gli artefatti verificati. Safari/iPhone fisici non certificati.

Revisione visiva conclusa: l'utente approva esplicitamente tutte le animazioni il2026-11-06 e autorizza l'integrazione. I WARN/FAIL e il Minor audio restano documentati; l'approvazione non modifica i risultati dei controlli. Il rilascio pubblico precedente (duo/Matteo/mappe) è separato e già verificato; esito della nuova integrazione nella risposta di rilascio.
