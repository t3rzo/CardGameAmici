# Metodo di lavoro su CardGameAmici (versione a basso consumo)

Obiettivo: stessa sicurezza sui dati, molto meno costo. Il costo di una sessione viene da quattro cose: **quanto si legge**, **quanti comandi si lanciano**, **quanti deploy partono**, **quanto si scrive nelle risposte**. Le regole qui sotto agiscono su queste quattro. Le protezioni sui dati (sezione 7) non si ottimizzano.

> **Correzione vincolante dell’utente, 2026-10-25:** pubblicare solo su GitHub, senza deploy o preview Vercel. Le indicazioni precedenti sul deploy sono sostituite dalla sezione 4.

## 0. Avvio di sessione (incollabile)

> Leggi `AGENTS.md` e solo le sezioni "Stato attuale" e "Prossima azione" di `PROGRESS.md`. Prendi il prossimo lotto (1-4 correzioni correlate). Per ogni ID leggi solo la sua riga in `docs/AUDIT-BUG.md` e verifica con una ricerca mirata che il difetto esista ancora. Lavora su un branch `work/<lotto>`, un commit per correzione, verifica proporzionata (sezione 3), pubblicazione solo GitHub secondo la sezione 4. Unisci in `main` solo a lotto verificato e con il mio via libera se tocca dati, valuta o regole. Riepilogo finale in 8 righe.

## 1. Lotti invece di un task alla volta

- Un **lotto** è fatto di 1-4 correzioni correlate (stessi file o stessa area). Un solo ciclo di verifica, un solo push su GitHub, nessun deploy.
- **Un commit per correzione**, così la storia resta pulita e si può annullare una singola correzione.
- **Non accorpare** quando il lotto cambia il formato dei dati o la migrazione, cambia regole di gioco ancora da approvare, oppure due correzioni toccano lo stesso codice con effetti difficili da separare. In quei casi un task per volta, come prima.
- Ordine dei lotti: prima i difetti che perdono o duplicano dati e valuta (B1, B2, B3), poi audio, poi bilanciamento.
- Prima di correggere, verificare che il difetto esista ancora: una ricerca o una lettura mirata, non un nuovo audit. Un audit è una segnalazione, non una prova: il codice può essere cambiato.

## 2. Memoria compatta (si legge a ogni sessione, quindi va tenuta piccola)

| File | Regola |
|---|---|
| `AGENTS.md` | Al massimo ~60 righe: regole permanenti, niente storia. |
| `PROGRESS.md` | Al massimo ~150 righe: "Stato attuale", "Prossima azione" e le ultime 3 voci. Le voci più vecchie si spostano in `docs/progress-archivio.md`, che **non si legge** salvo necessità. |
| Voce di task | Al massimo 8 righe: problema e causa, file, comportamento, verifiche eseguite e risultato, non eseguite, limiti, prossimo passo. |
| `docs/AUDIT-BUG.md` | Si legge per riga (`grep` dell'ID), mai per intero. Gli ID chiusi si segnano ✓ in una riga. |
| `ROADMAP.md` | Si aggiorna solo quando cambia l'ordine o lo stato di un'attività, non a ogni correzione. |

Perché conta: un `PROGRESS.md` di 30 KB letto per intero a ogni sessione costa più di molti comandi. Archiviare è il risparmio singolo più grande.

## 3. Verifica proporzionata

| Tipo di modifica | Controllo |
|---|---|
| Logica pura (regole, dati, salvataggio) | Test mirato del file + `typecheck`. Un test deve **fallire sul codice vecchio** e passare sul nuovo. |
| Dati, valuta, salvataggi, migrazioni | Come sopra, più rottura deliberata del codice per vedere che i test reagiscano. Solo qui. |
| Componenti e interfaccia | `typecheck` per ogni correzione; **una sola passata nel browser per lotto** con checklist. |
| Solo documentazione o nomi di file | Nessun test; `git diff` per controllare cosa cambia. |
| Prima del merge su `main` | `npm test`, `npm run typecheck`, `npm run build`, **una volta per lotto**, riusando i controlli già eseguiti sul codice finale. |

Regole di economia:
- La suite si esegue **una volta**. Tre volte solo se c'è un sospetto concreto di test instabile.
- La build si esegue prima del merge, non a ogni correzione.
- I risultati si riportano come righe di esito (`tail`, conteggio di test passati), non come log interi.
- Gli script `verify`/`verify:full` non sono presenti: usare quelli verificati sopra, senza aggiungere dipendenze o script per questo motivo.

## 4. GitHub soltanto, nessun deploy Vercel

1. Lavorare su `work/<lotto>`. Prima di pubblicare, `vercel.json` deve contenere `"git": { "deploymentEnabled": false }`: blocca i deploy automatici Git su tutti i branch, incluso `main`. Riferimento: [documentazione ufficiale](https://vercel.com/docs/project-configuration/git-configuration).
2. Conservare il blocco nel commit pubblicato. Non usare Ignored Build Step come sostituto e non avviare CLI, preview o deploy Vercel manuali. Non cambiare configurazioni dal pannello.
3. A lotto verificato e autorizzato: merge `--no-ff` in `main`, un solo push su GitHub. Nessun force push né cancellazione del lavoro dei collaboratori.
4. Codice, test e memoria viaggiano insieme. Dopo il push verificare lo SHA remoto e controllare una volta gli stati GitHub per rilevare eventuali deploy inattesi. Esiti post-push nella risposta e nel prossimo lotto; nessun secondo push documentale.
5. Il sito pubblico resta alla versione precedente: un push GitHub non equivale a una pubblicazione online.

Provare in locale, fermando il server di sviluppo prima della build e ripristinandolo dopo. Le prove che eliminano carte o assegnano premi usano fixture in memoria, senza modificare i salvataggi dell’utente. Un eventuale ripristino del codice passa da `git revert`; i deploy restano vietati fino a nuova richiesta.

## 5. Quando usare il livello di ragionamento alto

Dipende da cosa permette lo strumento; il principio è usare il massimo dove un errore costa caro.

| Livello alto | Livello medio o basso |
|---|---|
| Formati dei dati e migrazioni | Rinominare, spostare, aggiornare test meccanici |
| Difetti su valuta, inventario, salvataggi | Documentazione e riepiloghi |
| Cause non evidenti o ipotesi in conflitto | Correzioni la cui causa è già dimostrata |
| Revisione finale prima del merge su `main` | Aggiornare `PROGRESS.md` |

Se lo strumento non consente di cambiare livello per ogni messaggio, si risparmia riducendo il **numero di messaggi** (lotti) e la **lunghezza delle risposte**, non la qualità dei controlli.

## 6. Risposte e letture brevi

- Leggere con `grep -n` o per intervalli di righe, non interi file. Non rileggere quello che è già in contesto.
- Non riscrivere interi file per cambiare poche righe e non ristampare nella chat file già salvati.
- Riepilogo finale in 8 righe: **Task**, **Modifiche**, **Verifiche** (eseguite e non), **Rischi**, **Memoria aggiornata**, **Prossimo lotto**, più commit e stato del deploy se pubblicato.
- **Una sola domanda**, quando serve davvero. Per le scelte di gioco: proposta consigliata e "ok" per procedere, senza elenchi di opzioni.
- Non ripetere un piano già approvato e non implementare il lotto successivo "già che ci sono".

## 7. Protezioni che non si toccano

- Non si cancellano né si sovrascrivono salvataggi, chiavi vecchie e copie di recupero.
- Non si cambiano nello stesso intervento dati, combattimento e interfaccia.
- Nessuna dipendenza nuova senza necessità concreta; nessuna modifica a credenziali, dominio o impostazioni di sicurezza fuori dall'ambito autorizzato.
- Il lavoro e la storia dei collaboratori (per esempio le PR di Silvestro Marfella) si preservano: niente force push, niente cancellazione di branch o PR.
- I file non tracciati dell'utente non si toccano né si committano senza richiesta.
- Niente "fatto" senza prova: prove automatiche, prove nel browser e limiti rimasti si dichiarano separatamente. Un push riuscito non dimostra che il sito online funzioni.
- Nei messaggi dell'interfaccia si usa "salvataggio".

## 8. Cosa cambia rispetto alla versione precedente

| Prima | Ora | Effetto |
|---|---|---|
| Un problema per intervento | Lotti di 1-4 correzioni correlate | Meno sessioni e meno verifiche ripetute |
| Push su `main` a ogni task, più un secondo push per la memoria | Branch `work/*`, merge verificato e pubblicazione solo GitHub | Nessun deploy Vercel |
| Verifica piena a ogni task | Verifica per tipo di rischio; build solo prima del merge | Meno comandi |
| `PROGRESS.md` letto per intero | Solo "Stato attuale" e "Prossima azione"; archivio a parte | Meno lettura a ogni sessione |
| Controlli ripetuti del deploy | Una verifica degli stati GitHub, senza avviare deploy | Meno interrogazioni |
| Prova online a ogni correzione | Una checklist locale per lotto | Nessuna modifica alla produzione |

## 9. Decisioni vigenti

Commit/push e consolidamento di `main` sono autorizzati per i task verificati, con approvazione preventiva quando si cambiano dati, valuta o regole. La correzione GitHub-only del 2026-10-25 prevale sull’autorizzazione storica Vercel. L’archiviazione delle vecchie voci resta un intervento documentale separato: non leggere la cronologia intera a ogni task.
