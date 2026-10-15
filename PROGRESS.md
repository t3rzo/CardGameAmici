# Memoria di lavoro — Gacha Game

> Registro operativo tra sessioni. Aggiornarlo alla fine di ogni task, anche se non riuscito. Non registrare come fatto ciò che è soltanto pianificato.

## Stato attuale
- **Fase attiva:** Fase 0 aperta (0.3 e 0.4 non verificati) e Fase 1 in corso su richiesta esplicita dell'utente.
- **Task attivo:** 1.4 — Migrazione compatibile dei salvataggi legacy (non iniziato).
- **Ultimo aggiornamento:** 2026-10-14.
- **Aperti dalla Fase 0 (azioni dell'utente):** `npm audit`, prova nel browser (0.3), commit/push e deploy Vercel (0.4).
- **Ultimo commit verificato:** non verificabile (nessun accesso a git).
- **Test eseguiti:** sul repository dell'utente (output incollato in chat, Node 24, Next 15.5.27): `npm install`, `npm run typecheck` pulito, `npm test` 21 su 21, `npm run build` riuscito con 5 rotte. Nessuna esecuzione nel browser.
- **Verifiche nel mio ambiente (non ancora sul repo dell'utente):** 39 test con tsx (21 preesistenti + 18 nuovi su `lib/save.ts` e `lib/storage.ts`), `tsc` strict su `lib/` e `tests/`.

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

#### 2026-10-14 — 0.2 Verifica sul repository reale
- **Esito:** completato.
- **Verifiche eseguite (dall'utente):** `npm install` (30 pacchetti), `npm run typecheck` senza errori con i tipi veri di React e Next, `npm test` 21 su 21, `npm run build` riuscito: `/` e `/battle` dinamiche (leggono `searchParams`), `/collection`, `/gacha` e `/_not-found` statiche.
- **Rischi residui:** `npm install` segnala 2 vulnerabilità (1 moderata, 1 alta) non ancora esaminate; avviso sugli script di installazione di `esbuild` (dipendenza di `tsx`, usata solo per i test). Comportamento nel browser non verificato.

#### 2026-10-14 — 1.2 Contratto dati canonico
- **Esito:** completato. Schema approvato dall'utente (decisioni A, B, C, D) il 2026-10-14. Nessun codice modificato.
- **File creati:** `docs/data-schema.md` (schema `cardGame` versione 1, valori predefiniti, regole di validazione, mappatura legacy → nuovo, priorità nei conflitti, 4 decisioni da approvare).
- **Analisi effettuata:** rilettura di `lib/types.ts`, `GameProvider.tsx` e `lib/storage.ts` per i campi realmente usati; confronto con i formati scritti dal vecchio PHP e da `search.php`.
- **Verifiche eseguite:** nessuna esecuzione (task solo documentale).
- **Rischi residui:** la Fase 0 non è chiusa: se la prova nel browser (0.3) rivela problemi di dati, lo schema potrebbe richiedere ritocchi.

#### 2026-10-14 — 1.3 Caricamento, validazione e salvataggio centralizzati
- **Esito:** completato come modulo isolato. **Non è collegato al gioco**: `GameProvider` usa ancora le 6 chiavi legacy. Il collegamento viene dopo la migrazione (1.4) e nel task 1.6, per non far perdere di vista le partite esistenti.
- **File creati/modificati:** `lib/save.ts` (nuovo: tipi `GameSaveV1`, `defaultSave`, `newGameSave`, `parseSave`, `serializeSave`, riparazione campo per campo); `lib/storage.ts` (aggiunti `SAVE_KEY = 'cardGame'` e `loadGameSave`, con `persist` che rifiuta di scrivere se la sessione non è scrivibile; le funzioni preesistenti sono invariate); `tests/save.test.ts` (nuovo, 18 test); `docs/data-schema.md` (marcato approvato).
- **Comportamento:** assente → predefiniti, nessuna scrittura; JSON illeggibile o non oggetto → copia del testo originale in `cardGame.backup.<ora>` prima di consentire la scrittura, e se la copia fallisce la sessione resta in sola lettura; versione assente o diversa da 1 → sola lettura, dati intatti; storage illeggibile → sola lettura; campo non valido → predefinito solo per quel campo, con segnalazione in `issues`; carte sconosciute e campi di primo livello sconosciuti conservati; chiave `__proto__` nei dati non altera i prototipi.
- **Verifiche eseguite (nel mio ambiente):** 39 test su 39, ripetuti 3 volte; `tsc` strict su `lib/` e `tests/` senza errori; due mutazioni deliberate del codice (controllo del minimo sui numeri tolto; copia di sicurezza tolta) fanno fallire i test, poi codice ripristinato e 39 su 39 di nuovo.
- **Verifiche non eseguite:** `npm test`, `npm run typecheck` e `npm run build` sul repo dell'utente; nessuna prova con un `localStorage` reale.
- **Decisioni prese nel codice (da confermare se non vanno bene):** una voce di collezione non valida viene riparata e non scartata; uno slot di equipaggiamento con valore non valido viene svuotato; gli slot diversi da `weapon`, `armor`, `accessory` non vengono conservati; il bonus di benvenuto non è assegnato da `parseSave` ma da `newGameSave`, da usare solo dopo la migrazione; un salvataggio corrotto riparte da predefiniti senza bonus (i dati vecchi restano nel backup, il ripristino guidato è nel task 1.7).
- **Rischi residui:** il formato è definito ma nessuna schermata lo usa ancora; la migrazione dei vecchi dati (1.4) non esiste, quindi chi ha già una partita deve continuare con le chiavi legacy finché non è fatta.

## Prossima azione esatta
1. L'utente inserisce nel repo i file della consegna 1.3 ed esegue `npm test` (attesi 39 su 39), `npm run typecheck`, `npm run build`.
2. In parallelo (Fase 0): `npm audit` senza `audit fix --force`; poi `npm run dev` e percorre la lista di controllo nel browser (benvenuto 100 Fragment, evocazione, refresh, collezione, scheda carta, combattimento, equipaggiamento), con la console aperta.
3. Se tutto funziona: commit, push del branch `nextjs-migration`, deploy su Vercel.
4. Task 1.4: migrazione delle chiavi legacy verso `cardGame`, ripetibile e senza cancellare le chiavi vecchie, con test su dati parziali, conflitti e migrazione ripetuta.

## Prompt breve da usare a ogni nuova sessione
Leggi `AGENTS.md`, `ROADMAP.md` e `PROGRESS.md`. Verifica sul repository lo stato del task attivo. Lavora esclusivamente sul prossimo task singolo indicato in `PROGRESS.md`, seguendo i criteri di accettazione della roadmap. Riduci il contesto al minimo necessario: ispeziona solo i file pertinenti, non fare refactor fuori ambito e non implementare task futuri. Esegui verifiche mirate e aggiorna `PROGRESS.md` con risultati reali, file modificati, test effettivamente eseguiti, rischi residui e prossimo task. Se il task attivo è già completato, verifica le prove e passa al successivo solo se i criteri sono soddisfatti.
