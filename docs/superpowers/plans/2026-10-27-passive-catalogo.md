# Passive leggibili e schede dal banner — Implementation Plan

> Esecuzione diretta con superpowers:executing-plans; stesso worktree isolato e branch work/michele-passive, nessun subagente automatico.

**Goal:** passive strutturate, sempre leggibili nella scheda condivisa, aperta dalla collezione e da ogni personaggio dei rate del banner.
**Architecture:** descrizioni statiche centralizzate e pannello generico; riuso di CardDetail e route gallery?author. Elenco banner consultabile con ricerca e probabilità x1/prime9 x10 derivate dal catalogo. Nessuna nuova pagina o modale duplicata.
**Tech Stack:** React, TypeScript, CSS, node:test già presenti.
**Spec:** sezione seguente, approvata in chat con «Procedi con questa impostazione».

## Specifica approvata
- Titolo Passive, nomi leggibili e tutte le regole visibili; Effetto, Condizioni e Limiti separati, Figtree16px per corpo e20–23px per nomi, palette Risonanza e gerarchia coerente desktop/mobile.
- Stessa scheda completa dal banner e dalla collezione, con statistiche/equipaggiamento conservati. Link consultabili anche per carte non possedute; guardie esistenti su combattimento/equipaggiamento mantenute.
- Solo passive già concordate di Michele; tutti gli altri personaggi mostrano che sono ancora da definire. Nessuna abilità inventata, assegnazione a duo, modifica a schema o regole.
- Banner: «Controlla rate personaggi», elenco completo ricercabile. Percentuali riferite a x1 e prime9 x10, garanzia ultima carta spiegata separatamente; nessuna modifica all'estrazione.

## File e passi
### 1. Descrizioni e presentazione condivisa
- [x] Test RED in tests/character-passives.test.ts per descrizioni tutte separate/visibili,3 passive di Michele, stato di combattimento e placeholder degli altri.
- [x] Creare lib/data/passives.ts, components/CharacterPassivesPanel.tsx e components/redesign/passives.css; rimuovere il vecchio pannello specifico e soli stili obsoleti. Collegare CardDetail/Battle e aggiornare i test esistenti del pannello.
- [x] GREEN mirato e typecheck; nessun cambiamento alla logica del combattimento.
### 2. Elenco banner e collegamenti
- [x] Test RED dei rate normalizzati e di tutti i link a schede complete. Creare helper di sola lettura lib/game/banner-rates.ts e componente components/redesign/BannerCharacters.tsx con CSS dedicato; includerlo nelle evocazioni Risonanza.
- [x] GREEN: link identici alle schede della collezione, percentuali corrette, ricerca/nessun risultato/accessibilità; tutti i personaggi senza passiva definiti come tali.
### 3. Verifica e consegna
- [x] Estendere fixture QA in memoria per banner→scheda e collezione→stessa scheda, testare320/390/1280px, regole senza espansioni, font/contrasto e accessibilità da tastiera.
- [x] Una suite finale, typecheck/build/diff-check, detector Impeccable e autorevisione. Aggiornare PROGRESS e rapporto; commit locale, nessun merge/push/deploy prima di revisione visiva.

## Review Focus
Contenuto distinto da stato live; nessuna passiva ereditata dai duo; schede non possedute consultabili senza attribuire possesso; ricerca vuota e nomi lunghi; nessuna probabilità della decima x10 presentata come x1; mantenere dettagli e oggetti della collezione.

## Ledger e decisioni finali
- Task1 completo: RED per componente assente → GREEN per regole visibili, esclusività e stato live. Nessuna logica di combattimento modificata.
- Task2 completo: RED per helper assente → GREEN per pesi/totali/ripiego e25 collegamenti; ricerca e schede non possedute verificate nel browser.
- Task3 completo:326 test, typecheck/build/diff-check PASS, detector[], browser e memoria aggiornati.
- Ruling: pannello a larghezza piena sotto la scheda con collegamento vicino al nome — la verifica visiva mostrava regole compresse nella colonna laterale; mantiene statistiche/equipaggiamento accessibili e tutte le regole aperte.
- Ruling: riuso dei font già caricati e della route della collezione — nessuna dipendenza, pagina duplicata o assegnazione di passive non approvate.
- Autorevisione diretta, senza subagenti automatici; limite: nessuna revisione indipendente. Nessun merge/push/deploy prima della revisione visiva.
