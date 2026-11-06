# Sprite predefiniti e Michele — Implementation Plan

> Esecuzione Native conservata dalla sessione: superpowers:executing-plans.

**Goal:** pubblicare mappe/cast approvati con avvio automatico e produrre Michele dallo standard condiviso.
**Architecture:** il componente Godot cambia soltanto la propria apertura; l'autorità del combattimento rimane React. Asset Michele separati dal rilascio già approvato.
**Tech Stack:** Next/React, TypeScript, Godot4.7.2, generate2dsprite/host-image_gen.
**Spec:** ../specs/2026-11-05-default-sprites-and-michele.md

## Global Constraints
- Nessuna modifica a salvataggi/regole o cast non pronto; deploy automatici false.
- Rilascio manuale richiesto; non includere modifiche non approvate di altre chat.
- Michele usa 24frame, corpo128/canvas200×180/root100,170 e i due modelli approvati.

## Review Focus
- Avvio automatico e pausa effettiva prima dell'azione: browser.
- StrictMode/remount e risposte vecchie: test lifecycle e browser.
- Errore/timeout e retry: test lifecycle e browser con errore renderer sintetico.
- Incontri senza asset: supporto invariato, regressioni esistenti e browser.
- Rilascio completo corretto: test/build/hash runtime e confronto pubblico.

## Task 1 — Apertura automatica e rilascio
- [x] Aggiungere test RED per lifecycle inizialmente attivo; implementare inizializzazione automatica e rimuovere selettore normale in `components/GodotBattleView.tsx`/`lib/godot-battle.ts`.
- [x] Test mirati, suite, typecheck, build, browser e diff; aggiornare note e commit.
- [x] Integrare main senza toccare Desktop dirty; deploy manuale del progetto esistente; verificare SHA,READY,route e asset.06c0d7e,READY,7route/20asset/13bundle. Necessario secondo push di codice per il bug reale di packaging,documentato.

## Task 2 — Michele
- [x] Generare e far approvare base e SS3 dalla foto e dai riferimenti forniti.
- [x] Preparare master e sequenze24frame coerenti; QA,anteprima e documentazione.264pose corpo+48FX; avvisi e FAIL nel rapporto integrale,non riclassificati.
- [x] Collegare identità/forma/ki alle regole esistenti senza cambiarle; test e browser.476Node,5suiteGodot/1043vettori,typecheck/build; renderer818cc217ce772ffa.
- [x] Revisione visiva dell'utente prima del rilascio di nuove animazioni. Approvazione esplicita delle animazioni base/SS3,trasformazione,aura e ki blast ricevuta il2026-11-06; integrazione autorizzata.

Review indipendente del diff di apertura automatica: nessun rilievo Critical/Important/Minor; verificati lifecycle,pausa,StrictMode e recupero.473test/typecheck/build e browser PASS. File Desktop dirty inventariati e lasciati intatti; integrazione in checkout temporaneo.
