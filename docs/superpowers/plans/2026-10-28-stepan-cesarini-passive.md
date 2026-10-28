# Stepan e Cesarini Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Rendere giocabili e consultabili le due passive approvate del duo.

**Architecture:** Helper puri in lib/game/stepan-cesarini-passives.ts per attacco/confusione e fine azione. Stato temporaneo in Battle; dati e presentazione nel pannello già usato da banner e collezione.

**Tech Stack:** TypeScript, React, Next.js, node:test; nessuna dipendenza aggiunta.

**Spec:** docs/superpowers/specs/2026-10-28-stepan-cesarini-design.md

## Global Constraints
Solo Stepan e Cesarini; nessun salvataggio modificato. +30% sui primi tre attacchi, autodanno 15% effettivo, cura 20% sotto 50%; floor per tutti i calcoli. Doppio KO sconfitta, cura solo a fine azione e con entrambi vivi. Pubblicazione separata dalla revisione locale.

## Review Focus
- Overkill e danni piccoli: autodanno sul danno effettivo, anche zero.
- Rapidità e skill difensive: contatore solo su colpi offensivi validi.
- Autodanno letale e colpo decisivo: nessuna vittoria anticipata o resurrezione.
- Equipaggiamento e soglia dispari: massimo dello scontro, soglia stretta, floor.
- Nuovo incontro e altra carta: stato nuovo e nessuna eredità del duo.

### Task 1: Logica e collegamento al combattimento
Files: nuovo lib/game/stepan-cesarini-passives.ts; modifica components/Battle.tsx; nuovo tests/stepan-cesarini-passives.test.ts.
Interfaces: createStepanCesariniPassives(name); resolveStepanAttack(state, finalDamage, playerHp, enemyHp) restituisce state/damage/selfDamage/playerHp/enemyHp/empowered; resolveRimpatriata(state, playerHp, enemyHp, maxHp, damageTaken) restituisce state/playerHp/healed/activated/outcome.
- [x] Test RED: tre colpi e quarto normale; Furia/critici; overkill/zero; soglia/dispari; esiti; danni aggregati; immunità altri; reset.
- [x] Implementare helper e chiamarli per attacchi/skill offensive e fine azione nemica o propria; esito prima di risposte/timer/ricompense. Stime danno coerenti.
- [x] Test GREEN mirati.

### Task 2: Descrizioni e presentazione
Files: lib/data/passives.ts; components/CharacterPassivesPanel.tsx; components/redesign/passives.css; tests/character-passives.test.ts; scripts/qa-michele.cjs.
- [x] Test RED render effettivo delle due descrizioni e stato iniziale/concluso/usato; catalogo senza stato live.
- [x] Collegare HUD e pannello condiviso; popup autodanno e recupero con segnali distinti, senza modificare il tema.
- [x] Test GREEN e browser con store in memoria: tre attacchi/Furia, supporto non conta, recupero, doppio KO, nuovo scontro; banner/collezione a desktop e 320px; movimento ridotto.
- [x] Una suite completa, typecheck, build, diff check, detector Impeccable; aggiornare PROGRESS/ROADMAP ed esito con limiti reali. Commit locale unico del lotto; revisione grafica prima di merge/push/deploy.

## Esito e decisioni esecutive
- Logica RED (modulo e descrizioni mancanti) → GREEN; stato live RED → GREEN. 37 test mirati, 360 suite, typecheck/build PASS.
- Revisore indipendente: nessun rilievo concreto; sequenze e timer di Battle verificati nel browser, oltre agli helper.
- Ruling: indicatori su una riga dell'arena estesa a tutte le colonne — a 320px una singola carta offriva solo 114px, troppo pochi per font16px. Desktop due colonne, mobile una, senza nuovo stile o schermata.
- Ruling: recupero applicato immediatamente a fine azione, popup ritardato di250ms soltanto per distinguere l'autodanno dalla cura; nessuna modifica a turni o ricariche.
- Fixture QA: ignora cssRules non accessibili dei font esterni nel controllo movimento ridotto; problema confinato alla fixture, nessun cambio al prodotto.
