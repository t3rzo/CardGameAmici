# Ugo e Cesarini Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Esecuzione autorizzata dall'utente insieme al piano; revisione indipendente finale.

**Goal:** Implementare integralmente la carta mitica secondo il riepilogo approvato.
**Architecture:** Stato per incontro e funzioni pure; Battle mantiene le azioni esistenti e orchestra le pause. Canvas pooled e mixer dedicati indipendenti dalla logica, nessuno schema di salvataggio nuovo.
**Tech Stack:** TypeScript, React19, Canvas2D, WebAudio, ElevenLabs CLI; nessuna dipendenza runtime aggiuntiva.
**Spec:** docs/superpowers/specs/2026-10-29-ugo-cesarini-design.md

## Global Constraints
Nessun merge/push/deploy; work/ugo-cesarini-passive nel worktree già isolato. Salvataggi reali intatti. Tempi e percentuali nella specifica vincolanti. Solo Ugo e Cesarini; preservare altri personaggi.
## Review Focus
- Testa letale e scadenza prioritarie alle cure, doppioKO sconfitta.
- Rapidità/supporto:un tiro, aggiornamento accumuli, due azioni=unturno.
- Riapplicazione StrictMode, visibilità e cleanup:nessun timer/reroll/audio fantasma.
- Coppia+dominio e Testa:scadenze indipendenti vs sostituzione esplicita.
- Mute/Safari:resume da gesto, sospensione serializzata, nessun audio ritardato dopo esito.

### Task 1: Motore regole e timeline
Files:lib/game/ugo-cesarini-passives.ts,lib/battle-timeline.ts; tests/ugo-cesarini-passives.test.ts,tests/battle-timeline.test.ts.
Interfaces: createUgoPassives(name);ugoStats(base,state);beginUgoTurn(state,hp,max,enemy,rng);rollUgoDie(state,hp,max,rng);recordUgoHit(state,crit,hp,max,enemy);recoverUgoDamage(state,before,after,max,enemy,source);useUltima(state,hp,max,rng);markUgoAction(state);ugoPhase(state).
- [x] Scrivere e osservare RED per probabilità/soglie/durate/cumuli/KO/visibilità.
- [x] Implementare e verificare GREEN. Nessuna casualità grafica nel modello.
### Task 2: Canvas e audio indipendenti
Files:components/UgoFeverCanvas.tsx,components/redesign/ugo.css,lib/ugo-fx.ts,lib/ugo-audio.ts,public/audio/ugo/*; tests/ugo-fx.test.ts,tests/ugo-audio.test.ts.
Interfaces visuali: evento id/kind/at/duration/face/reels/result/heal/atkGain/luckGain, componente events,phase,charge,luck,turns,getTime,over. Tipi in lib/ugo-fx.ts; eventi millisecondi.
Audio:createUgoAudio con preload/unlock/play(cue,delayMs?)/setMusic(domain|jackpot|null)/cutTail/setVolume/setMuted/dispose. Mixer possiede proprio contesto e visibilità.
- [x] Pool/timeline/mixer verificati con test comportamentali RED/GREEN.
- [x] Asset originali ElevenLabs, zero credenziali in output o commit; musica150BPM2mix, suoni richiesti.
### Task 3: Integrazione e schede
Files:components/Battle.tsx,components/UgoPassivesHUD.tsx,lib/data/passives.ts,scripts/qa-michele.cjs;tests/ugo-presentation.test.ts.
- [x] Collegare tutte funzioni alle azioni e lifecycle, preservando altri personaggi.
- [x] Aggiungere HUD e Ultima con requisiti/costo e descrizioni complete banner/collezione.
- [x] QA reale in memoria su sequenze determinate,320/1280px,mute,reducedmotion,visibilità.
### Task 4: Verifica e revisione
- [x] Test mirati,suite finale,typecheck,build,diffcheck,detectorImpeccable.
- [x] Revisione indipendente e correzioni necessarie,poi aggiornare PROGRESS/ROADMAP ed esito.
- [x] Commit locale del lotto; nessuna integrazione remota prima revisione grafica utente.
