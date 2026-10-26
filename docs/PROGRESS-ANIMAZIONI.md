# Interfaccia — animazioni, caricamento e ingresso (2026-10-26)

Richiesta: applicare il prompt Impeccable approvato, priorità ANIMAZIONI. Base locale `c713fc6`, checkout isolato nel workspace della chat, branch `work/gacha-motion-home`. Nessun file del checkout Desktop o degli altri worktree modificato. Identità Risonanza e logica di gioco preservate.

## Ingresso e caricamento
- `/` reindirizza a `/hub`; Galleria e dettagli sono su `/gallery`. Collegamenti di ricerca, collezione e menu aggiornati.
- A ogni documento nuovo o ricaricamento, PresentationGate mostra il caricamento e apre `/hub`. Dopo l'avvio mantiene libera la navigazione client, inclusi Indietro/Avanti.
- GameLoading sostituisce solo la vista di attesa di GameProvider: lock, storage, dati e migrazioni invariati. Attesa effettiva, nessuna percentuale/ritardo finto; errore e riprova per route e apertura salvataggio.
- Browser: home iniziale, Galleria, Indietro/Avanti, ricaricamento Galleria → home e avvio della build di produzione verificati.

## Stato integrazione
Revisione visiva approvata dall'utente il 2026-10-26 con autorizzazione esplicita a integrare in main e pubblicare soltanto su GitHub. Integrazione --no-ff dei tre commit del lotto sopra main GitHub dde0a22, preservando gli aggiornamenti B4, audio e fallback immagini. Checkout condiviso Desktop lasciato intatto per le modifiche non committate in corso. Vercel resta disabilitato.

## Evocazione e reveal
- Dialog a schermo intero: sigillo, orbite che si raccolgono, passaggio ai risultati. Durata ordinaria 1450 ms, salto immediato e Escape; nessun nuovo addebito nei componenti di presentazione.
- Reveal sigillato → apertura → ritratto, colore e trattamento per rarità; si avvia all'arrivo reale dell'immagine (inclusa cache). Asset rotto: fallback leggibile e risultati sempre accessibili. Riepilogo x10, focus e scorrimento ripristinati; sfondo bloccato mentre il dialog è aperto.
- Laboratorio separato `work/motion-lab`: usa gli stessi componenti, risultati statici in memoria e nessun GameProvider/store. Verificati x1/x10, skip, Escape, avanzamento, 10 risultati, fallback immagine, caricamento/errore/riprova; desktop 1280x800 e mobile 390x844. Overflow mobile corretto e misurato: scrollWidth=clientWidth=368.

## Prestazioni e verifiche finali
- Nessuna nuova dipendenza. Sequenze finite con transform/opacity, blur dello sfondo del reveal rimosso; aure continue in pausa fuori viewport o con scheda nascosta. CSS reduced motion e salto del rituale previsti; preferenza OS non commutata durante QA.
- Baseline gacha/store 37/37 PASS; suite completa `node --import tsx --test tests/*.test.ts`: **223/223 PASS**, `npm run typecheck` PASS, `npm run build` PASS, `git diff --check` PASS. `npm test` ha incontrato il limite sandbox sul socket IPC di tsx; stessa suite eseguita col loader Node senza quel socket.
- Detector Impeccable eseguito una volta sui target: un warning preesistente sul bordo dell'avviso errori in risonanza.css, lasciato fuori scope. Revisione diff eseguita in proprio; nessuna delega secondo le istruzioni del progetto.
- Limiti: nessuna misura su device fisico economico o rete mobile rallentata; nessuna garanzia numerica di FPS/Core Web Vitals. Audio B14 e i suoi asset mancanti rimangono fuori ambito.
- La revisione automatica ha rifiutato una seconda evocazione con addebito locale: ulteriori verifiche concluse nel laboratorio privo di salvataggi. Nessun backup importato e nessun salvataggio del sito pubblicato modificato.
- Verifica integrazione sopra main aggiornato: suite completa **241/241 PASS**, typecheck PASS, build PASS, diff-check PASS. Aggiunti 18 test già presenti negli aggiornamenti GitHub, nessuna modifica alle loro regole. Un solo push del merge; SHA remoto e stati GitHub da controllare dopo il push e riportare nella risposta, senza secondo push documentale.
- Prossimo passo singolo: nuova richiesta mirata dell'utente; nessuna pubblicazione Vercel.

## QA mobile dopo pubblicazione — 2026-10-26
- Nuova richiesta esplicita: controllare il sito online e correggere i problemi di animazioni/caricamento da telefono. Produzione iniziale 9b0aff7, deployment dpl_uyHb7Ga6n8XdXFMuPEuqodwCwGXj READY, alias gachamico.vercel.app verificato; deploy manuale autorizzato nel messaggio precedente, automatici Git ancora disattivati.
- Attesa ritratto riprodotta con asset ritardato di 6 secondi nel laboratorio privo di GameProvider/store: etichetta fuori dal contenitore con overflow:clip e audio già montato. Correzione: stato visibile dentro l'area della carta, audio montato solo quando l'immagine è arrivata o il fallback è pronto. Prova dopo: ready=false, statusWithinArt=true, audioMounted=false; arrivo immagine e riepilogo x10 funzionanti.
- Telefono verticale 390x844: online i pulsanti gacha iniziavano a y=959, sotto il primo schermo. Vetrina compatta solo nella pagina Evocazioni mobile; home e desktop conservati. Controllo con fixture: comandi a y=622–694 al netto della sola barra di test, nessun overflow orizzontale (390=390).
- Telefono orizzontale con barre browser, 667x300: sigillo a y=-31, tagliato e non recuperabile scorrendo. Allineamento sicuro e disposizione a due colonne sotto 420px di altezza: sigillo a y=80, pulsante Salta interamente visibile, scrollHeight=clientHeight=300. Restano skip, Escape e risultati già salvati.
- Verifiche: 241/241 test, typecheck, build e diff-check PASS; detector Impeccable con solo warning preesistente sul bordo dell'avviso errore. QA nel browser con viewport 390x844 e 667x300, caricamento immagine ritardato di 6 secondi, x1/x10 e riepilogo. Nessun test su telefono fisico o misura FPS/3G. Saldo online dell'utente non consumato; fixture locale senza persistenza.
