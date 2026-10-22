# Istruzioni permanenti per l'agente — Gacha Game

## Obiettivo
Migliorare il progetto in modo incrementale, sicuro e verificabile. Non tentare di riscrivere o sistemare tutto il gioco in una sola sessione.

## Prima di iniziare ogni sessione
1. Leggi `AGENTS.md`, `ROADMAP.md` e `PROGRESS.md`.
2. Controlla lo stato attuale del repository e le modifiche già presenti. Non sovrascrivere modifiche dell'utente.
3. Ispeziona solo i file necessari al task corrente. Non fare un audit completo del repository a ogni sessione.
4. Confronta il codice reale con le note in `PROGRESS.md`: le note sono memoria di lavoro, non prova che il codice sia ancora nello stesso stato.
5. Scegli esclusivamente il prossimo task aperto indicato in `PROGRESS.md` e `ROADMAP.md`.

## Regole per consumare meno crediti
- Lavora su **un solo task piccolo per volta**.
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
- Dopo ogni task completato e verificato, creare il commit e pubblicare le modifiche su GitHub; l'utente ha autorizzato commit e push automatici.
- `main` è il ramo canonico di integrazione. Consolidare il lavoro verificato tramite merge che preservino la storia dei collaboratori; non usare force push e non cancellare branch o PR per risolvere divergenze.
- Verificare il deploy Vercel collegato dopo la pubblicazione e aggiornare la produzione quando necessario e accessibile. Non dichiarare online una modifica solo perché il push è riuscito.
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
Il primo blocco di lavoro è rendere affidabile il sistema dati e salvataggi. Il primo task è **solo ricognizione mirata**: verificare come vengono letti e scritti oggi i dati e identificare i punti d'integrazione reali. Non creare subito un nuovo `storage.js` prima di aver controllato struttura, linguaggi, entry point e salvataggi esistenti.

## Formato della risposta finale dell'agente
- **Task:** ...
- **Modifiche:** ...
- **Verifiche:** ... (comandi/test realmente eseguiti)
- **Limiti o rischi rimasti:** ...
- **Memoria aggiornata:** sì/no
- **Prossimo task singolo:** ...
