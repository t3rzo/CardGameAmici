# Interfaccia — animazioni, caricamento e ingresso (2026-10-26)

Richiesta: applicare il prompt Impeccable approvato, priorità ANIMAZIONI. Base locale `c713fc6`, checkout isolato nel workspace della chat, branch `work/gacha-motion-home`. Nessun file del checkout Desktop o degli altri worktree modificato. Identità Risonanza e logica di gioco preservate.

## Ingresso e caricamento
- `/` reindirizza a `/hub`; Galleria e dettagli sono su `/gallery`. Collegamenti di ricerca, collezione e menu aggiornati.
- A ogni documento nuovo o ricaricamento, PresentationGate mostra il caricamento e apre `/hub`. Dopo l'avvio mantiene libera la navigazione client, inclusi Indietro/Avanti.
- GameLoading sostituisce solo la vista di attesa di GameProvider: lock, storage, dati e migrazioni invariati. Attesa effettiva, nessuna percentuale/ritardo finto; errore e riprova per route e apertura salvataggio.
- Browser: home iniziale, Galleria, Indietro/Avanti, ricaricamento Galleria → home e avvio della build di produzione verificati.

## Stato integrazione
Lotto visivo da sottoporre alla revisione dell'utente prima del merge come richiesto dall'AGENTS.md vigente nel checkout condiviso. Nessun merge/push/deploy. Vercel resta disabilitato.
