# Interfaccia — animazioni, caricamento e ingresso (2026-10-26)

Richiesta: applicare il prompt Impeccable approvato, priorità ANIMAZIONI. Base locale `c713fc6`, checkout isolato nel workspace della chat, branch `work/gacha-motion-home`. Nessun file del checkout Desktop o degli altri worktree modificato. Identità Risonanza e logica di gioco preservate.

## Ingresso e caricamento
- `/` reindirizza a `/hub`; Galleria e dettagli sono su `/gallery`. Collegamenti di ricerca, collezione e menu aggiornati.
- A ogni documento nuovo o ricaricamento, PresentationGate mostra il caricamento e apre `/hub`. Dopo l'avvio mantiene libera la navigazione client, inclusi Indietro/Avanti.
- GameLoading sostituisce solo la vista di attesa di GameProvider: lock, storage, dati e migrazioni invariati. Attesa effettiva, nessuna percentuale/ritardo finto; errore e riprova per route e apertura salvataggio.
- Browser: home iniziale, Galleria, Indietro/Avanti, ricaricamento Galleria → home e avvio della build di produzione verificati.

## Stato integrazione
Lotto visivo da sottoporre alla revisione dell'utente prima del merge come richiesto dall'AGENTS.md vigente nel checkout condiviso. Nessun merge/push/deploy. Vercel resta disabilitato.

## Evocazione e reveal
- Dialog a schermo intero: sigillo, orbite che si raccolgono, passaggio ai risultati. Durata ordinaria 1450 ms, salto immediato e Escape; nessun nuovo addebito nei componenti di presentazione.
- Reveal sigillato → apertura → ritratto, colore e trattamento per rarità; si avvia all'arrivo reale dell'immagine (inclusa cache). Asset rotto: fallback leggibile e risultati sempre accessibili. Riepilogo x10, focus e scorrimento ripristinati; sfondo bloccato mentre il dialog è aperto.
- Laboratorio separato `work/motion-lab`: usa gli stessi componenti, risultati statici in memoria e nessun GameProvider/store. Verificati x1/x10, skip, Escape, avanzamento, 10 risultati, fallback immagine, caricamento/errore/riprova; desktop 1280x800 e mobile 390x844. Overflow mobile corretto e misurato: scrollWidth=clientWidth=368.
