# Themed Battle Stages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Sei fondali normali e cinque boss generati, integrati e verificati localmente con il cast approvato.

**Architecture:** Catalogo unico di presentazione per zona e boss, PNG condivisi nel sito e nell'export Godot. Trasformazione del pavimento basata sulle dimensioni effettive. Autorità del combattimento nel sito invariata.

**Tech Stack:** generate2dmap, host image_gen, Pillow/numpy, TypeScript/React, Godot4.7.2.

**Spec:** `docs/superpowers/specs/2026-11-05-stage-maps-design.md`, approvato dall'utente con istruzione esplicita «procedi con produzione e verifiche». Esecuzione Native nella chat corrente; nessun ulteriore checkpoint intermedio richiesto.

## Global Constraints

- Sei ambientazioni più cinque varianti boss; nessun sottolivello o nuovo sprite.
- Runtime640×360, camera fissa16:9, pavimento libero0.72..1 e appoggio0.87; nearest, nessuna deformazione indipendente degli assi.
- Cast approvato128px,canvas200×180,root100,170 invariato; due attori per il duo.
- Nessun PixelLab,video/API esterna a pagamento,regola/salvataggio o deploy.
- Dominio casinò esistente conservato; ripristino corretto del fondale zona/boss.

## Review Focus

- Variante boss applicata ai normali per inferenza da HP: usare il booleano del reward resolver e testare entrambe le scelte.
- Dominio o esito ripristina la foresta sbagliata: testare Napoli e Foresta/boss attraverso i cambi di fase.
- Snapshot vecchio o scena malformata: fallback per campo assente,rifiuto del campo presente invalido,test di sessione invariati.
- Ritaglio ultrawide/piccolo nasconde il pavimento o il duo: test/composizione con tre attori a1280×720,844×390,704×238,316×240.
- Un fondale mancante blocca UI o bundle: verificare copertura dei sei ID,undici file e fallback browser; export/package-check.

---

### Task 1: Art e contratti delle undici scene

**Files:** creare `art/stage-maps/{plan.json,doctor.json,prompts,raw,stages,qa,preview}`; PNG finali in `public/images/battle-maps/` e `godot/assets/battle/maps/`. Strumento dati/packaging in `tools/godot/package_stage_maps.py` se necessario.

**Interfaces:** `plan.json` descrive chiavi ASCII `foresta,citta,torre,lungomare,trono,prova`; il catalogo espone ID pubblico `città`. Ogni scena ha `id`, `zoneId`, `variant`, `source`, `runtime`, `sourceSize`, `groundV=0.87`, provenance e SHA256.

- [x] Registrare capability check,piano geometrico e guide `scene_layout_guide.py` prima dell'art.
- [x] Generare sei basi con guida e stile del cast; conservare prompt esatti e originali. Ispezionare ciascuna immagine.
- [x] Generare cinque varianti dalle basi. Conformare uniformemente,finalizzare640×360 e documentare trasformazioni/palette. Controllare terreno e località con report onesti.
- [x] Eseguire `validate_stage.py` per ogni contratto,leggere overlay/layout; comporre il cast con trasformazione reale in quattro viewport e una galleria comparativa. Registrare WARN/FAIL e stato needs-visual-review.

### Task 2: Catalogo e vista classica

**Files:** creare `lib/battle-maps.ts`, `tests/battle-maps.test.ts`; modificare `components/Battle.tsx`, `components/redesign/combat.css` e override pertinenti.

**Interfaces:** `getBattleMap(zoneId:string,isBoss:boolean): {id:string;src:string;godotTexture:string}`; catalogo immutabile,foresta normale per ID sconosciuto,prova sempre normale. Il chiamante passa `encounterRewards(zone,enemy).isBoss`.

- [x] Test RED copertura esatta di `BATTLE_ZONES`,cinque boss,prova senza boss,percorsi/file validi,scelta normale/boss e fallback sconosciuto. Eseguire `node --import tsx --test tests/battle-maps.test.ts` e osservare FAIL.
- [x] Implementare catalogo e sostituire la sola decorazione di `ArenaScenery`; immagine dietro UI con contrasto/fallback,nessun cambiamento ai comandi.
- [x] GREEN degli stessi test e typecheck; verificare due stati della variante per ogni zona.

### Task 3: Metadati di scena e proiezione Godot

**Files:** `lib/godot-battle.ts`, `components/Battle.tsx`, `godot/live/main.gd`, `godot/battle/arena.gd`, `godot/battle/battle_scene.gd`, `godot/assets/battle/manifest.json`, `tests/godot-battle.test.ts`, `godot/tests/test_live.gd`, `godot/tests/test_presentation.gd`.

**Interfaces:** `LiveBattleInput.scene?: {zoneId:string;isBoss:boolean}` propagato da `selectGodotSnapshot`; campo assente compatibile con Foresta normale. Presente: ID noto e booleano obbligatori. `arena` sceglie texture con cache per scena/fase e proietta dalla texture effettiva. Mantenere `supportsGodotBattle` invariato.

- [x] Test RED metadati snapshot,invalidi/assenti e layout su dimensioni nuove. Testare Napoli normale,Foresta boss,dominio/rest/esito e conservazione degli attori.
- [x] Implementare sola presentazione e cache; il prototipo usa la zona del proprio incontro e boss Matteo. Dominio riusa l'atlante casinò esistente.
- [x] GREEN test Node pertinenti e suite Godot; nessuna modifica al resolver o al catalogo nemici.

### Task 4: Export, browser e consegna

**Files:** export versionato `public/battle-2d/`, `art/stage-maps/README.md`, `qa-summary.json`, anteprimaHTML/contatti; `PROGRESS.md`, `ROADMAP.md`.

- [x] Export Web e Integrated Web con tool/template già disponibili; `node --import tsx tools/godot/package_web.mts` e `--check`,test Node pertinenti,typecheck,build,`git diff --check`.
- [x] Browser con fixture sintetiche: galleria undici casi,quattro aspetti,viste classiche,tasti/errori immagine,Godot Foresta/boss e Napoli normale,attacco/dominio/ritorno. Nessun salvataggio reale.
- [x] Review indipendente finale dell'integrazione,correggere problemi materiali,rieseguire soltanto i controlli interessati.
- [x] Registrare risultati e limiti reali,mostrare il set completo,aggiornare note e preparare il commit locale del lotto. Nessuna pubblicazione o avvio automatico di Michele.

Self-review: i quattro task coprono tutte le sezioni del design; nomi/interfacce coerenti. Nessuna navigazione/esplorazione introdotta. I controlli numerici non sostituiscono la revisione artistica.

Esito: quattro task tecnici verificati; galleria pronta per accettazione artistica dell’utente. Review indipendente senza rilievi. Evidenza dettagliata in art/stage-maps/README.md e qa-summary.json.
