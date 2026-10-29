# Antonio Marino Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax.

**Goal:** Implementare le due passive, forma temporanea, aura/suono e descrizioni approvati.
**Architecture:** Helper puri con stato per incontro in lib/game/antonio-passives.ts; Battle gestisce la sequenza3s e riprende una sola continuazione. UI dedicata AntonioReinforcements e pannello esistente. Asset locali, nessuna nuova dipendenza runtime.
**Tech Stack:** TypeScript/React/Next, node:test, CSS/canvas, ElevenLabs solo per generazione asset.
**Spec:** docs/superpowers/specs/2026-10-29-antonio-marino-design.md

## Global Constraints
Nessun salvataggio reale o altra carta modificati. Popolano+15/+30 immediato e solo skill offensive; Rinforzi una volta sotto30%, due turni con Rapidità nel primo; sanguinamento tre turni nemici, ATK-10%, tick5% massimo15. Esito precede trasformazione; doppio KO sconfitta. Timer3s non avanza stato. Solo lavoro locale, revisione grafica prima di pubblicazione.

## Review Focus
- Skill in cooldown e supporto non consumano il ciclo; preview non muta stato.
- Rapidità non dimezza durata, non duplica azioni, scadenza prima risposta nemica.
- Doppio KO da sanguinamento e vittoria riflessa non avviano trasformazioni o premi doppi.
- Fine Rinforzi non cancella sanguinamento; terzo tick ripristina ATK nemico.
- Asset/audio assenti, mute, uscita e movimento ridotto non bloccano timer o salvataggio.

### Task1 — regole e integrazione
Files: nuovo lib/game/antonio-passives.ts, nuovo tests/antonio-passives.test.ts, modifica components/Battle.tsx.
Interfaces: createAntonioPassives(name); antonioStats(base,state,offensive=false); consumePopolano(state); checkCanineActivation(state,hp,enemyHp,maxHp,damageTaken); completeCanineActivation(state); beginAntonioTurn(state)→{state,rapidity}; endAntonioTurn(state); applyCanineBleed(state,playerHp,enemyHp); resolveCanineBleed(state,enemyHp,maxHp)→{state,enemyHp,damage}; canineEnemyAttack(base,state); clearAntonioEffects(state).
- [x] RED helper: ciclo, stats additive, soglia/esiti,3s stateless, due azioni/due turni, sanguinamento e reset.
- [x] Implementare helper minimi, GREEN.
- [x] Integrare Battle: preview, skill immediata, tick prima esito, continuazione unica dopo3s, scadenza turno e reset. Nessuna ricarica extra.

### Task2 — immagine, aura, audio e schede
Files: nuovo components/AntonioReinforcements.tsx, nuovo components/redesign/antonio.css, components/CharacterPassivesPanel.tsx, lib/data/passives.ts, lib/game-sounds.ts, public/images/antonio-rinforzi.jpg, public/audio/antonio-rinforzi.mp3; tests/character-passives.test.ts e tests/antonio-presentation.test.ts; scripts/qa-michele.cjs.
- [x] RED rendering descrizioni/HUD/forma e caricamento cue locale.
- [x] Generare suono originale sound-effects, ottimizzare copia foto senza modificarne il contenuto. Applicare stile esistente, movimento ridotto e cleanup.
- [x] GREEN e browser fixture: soglia, blocco3s,2azioni, scadenza foto,3tick, doppio KO, supporto/cura, nuove schede,320/1280px e zero salvataggi reali.
- [x] Revisione indipendente, unica suite completa/typecheck/build/diff, detector Impeccable; memoria progetto e commit locale con codice/test/documenti.

## Autorizzazione esecutiva
L'utente ha già chiesto «Procedi con l’implementazione completa»: esecuzione nativa in questa sessione senza nuova richiesta di approvazione del piano.

## Esito e decisioni esecutive
- RED helper prima del modulo; RED descrizioni/HUD prima della presentazione; GREEN31test mirati e377suite. Typecheck/build/diff e detector Impeccable PASS.
- Ruling: ki esistente con palette red opzionale, gold resta default con valori originali. Evita duplicazione del canvas e conserva pausa fuori viewport/movimento ridotto. Michele verificato nel browser fino a SSJ3/64HP.
- Ruling: HUD e sanguinamento a tutta larghezza dell'arena su mobile, font16px; cornice decorativa della rarità sospesa solo sulla forma canina, badge/rarità invariati.
- Ruling: nessun cambiamento alle skill attive casuali di Antonio. Popolano opera quando la coppia contiene una offensiva; non garantire Furia senza una nuova decisione dell'utente.
- Revisore indipendente: nessun bug meccanico; copertura dei timer e dell'orchestrazione completata dal parent in browser con store in memoria.
