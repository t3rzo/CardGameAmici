# Aree avanzate e prova — Implementation Plan

> Esecuzione inline richiesta dall’utente («implementa»), con superpowers:executing-plans e test RED/GREEN. Nessun nuovo passaggio di approvazione.

**Goal:** Due nuove aree con boss2500/5000HP e foto originali, più prova100000HP senza effetti sul salvataggio.
**Architecture:** Cataloghi dati e override esistenti; prova separata dal catalogo di progressione. Stesso motore Battle e stesse passive.
**Tech Stack:** TypeScript, Next.js, React, node:test.
**Spec:** ../specs/2026-10-30-aree-avanzate-design.md

## Vincoli e controlli
Aree iniziali, passive, formato salvataggi e politica premi esistente immutati; nessuna dipendenza/deploy. Verificare URL bloccati sotto livello, boss esclusi dai normali, copia statistiche non mutabile, foto accessibili, prova senza giornaliere/premi/perdite.

## Task1 — Aree e boss
File: lib/data/{enemies,zones}.ts, scripts/balance-report.ts, tests/{advanced-zones,enemy-stats,battle}.test.ts, public/images, docs/NEMICI-COMBATTIMENTO.md e memoria gameplay.
- [x] Test RED di pool, sblocchi12/16, HP, foto, vecchi incontri e simulazioni Ugo.
- [x] Aggiungere due boss e due zone; override800/1200 e1800/2400; foto originali. Riutilizzare premi Torre. Estendere il report offline con passive Ugo e set per nuove zone.
- [x] Test GREEN e mutazioneHP rilevata; aggiornare invarianti di cataloghi ampliati senza indebolire le prove delle aree iniziali.
- [x] Verifica diff e commit di codice/test/memoria insieme.

## Task2 — Prova100000HP
File: lib/data/zones.ts, lib/game/battle.ts, components/Battle.tsx, tests/training-battle.test.ts, memoria gameplay.
- [x] Test RED accesso prova e separazione da nextZone; esiti senza ricompense né penalità.
- [x] Zona prova separata dalla progressione; avversario dedicato e opzione dal selettore. Guardia di finish prima di tutte le mutazioni. Pulsante termina e cambio carta.
- [x] Test GREEN, suite unica sul codice finale, typecheck/build, browser desktop/mobile e nessuna scrittura con fixture in memoria.
- [x] Revisione finale, aggiornamento memoria e commit. Conservare sul ramo locale, nessun merge/push/deploy.

## Registro esecuzione
Task1: complete — e967b9a,39test mirati/typecheck, mutazioneHP rilevata.
Task2: complete — prova separata da ZONES, BATTLE_ZONES per opzioni UI, applyBattleOutcome come confine persistente.
Ruling: funzione esiti centralizzata e5test su store reale in memoria — serve a proteggere premi/giornaliere/XP e preserva l’ordine precedente delle mutazioni normali.
Final review: revisione indipendente, nessun problema importante;447test+typecheck/build/browser finali PASS.
Ruling: lavoro conservato locale nel ramo di lotto — nessuna pubblicazione richiesta in questa sessione e revisione visiva prima dell’integrazione.
