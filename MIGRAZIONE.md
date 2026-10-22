# Migrazione da PHP a Next.js (Vercel)

> **Aggiornamento 2026-10-22 — consolidamento autorizzato dall'utente.** Il gioco attivo è l'app Next.js nella radice, proveniente da `nextjs-migration`. `main` diventa il riferimento condiviso. Lo scheletro in `cardgameamici-nextjs/` delle PR #4 e #5 resta recuperabile dalla storia Git, mantenuta mediante merge: le pagine segnaposto non sostituiscono il gioco completo. I 47 asset e i 2 CSS dello scheletro coincidono con quelli nella radice. La vecchia indicazione di rifare il porting nella sottocartella è superata. Per avvio e pubblicazione usare `README.md`; per lo stato dei task usare `PROGRESS.md` e `ROADMAP.md`.

Porting del gioco esistente in Next.js 15 (App Router) + TypeScript. Nessun backend: il gioco è singleplayer e i salvataggi sono locali al browser. Ora è usata la chiave canonica `cardGame`, con migrazione non distruttiva delle chiavi legacy: dettagli aggiornati in `docs/data-schema.md`.

Le sezioni seguenti descrivono la migrazione storica: non ripetere rimozioni, creazione di branch o applicazione di zip già superati dal codice presente.

## Dove va ogni cosa

| Prima (PHP) | Dopo (Next.js) | Azione |
|---|---|---|
| `index.php` | `app/layout.tsx`, `components/Shell.tsx`, `components/GameProvider.tsx` | sostituire |
| `game/gallery_view.php` | `app/page.tsx`, `components/Gallery.tsx`, `CardDetail.tsx`, `EquipModal.tsx`, `RarityCounter.tsx` | sostituire |
| `game/gacha_view.php` | `app/gacha/page.tsx`, `components/Gacha.tsx` | sostituire |
| `game/battle_view.php` | `app/battle/page.tsx`, `components/Battle.tsx` | sostituire |
| `game/collection_view.php` | `app/collection/page.tsx`, `components/CollectionView.tsx` | sostituire |
| `game/functions.php` | `lib/game/battle.ts` (le funzioni usate), `lib/game/stats.ts` | sostituire |
| `config/cards.php` | `lib/data/cards.ts`, `lib/game/stats.ts`, `lib/game/gacha.ts`, `lib/rarity.ts` | sostituire |
| `config/{equipment,enemies,zones,skills,tasks}.php` | `lib/data/*.ts` | sostituire |
| `assets/css/main.css`, `assets/css/gacha.css` | `app/styles/main.css`, `app/styles/gacha.css` | **spostare senza modifiche** |
| (stili inline di index.php e delle view) | `app/styles/game.css` | nuovo |
| `images/`, `sounds/`, `gif/` | `public/images/`, `public/sounds/`, `public/gif/` | **spostare senza modifiche** |
| `admin.php`, `assets/data/custom_cards.json` | `CUSTOM_CARDS` in `lib/data/cards.ts` | eliminare (vedi sotto) |
| `search.php`, `css/form.css` | nessuno | eliminare |
| `agents.md` | `AGENTS.md` | rinominare (le istruzioni citano `AGENTS.md`) |

Nuovi, dallo zip: `package.json`, `tsconfig.json`, `next.config.mjs`, `.gitignore`, `public/placeholder.svg`, `tests/`.

## Passi

1. `git checkout -b nextjs-migration`
2. Sposta i CSS e gli asset come in tabella (`git mv`).
3. `git rm` di `index.php admin.php search.php config/ game/ css/ assets/data/`.
4. Estrai lo zip nella radice del repo (se hai già un `.gitignore`, unisci le righe).
5. `npm install`, poi `npm run typecheck`, `npm test`, `npm run build`, `npm run dev`.
6. Commit di tutto, compreso `package-lock.json`.
7. Vercel: importa il repo, il framework Next.js viene riconosciuto da solo, nessuna variabile d'ambiente.

## Compatibilità dei dati

Le chiavi sono invariate (`cardGameSave`, `cardGameCollection`, `gachaCurrency`, `equippedItems`, `dailyTasks`, `welcomeBonus`) e così il formato dei valori, quindi i salvataggi esistenti restano leggibili. `localStorage` è per dominio: i dati del vecchio sito non passano al nuovo dominio Vercel.
Le statistiche delle carte sono identiche a quelle del PHP: `crc32` è riscritto in TypeScript e verificato contro valori calcolati a parte con `zlib`.

## Differenze rispetto al PHP

Cose che nel codice vecchio erano rotte e che il porting non poteva ricopiare:

- **Combattimento:** le statistiche si leggono con i nomi giusti (`mentalità`, `velocità`). Prima ogni carta aveva vita 250 e velocità 50, e il nemico non aveva velocità. Ora la vita è `mentalità × 5` e l'ordine dei turni dipende dalla velocità reale.
- **Drop equipaggiamento:** non va più in errore (prima `ALL_EQUIPMENT` era vuoto in battaglia).
- **Equipaggiamento:** gli oggetti hanno `slot` (`weapon|armor|accessory`) al posto di `tipo`, così il modale mostra davvero la lista.
- **Pulsante collezione:** mostra se la carta è già posseduta. Prima un click la cancellava con livello ed equipaggiamento.
- **Script di `index.php`:** non c'è più la doppia dichiarazione di `DAILY_KEY`.
- **Tema:** cicla predefinito, scuro, chiaro (prima non arrivava mai allo scuro).
- **Pannello task:** si apre davvero. `checkDailyTask` (mai chiamata) e la chiave `dailyTask` sono stati tolti.
- **Pagina collezione:** il click porta alla scheda della carta (prima al gacha).
- **Segnaposto immagini:** file locale `public/placeholder.svg` invece di `via.placeholder.com`.
- **x10:** una carta che esce due volte nello stesso x10 conta come duplicata la seconda volta.
- **"Il Trio Tarallo":** la descrizione ora è nel campo `desc` (nel PHP era fuori chiave e non appariva).
- **Estrazione rarità:** confronto `<` al posto di `<=` (nessun effetto pratico).

Tolti perché Vercel non scrive file a runtime: `admin.php` e il salvataggio su `custom_cards.json`. Per aggiungere una carta, inseriscila in `CUSTOM_CARDS` in `lib/data/cards.ts` (stesso schema, senza `stats`, che si generano da sole).

## Problemi noti, volutamente non toccati

Restano come nel codice vecchio, da affrontare con i task della roadmap:

- La carta evocata entra in collezione solo cliccando il pulsante; uscendo prima, Fragment e carta sono persi.
- Le zone non sono bloccate dal livello (né da UI né da logica).
- L'equipaggiamento non influisce sul combattimento; le pozioni droppano ma non c'è un pulsante per usarle.
- Il pool della "Torre del Cazzeggio" cita nomi che non esistono in `enemies` (usa tutti i nemici come ripiego).
- Di tutte le skill funzionano solo Furia e Rigenerazione, le altre scrivono "usato!".
- Livello ed XP delle singole carte non crescono mai; i task giornalieri non si completano mai.
- Nessuna validazione dei dati salvati: un JSON corrotto viene sostituito dal valore predefinito (task 1.3).

## Verifiche fatte e non fatte

Fatto: 21 test su `lib/` (gacha, statistiche, combattimento), ripetuti più volte e stabili; `tsc` in modalità strict su `lib/` e `tests/` senza errori.
Non fatto: `npm install`, `next build` e l'esecuzione nel browser, perché qui non c'è rete. I componenti React sono stati controllati con `tsc` solo contro stub dei tipi di React e Next: la sintassi e i tipi del mio codice risultano coerenti, ma il compilatore vero può trovare altro. Il primo `npm run build` è la verifica che conta.
