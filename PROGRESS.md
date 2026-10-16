# Memoria di lavoro — Gacha Game

> Registro operativo tra sessioni. Aggiornarlo alla fine di ogni task, anche se non riuscito. Non registrare come fatto ciò che è soltanto pianificato.

## Stato attuale
- **Codice attivo:** PHP. Il porting Next.js non è nel repository (solo `cardgameamici-nextjs/.gitignore`).
- **Fase attiva:** Fase 0 — Migrazione a Next.js/Vercel.
- **Task attivo:** 0.1 — Porting, riaperto: il codice va recuperato (zip) o rifatto. La 0.2 è bloccata finché non è nel repository.
- **Ultimo aggiornamento:** 2026-10-14.
- **Ultimo commit verificato:** `2c1e8a8` su `main` ("versione nextJS").
- **Test eseguiti:** solo verifiche con `git` e ricerche mirate nel PHP (2026-10-14). Nessun test automatico eseguibile: niente `package.json` nel repository e `php` non installato nell'ambiente dell'agente.

## Decisioni confermate
- Procedere per piccoli task isolati. Priorità: dati e salvataggi, poi gacha, combattimento, progressione, restyling.
- Non iniziare restyling o bilanciamento prima di avere una base dati affidabile.
- Il gioco è un RPG gacha a carte 2D: niente personaggi o combattimenti 3D. I minigiochi in `ROADMAP.md` sono solo proposte.
- Direzione tecnica: Next.js 15 (App Router) + TypeScript, deploy su Vercel. Finché il porting non è nel repository, il PHP resta la versione di riferimento.
- Nel porting nessun backend: stato solo in `localStorage`, chiavi e formato invariati rispetto al PHP.
- Dal 2026-10-14 l'agente lavora su un clone locale con git, rete e Node v24 (senza `php`): le modifiche vanno committate nel repository, non consegnate come zip.
- Evitare modifiche distruttive; mantenere le chiavi legacy finché la migrazione dati non è verificata.
- Statistiche canoniche proposte: `attack`, `health`, `defense`, `speed`. Mappatura usata da `game/battle_view.php`: forza→attacco, mentalità→vita (×5), tecnica→difesa, velocità→velocità.

## Registro degli interventi

Formato da replicare a ogni task:

#### [Data] — [ID e titolo task]
- **Esito:** completato / parziale / bloccato.
- **Analisi effettuata:** ...
- **File modificati:** ...
- **Modifiche effettuate:** ...
- **Verifiche eseguite:** ...
- **Risultati dei test:** ...
- **Rischi o problemi residui:** ...
- **Commit/PR:** ...
- **Prossimo task singolo:** ...

#### 2026-10-12 — 1.1 Ricognizione mirata (sul codice PHP)
- **Esito:** completato con riserve. Nessun codice modificato.
- **Esito sintetico:** stato in `localStorage` con 7 chiavi (`cardGameSave`, `cardGameCollection`, `gachaCurrency`, `equippedItems`, `dailyTask`, `dailyTasks`, `welcomeBonus`); tre scrittori della collezione; chiavi statistiche con e senza accento tra `battle_view.php` e i dati; `DAILY_KEY` dichiarata due volte in `index.php`; modale equipaggiamento sempre vuoto (`tipo` italiano contro `slot` inglese).
- **Nota:** i punti di integrazione indicati allora (`storage.js`, view PHP) sono superati dal porting.

#### 2026-10-13 — 0.1 Porting PHP → Next.js
- **Esito:** parziale. Codice scritto, non compilato né eseguito su un ambiente reale.
- **File creati (nello zip):** `package.json`, `tsconfig.json`, `next.config.mjs`, `.gitignore`, `public/placeholder.svg`, `app/{layout,page}.tsx`, `app/{gacha,battle,collection}/page.tsx`, `app/styles/game.css`, `components/*.tsx` (10), `lib/{assets,fx,rarity,storage,types}.ts`, `lib/data/*.ts` (6), `lib/game/*.ts` (4), `tests/*.test.ts` (3), `MIGRAZIONE.md`.
- **Da spostare senza modifiche:** `assets/css/main.css` e `gacha.css` in `app/styles/`; `images/`, `sounds/`, `gif/` in `public/`.
- **Da eliminare:** `index.php`, `admin.php`, `search.php`, `config/`, `game/`, `css/`, `assets/data/`. Elenco completo e differenze di comportamento in `MIGRAZIONE.md`.
- **Verifiche dichiarate:** `tsx --test` su 3 file di test, 21 test passati; `tsc` strict su `lib/` e `tests/`. Non più riproducibili: i test non sono nel repository.
- **Verifiche non eseguite:** `npm install`, `npm run typecheck`, `npm run build`, avvio nel browser, deploy su Vercel.
- **Fuori ambito, toccato dal porting:** parte di 1.3, parte di 1.5 e la correzione del drop di equipaggiamento. Nessuno di questi task è considerato completato.
- **Rischi residui:** componenti mai compilati con i tipi reali; hydration non provata; versioni di Next e React non installate.
- **Problemi noti non toccati:** elenco in `MIGRAZIONE.md`.

#### 2026-10-14 — Verifica dello stato reale e allineamento dei documenti
- **Esito:** completato (solo documenti). Nessun codice modificato.
- **Analisi effettuata:**
  - Il commit `2c1e8a8` aggiunge solo documenti e `cardgameamici-nextjs/{.gitignore,.DS_Store}`.
  - Nessun file `.ts`/`.tsx`/`package.json` in nessun branch né nella storia.
  - Nessuna copia del porting sul Mac dell'utente: `~/Downloads/CardGameAmici-main.zip` è solo l'archivio di `main`.
  - Tutti i file PHP sono ancora presenti.
  - Riverificati sul PHP: chiavi `localStorage`, `DAILY_KEY` in `index.php:43` e `:235`, `mentalita`/`velocita` senza accento in `battle_view.php` contro `mentalità`/`velocità` in `config/`.
  - Confermato: l'equipaggiamento sta in tre posti (`save.equipped[carta][slot]` in `gallery_view.php`, `equipped: {}` nelle entry della collezione, chiave `equippedItems` usata da `battle_view.php`). Da chiarire in 1.2.
  - Il branch `claude/sad-tereshkova-cffd98` ha 2 commit non uniti (fix combattimento e zone).
- **File modificati:** `ROADMAP.md`, `PROGRESS.md`.
- **Modifiche effettuate:**
  - Risolti i conflitti Git committati (8 blocchi in `ROADMAP.md`, 1 in `PROGRESS.md`, riferiti al commit inesistente `ad70a31`).
  - 0.1 riaperta; `search.php` di nuovo tra i problemi aperti.
  - Aggiunti la direzione del restyling e i minigiochi come proposte future.
- **Verifiche eseguite:** ricerca dei marker di conflitto su tutti i file tracciati; controllo del diff.
- **Rischi o problemi residui:**
  - `agents.md` cita ancora `AGENTS.md` e `storage.js`, e il suo "Ambito attuale" è superato: non modificato perché sono istruzioni permanenti dell'utente.
  - `MIGRAZIONE.md` descrive file non presenti nel repository.
- **Commit/PR:** branch `docs/stato-reale-migrazione` (push in attesa dei permessi sul repository `t3rzo/CardGameAmici`).
- **Prossimo task singolo:** vedi sotto.

## Prossima azione esatta
1. L'utente indica se lo zip del porting del 2026-10-13 esiste ancora.
2. Se esiste: inserirlo nel repository su un branch `nextjs-migration` secondo `MIGRAZIONE.md` ed eseguire la 0.2 (`npm install`, `typecheck`, `test`, `build`, `dev`); l'agente può farlo direttamente.
3. Se è perso: rifare la 0.1 a piccoli passi, da concordare con l'utente prima di iniziare.

## Prompt breve da usare a ogni nuova sessione
Leggi `AGENTS.md`, `ROADMAP.md` e `PROGRESS.md`. Verifica sul repository lo stato del task attivo. Lavora esclusivamente sul prossimo task singolo indicato in `PROGRESS.md`, seguendo i criteri di accettazione della roadmap. Riduci il contesto al minimo necessario: ispeziona solo i file pertinenti, non fare refactor fuori ambito e non implementare task futuri. Esegui verifiche mirate e aggiorna `PROGRESS.md` con risultati reali, file modificati, test effettivamente eseguiti, rischi residui e prossimo task. Se il task attivo è già completato, verifica le prove e passa al successivo solo se i criteri sono soddisfatti.
