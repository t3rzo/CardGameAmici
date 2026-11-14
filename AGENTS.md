# Istruzioni permanenti per l'agente — Gacha Game

## Obiettivo
Migliorare il progetto in modo incrementale, sicuro e verificabile. Non tentare di riscrivere o sistemare tutto il gioco in una sola sessione.
Metodo vigente adottato dall'utente: [METODO-DI-LAVORO.md](docs/METODO-DI-LAVORO.md). In caso di contrasto prevalgono quel metodo e le richieste successive dell'utente.
Direzione confermata il 2026-11-14: mantenere il combattimento a turni originale, con mosse, mosse speciali, abilità e passive. Le precedenti richieste di combattimento in tempo reale o controllo diretto sono ritirate; le animazioni rappresentano le azioni scelte a turno.
La direzione futura comprende multiplayer, compravendita di carte con aste/offerte, scambi tra giocatori, duelli PvP 1v1 a turni e successiva modalità classificata (ranked). Sono obiettivi futuri, non funzionalità già implementate; questa conferma non autorizza a inventarne le regole o avviarne l'implementazione.

## Prima di iniziare ogni sessione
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
B6/Trappola implementata secondo regola approvata: riflesso singolo del 50% del danno finale, per difetto, prossima risposta nemica inclusa quella immediata; ricarica4 invariata, sconfitta se entrambi a zero. 31 test mirati, suite220, typecheck/build e browser superati. B6 concluso, sei effetti attivi; salvataggi e altri effetti invariati. Prossimo task singolo B10/equipaggiamento: verificare e proporre i bonus prima di implementare; pozioni/economia/sblocchi separati. Merge/push del lotto autorizzati, solo GitHub e Vercel disabilitato.

## Formato della risposta finale dell'agente
- **Task:** ...
- **Modifiche:** ...
- **Verifiche:** ... (comandi/test realmente eseguiti)
- **Limiti o rischi rimasti:** ...
- **Memoria aggiornata:** sì/no
- **Prossimo task singolo:** ...
