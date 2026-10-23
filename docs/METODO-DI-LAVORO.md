# Metodo di lavoro su CardGameAmici (versione a basso consumo)

Obiettivo: stessa sicurezza sui dati, molto meno costo. Il costo di una sessione viene da quattro cose: **quanto si legge**, **quanti comandi si lanciano**, **quanti deploy partono**, **quanto si scrive nelle risposte**. Le regole qui sotto agiscono su queste quattro. Le protezioni sui dati (sezione 7) non si ottimizzano.

## 0. Avvio di sessione (incollabile)

> Leggi `AGENTS.md` e solo le sezioni "Stato attuale" e "Prossima azione" di `PROGRESS.md`. Prendi il prossimo lotto (1-4 correzioni correlate). Per ogni ID leggi solo la sua riga in `docs/AUDIT-BUG.md` e verifica con una ricerca mirata che il difetto esista ancora. Lavora su un branch `work/<lotto>`, un commit per correzione, verifica proporzionata (sezione 3), push solo del branch. Unisci in `main` solo a lotto verificato e con il mio via libera se tocca dati, valuta o regole. Riepilogo finale in 8 righe.

## 1. Lotti invece di un task alla volta

- Un **lotto** è fatto di 1-4 correzioni correlate (stessi file o stessa area). Un solo ciclo di verifica, un solo push, un solo deploy.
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
| Prima del merge su `main` | `npm run verify:full` (test + typecheck + build), **una volta per lotto**. |

Regole di economia:
- La suite si esegue **una volta**. Tre volte solo se c'è un sospetto concreto di test instabile.
- La build si esegue prima del merge, non a ogni correzione.
- I risultati si riportano come righe di esito (`tail`, conteggio di test passati), non come log interi.
- Script consigliati in `package.json`: `"verify": "npm test && npm run typecheck"` e `"verify:full": "npm run verify && npm run build"`.

## 4. Git e Vercel con il minimo di deploy

**Fatto verificato nella documentazione di Vercel.** Un push a un branch collegato crea un deploy. Se si usa "Ignored Build Step" (exit 0 = salta, exit 1 = costruisci) la build viene annullata ma **conta comunque come deploy** per le quote. Per non creare proprio il deploy serve disattivarlo per quel branch in `vercel.json`.

**Flusso consigliato**
1. Si lavora su `work/<lotto>` (per esempio `work/audit-a3`). Il push del branch serve da copia di sicurezza e per condividere, non produce nessun deploy.
2. Si aggiunge a `vercel.json` (se il file esiste già, si **unisce** al contenuto, non lo si sovrascrive):
   ```json
   { "git": { "deploymentEnabled": { "work/*": false } } }
   ```
   Con questo i branch `work/*` non creano deploy né consumano quota; resta attivo solo `main`.
3. A lotto verificato: `git switch main`, `git merge --no-ff work/<lotto>`, `git push`. **Un solo push, un solo deploy.**
4. La documentazione viaggia **nello stesso commit o nello stesso push** del codice. Niente secondo push di sola documentazione. Una nota emersa dopo la prova online entra nel lotto successivo.
5. Dopo il deploy: **un solo controllo** quando risulta "Ready" (stato del deploy e una richiesta a https://gachamico.vercel.app), non un'interrogazione ripetuta. Poi la checklist del browser, una volta.

**Facoltativo, per risparmiare minuti di build**: in Vercel → Settings → Git → Ignored Build Step, comando
```
git diff --quiet HEAD^ HEAD -- app components lib public package.json package-lock.json next.config.mjs tsconfig.json vercel.json
```
Salta la build se cambiano solo documenti e test. Attenzione: funziona solo se si unisce con `--no-ff` o `--squash`. Con un'unione "fast-forward" `HEAD^` indica soltanto l'ultimo commit: se è di sola documentazione, Vercel salterebbe la build anche se i commit precedenti cambiavano il codice.

**Provare senza Vercel**
- Comportamento di produzione in locale: `npm run build && npm start`.
- Prova sul telefono, stessa rete: `npm run dev -- -H 0.0.0.0` e aprire l'indirizzo IP del computer.
- Salvataggi: il dominio non va cambiato, perché i dati del browser dipendono dall'indirizzo.

**Annullare un problema**: `git revert` della correzione, oppure dal pannello Deployments riportare in produzione il deploy precedente.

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
| Push su `main` a ogni task, più un secondo push per la memoria | Branch `work/*` senza deploy; un merge e un deploy per lotto | Con 10 correzioni: circa 20 deploy diventano 3 o 4 (conto aritmetico, non misura) |
| Verifica piena a ogni task | Verifica per tipo di rischio; build solo prima del merge | Meno comandi |
| `PROGRESS.md` letto per intero | Solo "Stato attuale" e "Prossima azione"; archivio a parte | Meno lettura a ogni sessione |
| Controlli ripetuti del deploy | Un controllo a "Ready" | Meno interrogazioni |
| Prova online a ogni correzione | Una checklist per lotto | Meno passaggi manuali |

## 9. Da decidere (le modifiche alle impostazioni sono tue)

1. **`vercel.json` con `work/*` disattivato.** Tocca la configurazione del deploy: lo applichi tu o lo autorizzi esplicitamente.
2. **Autorizzazione di commit e push** estesa ai branch `work/*`, con il merge su `main` solo a lotto verificato (e con il tuo via libera se tocca dati, valuta o regole di gioco).
3. **Compattare `PROGRESS.md`** (archivio delle voci vecchie): è la modifica che fa risparmiare di più ed è reversibile, perché il testo non si cancella ma si sposta.
