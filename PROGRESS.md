# Memoria di lavoro — Gacha Game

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

## Prompt breve da usare a ogni nuova sessione
Leggi `AGENTS.md`, `ROADMAP.md` e `PROGRESS.md`. Verifica sul repository lo stato del task attivo. Lavora esclusivamente sul prossimo task singolo indicato in `PROGRESS.md`, seguendo i criteri di accettazione della roadmap. Riduci il contesto al minimo necessario: ispeziona solo i file pertinenti, non fare refactor fuori ambito e non implementare task futuri. Esegui verifiche mirate e aggiorna `PROGRESS.md` con risultati reali, file modificati, test effettivamente eseguiti, rischi residui e prossimo task. Se il task attivo è già completato, verifica le prove e passa al successivo solo se i criteri sono soddisfatti.
