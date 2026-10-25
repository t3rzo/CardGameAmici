# B5 — Protezione della carta posseduta

Verificato il 2026-10-25, base main `2d786e8`, branch `work/audit-b5-owned-status`.

## Correzione e criteri verificati

`CardDetail.tsx` mostrava un pulsante “✓ Nella Collezione” collegato a `toggleCard`, che cancellava la voce posseduta. Ora mostra uno stato testuale non interattivo; per una carta assente usa l’API esistente `addCards`, che ignora le carte già possedute. CSS limitato al testo di stato. Nessuna modifica a store, formato dei dati, valuta o regole.

| Prova nel browser, store reale con storage in memoria | Risultato |
|---|---|
| Codice precedente: clic sul pulsante per Il Trio Tarallo livello 7, XP 123 | Carta eliminata, una chiamata toggle e una scrittura |
| Codice corretto: clic sullo stato posseduto | Elemento span/status, nessun pulsante; zero chiamate/scritture, salvataggio identico byte per byte |
| Carta inizialmente assente: clic su Aggiungi | Una aggiunta e una scrittura; livello 1/XP 0, valuta e altre carte invariate; nuovo stato non provoca altre azioni |

Le prove usano fixture isolate, senza accesso al localStorage dell’utente. Il controller audio è sostituito nella fixture: la prova riguarda possesso e salvataggio, non l’audio. Screenshot e fixture restano fuori repository.

## Controlli eseguiti

- `node --import tsx --test tests/store.test.ts tests/state.test.ts`: 38/38.
- `npm test`: 200/200; il nuovo test store verifica tre aggiunte ripetute, zero scritture/notifiche, JSON e progressi preservati anche riaprendo lo store. L’API era già sicura prima del fix: la prova prima/dopo del difetto è quella UI.
- `npm run typecheck`, `npm run build`, `git diff --check`: superati. Una sola build; dev fermato prima e ripristinato su 3103. Warning Next sul lockfile esterno preesistente.
- Ricerca nei componenti attivi: nessuna chiamata `game.toggleCard`; wrapper legacy mantenuto per compatibilità.
- `vercel.json` validato: `git.deploymentEnabled` è `false` globale, inclusa produzione da main, secondo la [documentazione ufficiale](https://vercel.com/docs/project-configuration/git-configuration).

## Pubblicazione e limiti

Correzione dell’utente: solo GitHub. Codice, test, memoria e blocco autodeploy viaggiano insieme; dopo il push verificare SHA e stati GitHub senza richiedere deploy/preview o prove sul sito pubblico. Non dichiarare online questo fix. Gli esiti successivi al push si comunicano nella risposta e nel lotto seguente, senza altro push di note.

Nessun recupero di progressi cancellati prima della correzione: servono copie precedenti, se disponibili. Nessuna nuova funzione di rimozione; l’API legacy resta potenzialmente distruttiva ma non è richiamata dalle viste attive. B4 (aggiunte gratuite) resta separato. Prossimo task singolo B1: verifica dell’idempotenza di `finish`.
