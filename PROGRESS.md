# Memoria di lavoro — Gacha Game

<<<<<<< HEAD
> Questo file è il registro operativo tra sessioni. Aggiornarlo alla fine di ogni task, anche se il task non è riuscito. Non registrare come fatto ciò che è soltanto pianificato.

## Stato attuale
- **Fase attiva:** Fase 1 — Stabilizzazione dati e salvataggi.
- **Task attivo:** 1.1 — Ricognizione mirata del sistema attuale.
- **Stato task:** Da verificare sul repository.
- **Ultimo aggiornamento:** 2026-10-12 (data di creazione di questo documento; aggiornare dopo il primo intervento effettivo).
- **Ultimo commit verificato:** da compilare.
- **Test eseguiti:** nessuno registrato in questo documento.

## Contesto noto dalle note iniziali
Le seguenti sono ipotesi/criticità segnalate in una precedente analisi e devono essere verificate sul codice attuale:
- Possibile uso di chiavi separate: `cardGameSave`, `cardGameCollection`, `gachaCurrency`, `equippedItems`, `dailyTask`, `dailyTasks`, `welcomeBonus`.
- Possibili incoerenze tra statistiche con accenti e chiavi ASCII.
- Possibile differenza tra `save.equipped` e `equippedItems`.
- Possibile gestione incompleta di JSON corrotto, migrazioni, duplicati, task giornalieri e progressione zone.
- Possibile presenza di una vecchia applicazione `search.php`.

Non assumere che questi problemi siano ancora presenti senza controllare i file.

## Decisioni confermate
- Procedere per piccoli task isolati.
- Priorità iniziale: dati e salvataggi.
- Non iniziare restyling o bilanciamento prima di avere una base dati affidabile.
- Evitare modifiche distruttive e mantenere compatibilità finché la migrazione non è verificata.
- Le statistiche canoniche proposte nelle note sono `attack`, `health`, `defense`, `speed`, ma la mappatura semantica delle statistiche legacy deve essere verificata prima di applicarla.

## Registro degli interventi
### Nessun intervento tecnico ancora verificato
Non sono ancora documentati commit, file modificati o test superati. Il primo agente che esegue il task 1.1 deve compilare la sezione qui sotto.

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

## Prossima azione esatta
Eseguire soltanto il task 1.1 di `ROADMAP.md`: ricognizione mirata dei punti di lettura/scrittura dei dati e delle statistiche. Non creare ancora un nuovo sistema di storage e non modificare il codice durante questa prima ricognizione.
=======
> Registro operativo tra sessioni. Aggiornarlo alla fine di ogni task, anche se non riuscito. Non registrare come fatto ciò che è soltanto pianificato.

## Stato attuale
- **Fase attiva:** Fase 0 — Migrazione a Next.js/Vercel (porting scritto, build non ancora verificata).
- **Task attivo:** 0.2 — Verifica sul repository reale (azione dell'utente).
- **Ultimo aggiornamento:** 2026-10-13.
- **Ultimo commit verificato:** non verificabile (nessun accesso a git).
- **Test eseguiti:** 21 test su `lib/` (tsx) e `tsc` strict su `lib/` e `tests/`. Nessun `npm install`, nessun `next build`, nessuna esecuzione nel browser.

## Decisioni confermate
- Procedere per piccoli task isolati. Priorità: dati e salvataggi, poi gacha, combattimento, progressione, restyling.
- Il progetto gira su Next.js 15 (App Router) + TypeScript, con deploy su Vercel. Il codice PHP è la versione precedente, sostituita dal porting.
- Nessun backend: stato solo in `localStorage`, chiavi e formato invariati rispetto al PHP.
- I file prodotti vengono consegnati come zip e inseriti dall'utente in blocco; io non ho accesso a git né alla rete.
- Evitare modifiche distruttive; mantenere le chiavi legacy finché la migrazione dati non è verificata.

## Registro degli interventi

#### 2026-10-12 — 1.1 Ricognizione mirata (sul codice PHP)
- **Esito:** completato con riserve. Nessun codice modificato.
- **Esito sintetico:** stato in `localStorage` con 7 chiavi (`cardGameSave`, `cardGameCollection`, `gachaCurrency`, `equippedItems`, `dailyTask`, `dailyTasks`, `welcomeBonus`); tre scrittori della collezione; chiavi statistiche con e senza accento tra `battle_view.php` e i dati; `DAILY_KEY` dichiarata due volte in `index.php`; modale equipaggiamento sempre vuoto (`tipo` italiano contro `slot` inglese).
- **Nota:** i punti di integrazione indicati allora (`storage.js`, view PHP) sono superati dal porting.

#### 2026-10-13 — 0.1 Porting PHP → Next.js
- **Esito:** parziale. Codice scritto, non compilato né eseguito su un ambiente reale.
- **File creati:** `package.json`, `tsconfig.json`, `next.config.mjs`, `.gitignore`, `public/placeholder.svg`, `app/{layout,page}.tsx`, `app/{gacha,battle,collection}/page.tsx`, `app/styles/game.css`, `components/*.tsx` (10), `lib/{assets,fx,rarity,storage,types}.ts`, `lib/data/*.ts` (6), `lib/game/*.ts` (4), `tests/*.test.ts` (3), `MIGRAZIONE.md`.
- **Da spostare senza modifiche:** `assets/css/main.css` e `gacha.css` in `app/styles/`; `images/`, `sounds/`, `gif/` in `public/`.
- **Da eliminare:** `index.php`, `admin.php`, `search.php`, `config/`, `game/`, `css/`, `assets/data/`. Elenco completo e differenze di comportamento in `MIGRAZIONE.md`.
- **Verifiche eseguite:** `tsx --test` su 3 file di test, 21 test passati, ripetuti 5 volte dopo aver corretto un test instabile (nel test, non nel codice). Le statistiche delle carte coincidono con valori calcolati a parte con `zlib.crc32` applicando le formule di `cards.php`. `tsc` strict su `lib/` e `tests/` senza errori. I componenti sono stati controllati con `tsc` solo contro stub dei tipi di React e Next.
- **Verifiche non eseguite:** `npm install`, `npm run typecheck`, `npm run build`, avvio nel browser, deploy su Vercel.
- **Fuori ambito del task, toccato dal porting:** parte di 1.3 (la lettura da `localStorage` ha un fallback su JSON malformato in `lib/storage.ts`, ma senza validazione dello schema), parte di 1.5 (il combattimento legge le statistiche con le chiavi giuste, nessuna normalizzazione dei nomi) e la correzione del drop di equipaggiamento. Nessuno di questi task è considerato completato.
- **Rischi residui:** i componenti non sono mai stati compilati con i tipi reali; l'hydration (scelta del nemico, lettura di `localStorage`) è gestita via effetti ma non provata; Next 15 e React 19 sono versioni dedotte da `^`, non installate qui.
- **Problemi noti non toccati:** elenco in `MIGRAZIONE.md`.

## Prossima azione esatta
1. L'utente applica `MIGRAZIONE.md` ed esegue `npm install`, `npm run typecheck`, `npm test`, `npm run build`, `npm run dev`.
2. L'utente riporta l'output degli errori (se ci sono) o conferma che gira.
3. Solo dopo, task 1.2 di `ROADMAP.md` sul codice Next.js: schema canonico e mappatura vecchio → nuovo.
>>>>>>> ad70a31 (versione nextJS)

## Prompt breve da usare a ogni nuova sessione
Leggi `AGENTS.md`, `ROADMAP.md` e `PROGRESS.md`. Verifica sul repository lo stato del task attivo. Lavora esclusivamente sul prossimo task singolo indicato in `PROGRESS.md`, seguendo i criteri di accettazione della roadmap. Riduci il contesto al minimo necessario: ispeziona solo i file pertinenti, non fare refactor fuori ambito e non implementare task futuri. Esegui verifiche mirate e aggiorna `PROGRESS.md` con risultati reali, file modificati, test effettivamente eseguiti, rischi residui e prossimo task. Se il task attivo è già completato, verifica le prove e passa al successivo solo se i criteri sono soddisfatti.
