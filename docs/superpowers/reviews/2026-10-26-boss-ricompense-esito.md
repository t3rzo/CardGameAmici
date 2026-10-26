# Boss e ricompense — esito del lotto locale

Data2026-10-26. Specifica e valori approvati dall'utente con richiesta esplicita di implementare. Basefc84cf1; branch `work/boss-ricompense-chiarezza`, worktree isolato omonimo. Nessuna modifica al checkout Desktop o agli altri worktree.

## Comportamento consegnato
- Boss identificato da zona/nemico canonici; frequenza5% invariata e spiegata, etichetta persistente, cornice e bonus visibili prima di agire.
- Bonus dopo premio base: Foresta25XP/10Fragment, Città60/20, Torre180/60. Totali boss60/142/400XP e18–26/38–54/96–131Fragment; normali XP/Fragment e arrotondamento invariati.
- Drop normale/boss12/30%,18/45%,25/60%; rarità60/25/15%,70/30%,90/10%; oggetto uniforme entro la rarità, massimo uno e nessun fallback fuori fascia. Pozioni30% indipendenti.
- Risultato con base/bonus/totali, pozione sì/no, drop/assenza, rarità/tipo/proprietà/malus, copia nell'inventario e gestione dalla carta. Nessun auto-equipaggiamento; avviso esplicito che i bonus equipaggiati non sono ancora applicati in combattimento.
- Errore di persistenza: messaggio visibile anche nel risultato; gestione dello store conservata, nessuna transazione o migrazione nuova.

## Prove eseguite
- Baseline26/26 battle/card-access; test nuovi scritti prima dell'implementazione. RED per modulo/componente assenti; RED comportamentale per l'avviso di salvataggio nascosto. GREEN dei test reali, nessun confronto del sorgente.
- Mutazione deliberata bonus25→24: test falliti; originale ripristinato prima delle verifiche finali.
- Mirati: `node --import tsx --test tests/battle-rewards-ui.test.ts tests/battle-rewards.test.ts tests/battle.test.ts tests/card-access.test.ts`:46/46 PASS.
- Suite finale: `node --import tsx --test tests/*.test.ts`:274/274 PASS. `npm run typecheck`, `npm run build`, `git diff --check`:PASS. Warning Next preesistente per lockfile in `/Users/afppar017`; nessuna modifica configurazione.
- Detector Impeccable sui tre file UI: nessuna segnalazione. Revisione finale dell'autore, senza revisore indipendente per il divieto di subagenti automatici nelle istruzioni dell'utente; nessun rilievo critico/importante residuo nel perimetro.
- Browser integrato: Foresta+60XP/+18Fragment e seconda copia Pugnale; Città+142XP/+38Fragment con Ascia/malus; Torre+400XP/+96Fragment con CD-ROM/critico. Matteo normale Città+52XP/+12Fragment senza drop e senza bonus boss. Verificati quantità disponibili2/1 e link alla gestione senza scritture.
- Verificati doppio clic, aggiornamento XP senza riavvio del nemico, nuovo incontro ripetibile senza accredito, revoca carta durante risoluzione e verifica dopo scadenza timer, sconfitta/fuga senza premi, quota simulata con avviso nel dialogo.
- A320/375/390px: niente overflow orizzontale di pagina/dialogo, target almeno44px, focus dentro il dialogo e scorrimento verticale con azioni raggiungibili. Verificato anche desktop1280px.

## Evidenza e limiti
Fixture esclusivamente in `/private/tmp/boss-rewards-qa`: Battle, CardDetail, ricompense e store reali; provider/router adattati, RNG deterministico, audio neutralizzato per la verifica. Non una prova E2E Next né su telefono fisico. Storage esclusivamente Map in memoria; nessuna scrittura sui salvataggi reali.

Evidenza temporanea: `/private/tmp/boss-browser-evidence.json`, `/private/tmp/boss-finale-incontro-mobile.png`, `/private/tmp/boss-finale-risultato-mobile.png`, `/private/tmp/boss-citta-desktop.png`. Gli scenari di errore e revoca sono fixture, non modifiche al gioco pubblico.

Limiti conservati: applicazione bonus equipaggiati e progressione XP B16 separate; scritture di vittoria multiple già esistenti non ridisegnate. Bilanciamento numerico iniziale approvato, senza telemetria o prove longitudinali. Lavoro locale in attesa di revisione visiva e integrazione; nessun merge, push o deploy, blocco Git Vercel conservato.
