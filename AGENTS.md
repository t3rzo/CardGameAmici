# Istruzioni permanenti per l'agente — Gacha Game

## Obiettivo
Migliorare il progetto in modo incrementale, sicuro e verificabile. Non tentare di riscrivere o sistemare tutto il gioco in una sola sessione.
Metodo vigente adottato dall'utente: [METODO-DI-LAVORO.md](docs/METODO-DI-LAVORO.md). In caso di contrasto prevalgono quel metodo e le richieste successive dell'utente.
Direzione finale dell'utente, 2026-11-14: gioco 2D a turni con attacco normale e SOLO PASSIVE come fonte di varietà, strategia e spettacolo; niente menu di mosse speciali/skill attive, Guardia/Finta o kit combo/counter selezionabili. Le passive si attivano secondo le regole e hanno animazioni/effetti dedicati, senza input a tempo. Preservare le passive approvate di Michele. Il laboratorio combo/counter è superato e non va integrato; Higgsfield Ultra è un'opzione futura per gli asset, non una generazione autorizzata ora. Conversione locale completata per tutti i cinque personaggi con passive: Michele, Michele e Bruno, Stepan e Cesarini, Antonio, Ugo e Cesarini. Compiti richiede tre attacchi, Popolano alterna i bonus sui normali, Ultima è automatica con costo sopravvivibile. Preservare queste regole e gli effetti esistenti; le carte senza passive restano fuori da questo lotto.
La direzione futura comprende multiplayer, compravendita di carte con aste/offerte, scambi tra giocatori, duelli PvP 1v1 a turni e successiva modalità classificata (ranked). Sono obiettivi futuri, non funzionalità già implementate; questa conferma non autorizza a inventarne le regole o avviarne l'implementazione.
Taratura locale2026-11-14 dopo playtest: Brezza40% perdita/cap10%HPmassimi; Stepan primi3colpi+50%, Rimpatriata30%; canini sotto40%HP. Michele/Ugo invariati. Prove e limiti: docs/PASSIVE-BALANCE-PLAYTEST-2026-11-14.md. Non dichiarare il roster PvP bilanciato dalle simulazioni PvE.
Completamento successivo2026-11-14: Michele invariato; Ugo conserva coefficienti/odds/costo/deadline, ma Ultima automatica attende la finestra stimata di2colpi jackpot e non sostituisce un jackpot attivo. HUD e resolver devono usare lo stesso helper. Bilanciamento locale concluso; riferimento docs/PASSIVE-BALANCE-COMPLETE-2026-11-14.md.

## Prima di iniziare ogni sessione
Richiesta vigente2026-11-17: completare gli sprite del cast iniziando da Mario Postongino,nello stile illustrato del duo e Seedance2.5 con illimitate gratuite,integrare nel combattimento e fare deploy. Questo autorizza il rilascio manuale del lotto verificato sul progetto Vercel gachamico esistente e supera il divieto storico per questa consegna; mantenere `git.deploymentEnabled:false`,dominio/team/regole/salvataggi intatti. Ugo/Cesarini resta UNA CARTA con due alleati. Non dichiarare completo il cast dalle sole passive o dai master statici.
Richiesta successiva2026-11-15: approvati merge in main e push del roster25/25, poi completamento sprite e animazioni passive Godot per tutti i personaggi. Superata l'attesa di approvazione del lotto roster; restano stile/pipeline e revisione dei nuovi master prima delle animazioni in docs/SPRITE-STANDARD.md. Normali/passive soltanto, nessun deploy Vercel.
Aggiornamento vigente2026-11-15: utente chiede di completare TUTTI i personaggi, superando il limite storico dei soli cinque kit già definiti. Tutte25carte ora hanno passive esplicite e soli attacchi normali nel ramo work/complete-passive-roster; venti nuovi kit di due passive tramite catalogo/resolver condivisi, coefficienti iniziali e FX procedurali. Non ereditare automaticamente passive dai componenti dei duo e non ripristinare loadout casuali. I cinque kit precedenti, Michele incluso, restano invariati. Prove/stato/limiti correnti: docs/PASSIVE-ROSTER-COMPLETE-2026-11-15.md. Non confondere completamento gameplay con nuovi set sprite dedicati o bilanciamento PvP certificato. GitHub main aggiornato709bc5f per il lotto precedente; questo nuovo lotto resta separato finché verificato e revisionato.

1. Leggi `AGENTS.md`, solo “Stato attuale” e “Prossima azione” di `PROGRESS.md`, e le righe pertinenti di `ROADMAP.md`.
2. Controlla lo stato attuale del repository e le modifiche già presenti. Non sovrascrivere modifiche dell'utente.
3. Ispeziona solo i file necessari al task corrente. Non fare un audit completo del repository a ogni sessione.
4. Confronta il codice reale con le note in `PROGRESS.md`: le note sono memoria di lavoro, non prova che il codice sia ancora nello stesso stato.
5. Scegli il prossimo lotto aperto in memoria, salvo diversa richiesta diretta dell'utente.

## Regole per consumare meno crediti
- Lavora su **un lotto di 1–4 interventi correlati**, un commit per correzione e un solo ciclo di verifica proporzionato al rischio.
- Non ristampare file interi, non riassumere l'intero progetto e non analizzare file non pertinenti.
- Prima di modificare, individua le funzioni e i punti d'ingresso coinvolti con ricerche mirate.
- Preferisci modifiche minime e localizzate; evita refactor opportunistici e cambi estetici.
- Terminologia richiesta dall'utente: usare “salvataggio”, non “partita”, nei messaggi dell'interfaccia e nelle nuove note.
- Non implementare task successivi “già che ci sei”.
- Se mancano informazioni essenziali, fai una sola domanda mirata; altrimenti procedi con l'ipotesi più conservativa e dichiarala.
- Esegui test mirati, non una suite enorme non pertinente.
- Alla fine fornisci un riepilogo breve: file cambiati, comportamento modificato, test eseguiti e risultato.

## Regole di sicurezza
- Non cancellare né sovrascrivere dati di salvataggio senza una migrazione e una strategia di recupero.
- Non rimuovere chiavi legacy finché la migrazione non è implementata e verificata.
- Non cambiare contemporaneamente formato dei dati, logica di combattimento e interfaccia.
- Non inventare nomi di file, funzioni o test: verifica che esistano nel repository.
- Non aggiungere dipendenze senza una necessità dimostrata.
- Non modificare credenziali, configurazioni di deploy o pannelli amministrativi fuori dal task autorizzato.
- Se un task richiede modifiche distruttive, migrazioni irreversibili o decisioni di design non documentate, fermati e chiedi conferma.
- Non dichiarare un test superato se non è stato realmente eseguito.

## Git e pubblicazione — correzione dell’utente del 2026-10-25
- Memoria condivisa nel repository: `AGENTS.md`, `ROADMAP.md`, `PROGRESS.md`.
- Lavorare su `work/<lotto>`; codice, test e memoria nello stesso commit. Prima del merge eseguire una volta test, typecheck e build con gli script realmente disponibili.
- Pubblicare **solo su GitHub**. Nessun deploy Vercel, preview remota o comando di pubblicazione Vercel; questa correzione sostituisce la precedente autorizzazione al deploy automatico.
- Prima di ogni push verificare che `vercel.json` mantenga `git.deploymentEnabled: false` per tutti i branch, incluso `main`. Non riattivarlo senza nuova richiesta dell’utente. Dopo il push controllare lo SHA e gli eventuali stati GitHub, senza dichiarare aggiornato il sito online.
- `main` è il ramo canonico: merge `--no-ff` che preservino la storia, un solo push del lotto verificato, nessun secondo push di sole note. Niente force push né cancellazione di branch/PR dei collaboratori.
- Nuovi lotti visivi Risonanza richiedono revisione dell’utente prima del merge. Modifiche a schema, valuta o regole richiedono il suo via libera. Le correzioni UI conservative dei bug sono autorizzate nel percorso progressivo.
- Non cambiare dominio, progetto, accessi o impostazioni del pannello Vercel. Riferimento storico: `gachamico`, team `GachaCardGameFriends`, `https://gachamico.vercel.app`, repository `t3rzo/CardGameAmici`.
- Se la pubblicazione è bloccata, conservare il lavoro e registrare esattamente cosa resta locale.

## Flusso obbligatorio per ogni task
1. Leggi la memoria e verifica lo stato del codice interessato.
2. Definisci in una frase il risultato atteso e i criteri di accettazione.
3. Elenca i file strettamente necessari.
4. Implementa solo il task corrente.
5. Esegui i controlli disponibili e registra quelli non eseguibili.
6. Controlla il diff per individuare regressioni o modifiche fuori ambito.
7. Aggiorna `PROGRESS.md` e, se cambia l'ordine dei lavori, `ROADMAP.md`.
8. Non segnare un task completato senza criteri di accettazione verificati.

## Ambito attuale
Stato consolidato su `main` (`dda981e`, deploy `dpl_EvVSH5wNqrP9UkGfGJ6Q2xTdU6S2` READY su `https://gachamico.vercel.app`):
- Hub animato (`HubDestinations`), `BattleLobby`, `BattleRewards` ridisegnati (`merge/animated-game-hub`), deep-link/refresh preservati in `PresentationGate`.
- Roster 25/25 con solo attacchi normali e passive automatiche; pozioni usabili in battaglia (`B10`), 10-pull gacha pesato, duplicati convertiti in XP carta (`+25`), curva XP `level * 100` (`B8`), multi-level up (`B16`).
- Arena Godot 2D su tutte le 6 zone (`foresta`, `città`, `torre`, `lungomare`, `trono`, `prova`), fallback `navigator.locks`, pruning automatico backup `localStorage`, security headers e `outputFileTracingRoot` in `next.config.mjs`.
- CI GitHub Actions (`.github/workflows/verify.yml`) + smoke test E2E Playwright (`e2e/`).
- Restano aperti: `B4` (aggiunte libere carte), `B14` (10 MP3 mancanti, gestiti senza 404), ampliamento cast illustrato Godot e copertura E2E estesa.

## Formato della risposta finale dell'agente
- **Task:** ...
- **Modifiche:** ...
- **Verifiche:** ... (comandi/test realmente eseguiti)
- **Limiti o rischi rimasti:** ...
- **Memoria aggiornata:** sì/no
- **Prossimo task singolo:** ...
