# Istruzioni permanenti per l'agente — Gacha Game

## Obiettivo
Migliorare il progetto in modo incrementale, sicuro e verificabile. Non tentare di riscrivere o sistemare tutto il gioco in una sola sessione.
Metodo vigente adottato dall'utente: [METODO-DI-LAVORO.md](docs/METODO-DI-LAVORO.md). In caso di contrasto prevalgono quel metodo e le richieste successive dell'utente.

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

## Git e pubblicazione — istruzione dell'utente del 2026-10-22
- Usare questi file Markdown nel repository come memoria condivisa: `AGENTS.md`, `ROADMAP.md`, `PROGRESS.md`.
- Lavora su `work/<lotto>`; commit di codice e memoria insieme, push solo del branch. Prima del merge esegui una volta test, typecheck e build (gli script consigliati dal metodo vanno prima verificati nel repository).
- I nuovi lotti Risonanza richiedono revisione visiva prima di merge e deploy. I lotti fino a `48c5980` e il successivo lotto rarità/rivelazione `6ba3ee3`, incluso l’audio alla scoperta richiesto dall’utente, sono stati approvati per integrazione e pubblicazione il 2026-10-24. Non avviare preview remote di nuovi lotti prima della revisione.
- Se `work/*` non è escluso dai deploy, conserva il commit locale: il metodo richiede autorizzazione esplicita per cambiare la configurazione Vercel. Nessun secondo push di sole note dopo il deploy.
- `main` è il ramo canonico di integrazione. Consolidare il lavoro verificato tramite merge che preservino la storia dei collaboratori; non usare force push e non cancellare branch o PR per risolvere divergenze.
- Dopo un merge autorizzato e il push a `main`, verifica una volta Vercel quando Ready e il sito online. Non dichiarare online una modifica solo perché il push è riuscito.
- Progetto Vercel di riferimento: `gachamico`, team `GachaCardGameFriends`, dominio `https://gachamico.vercel.app`, repository `t3rzo/CardGameAmici`, produzione da `main` nella radice. Il collegamento GitHub e il deploy automatico sono stati autorizzati esplicitamente dall'utente il 2026-10-22; non cambiare dominio, progetto o ambito di accesso senza nuova autorizzazione.
- Se accessi, conflitti o controlli impediscono pubblicazione o deploy, conservare il lavoro e registrare esattamente ciò che è stato pubblicato e ciò che resta bloccato.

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
Richiesta diretta: nomi/foto di Mario Postongino, Matteo Iazzetta e Cesarini Shadow assegnati dagli allegati dell’utente, senza cambiare valori di combattimento o salvataggi. Verificati con 191 test, typecheck/build e browser; pubblicazione secondo autorizzazione permanente con memoria nello stesso push. Dopo il rilascio, prossimo task singolo A5: misurazione mirata delle prestazioni del dettaglio. B7/Torre resta separato.

## Formato della risposta finale dell'agente
- **Task:** ...
- **Modifiche:** ...
- **Verifiche:** ... (comandi/test realmente eseguiti)
- **Limiti o rischi rimasti:** ...
- **Memoria aggiornata:** sì/no
- **Prossimo task singolo:** ...
