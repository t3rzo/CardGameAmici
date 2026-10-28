# Michele e Bruno Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Esecuzione diretta autorizzata dall'utente; worktree esistente riutilizzato.

**Goal:** Due passive esclusive del duo, con regole e indicatori approvati.
**Architecture:** Modulo puro di stato per scontro, integrazione locale in Battle, stesso catalogo/pannello per banner e collezione.
**Tech Stack:** TypeScript, React, node:test; nessuna dipendenza nuova.
**Spec:** docs/superpowers/specs/2026-10-28-michele-bruno-design.md

## Global Constraints
Solo Michele e Bruno; niente salvataggi reali, regole economiche o skill nuove. Nessun merge/push/deploy in questo lotto prima della revisione visiva. Regole e UI autorizzate in chat.

## Review Focus
- Cura una volta per turno, non per azione Rapidità.
- Risposta letale o vittoria per riflesso annullano la cura prima di iniziare il turno.
- Conteggio solo di azioni valide, Furia non conta come attacco normale.
- Scudo usa il bonus già attivato; nessun doppio 20% nelle stime o nel danno.
- Esclusività, reset su retry/cambio carta, pannello leggibile a 320px e zero scritture da consultazione.

### Task 1 — Logica e integrazione
Files: nuovo lib/game/michele-bruno-passives.ts e tests/michele-bruno-passives.test.ts; components/Battle.tsx; lib/data/passives.ts; components/CharacterPassivesPanel.tsx; components/redesign/passives.css; tests/character-passives.test.ts; scripts/qa-michele.cjs.
Interfacce: createMicheleBrunoPassives(name), recordDuoAction(state, 'attack'|'skill'), duoStats(base,state), queueBreeze(state,damageLost,maxHp), consumeBreeze(state,hp,maxHp,enemyHp), clearDuoPassives(state). Stato {normalAttacks,activeSkills,completed,pendingHeal}; null fuori dal duo. Le funzioni restituiscono copie senza mutare gli input.
- [x] Test RED: danno40→10, danno60/max150→12, floor e zero; morte/esito, consumo una sola volta; due skill uguali; ordine inverso, bonus una sola volta; Scudo e stat decimali; null/reset.
- [x] Implementare modulo e hook nei veri ingressi: dopo hit risolto, beginPlayerTurn, dopo attacco/skill riusciti, fine/fuga; usare duoStats ovunque si usa passiveStats.
- [x] Catalogo due regole e pannello stato live + HUD compatto, accessibile, coerente con scheda esistente.
- [x] Test GREEN: node --import tsx --test tests/michele-bruno-passives.test.ts tests/character-passives.test.ts tests/michele-passives.test.ts tests/player-actions.test.ts
- [x] Browser fixture in memoria: cura e compiti, Scudo, Rapidità, retry/esiti, banner/collezione e 320px.
- [x] npm test, npm run typecheck -- --incremental false, npm run build, git diff --check; aggiornare PROGRESS/ROADMAP ed esito; commit locale.


## Esito e scelte tecniche
Task 1: completo. Baseline 15/15; RED modulo assente e descrizioni/stati duo assenti; GREEN mirati 27/27; suite completa 346/346, typecheck e build PASS; diff pulito e Impeccable detect []. Browser in memoria: cura, Rapidità, Scudo, due Furia, cura a HP pieni, morte, riflesso, retry, fuga, banner/collezione e 320px verificati.
Scelta tecnica: 650ms dopo l'impatto nemico rendono visibile il recupero pendente prima dell'inizio del turno; nessuna azione o ricarica aggiuntiva. Non riguarda gli altri personaggi.
Revisione finale diretta, senza delega, come richiesto dal metodo di progetto: formule, hook reali, esiti, reset, esclusività e UI confrontati con la specifica; nessun rilievo bloccante. Pubblicazione in attesa della revisione visiva dell'utente.
