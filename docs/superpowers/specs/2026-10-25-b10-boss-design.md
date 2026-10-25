# B10 — incontri boss: specifica approvata

Data: 2026-10-25. Stato: **approvata esplicitamente dall'utente**; piano successivamente approvato ed eseguito solo per gli incontri boss. Risposta: «Approvo la specifica, prepara il piano». Piano: [B10 incontri boss](../plans/2026-10-25-b10-incontri-boss.md).
Skill: `superpowers:brainstorming`. Lavoro piccolo e circoscritto: classificazione e selezione degli incontri, senza inventario o bonus.

## Obiettivo e confini

Definire gli incontri boss necessari per applicare in un lotto successivo le probabilità degli oggetti già concordate. Il risultato atteso è una selezione verificabile per zona, con boss nel 5% dei nuovi incontri e nessuna perdita dei salvataggi.

Questo primo lotto NON implementa ritrovamenti per zona, possesso, duplicati, bonus, critico da oggetti, pozioni o giornaliere. Non cambia statistiche, XP, Fragment o probabilità delle ricompense correnti. B9 e le abilità B6 restano fuori ambito.

## Decisioni espresse dall'utente in questa conversazione

- Boss Torre: **Stepan il Guerriero**, in sostituzione di Umberto nella proposta di ruolo boss, non come cancellazione di Umberto dal gioco.
- Boss ripetibili senza limiti, senza attese o contatori nel salvataggio.
- Probabilità boss: **5%**, valore unico per Foresta, Città e Torre. Il precedente 20% proposto non è stato approvato.

L'utente ha successivamente approvato l'intera specifica, inclusi Foresta/Matteo, Città/Cesarini e mantenimento di Bruno/Umberto come normali nella Torre.

## Identità e pool proposti

| Zona | Boss | Nemici normali | Stato della scelta |
|---|---|---|---|
| Foresta | Matteo Iazzetta | Mario Postongino | Approvato con la specifica |
| Città | Cesarini Shadow | Matteo Iazzetta | Approvato con la specifica |
| Torre | Stepan il Guerriero | Bruno il Pinguino, Umberto il Dio | Approvato con la specifica |

Stepan esiste già in `lib/data/enemies.ts` ma non nei pool di `lib/data/zones.ts`. Usare il nemico esistente, senza duplicarlo o modificarne i valori. Matteo è boss solo nella Foresta e normale nella Città: il ruolo dipende dalla coppia zona/nemico.

## Approccio consigliato e alternative

**Consigliato:** relazione esplicita boss↔zona, selezione del ruolo prima del nemico. Poi selezione uniforme fra i normali della zona, conservando la scelta uniforme già usata dal gioco. La probabilità boss non deve dipendere dal numero di nomi nel pool. Interfacce precise nel piano successivo, dopo l'approvazione.

Classificare il boss globalmente sul nemico renderebbe Matteo boss anche nella Città. Aggiungere soltanto Stepan al pool uniforme della Torre produrrebbe 1/3 di incontri Stepan, non il 5%. Un calendario o un boss ogni N vittorie richiederebbe contatori e nuove regole non richieste. Queste alternative non soddisfano le decisioni attuali.

## Comportamento proposto

1. B9 deve ammettere la zona prima della generazione dell'incontro.
2. Ogni nuova selezione sceglie boss con probabilità 0,05, normale con probabilità 0,95; le estrazioni sono indipendenti, senza garanzia dopo una serie di normali.
3. Nel ramo normale il boss della zona è escluso. Nella Torre Bruno e Umberto hanno ciascuno il 47,5% complessivo; Stepan ha il 5%.
4. Vittoria, sconfitta, fuga e riprova conservano il ciclo di incontri attuale. Nessun limite, attesa, costo o contatore nuovo. Il caricamento di un nuovo incontro segue la stessa distribuzione; non introdurre persistenza dell'avversario in questo lotto.
5. Ri-render o aggiornamenti non pertinenti non devono estrarre di nuovo un nemico durante lo stesso scontro.
6. Le statistiche degli avversari e le regole degli esiti restano quelle attuali. Il lotto di classificazione non applica anticipatamente i ritrovamenti boss.

## Criteri di accettazione per il futuro lotto

- Con RNG deterministico, valore 0 e valore appena sotto 0,05 scelgono il boss; valore esattamente 0,05 e appena sotto 1 scelgono un normale.
- In ogni zona il ramo normale esclude soltanto il boss di quella zona. Matteo resta selezionabile come normale nella Città.
- Torre: Stepan viene selezionato come boss; Bruno e Umberto restano raggiungibili come normali.
- Il peso 5% resta indipendente dalla dimensione del pool dei normali; nessuna verifica statistica casuale o instabile nei test.
- Ripetere la selezione può produrre lo stesso boss più volte; nessuna scrittura o consumo di inventario dalla sola selezione.
- Conservare il comportamento documentato per zone sconosciute/pool non validi: definire nel piano un fallback esplicito senza attribuire premi boss a nemici di ripiego.
- Verificare nel browser il ciclo nuovo incontro/riprova e la stabilità dello scontro, con store QA in memoria; non modificare i salvataggi reali.
- Non cambiare `resolveVictory`, catalogo delle statistiche, dati persistenti o probabilità degli oggetti per rendere verdi questi test.

## File pertinenti e verifiche successive

Da valutare nel piano: `lib/data/zones.ts`, `lib/game/battle.ts`, `tests/battle.test.ts`; `components/Battle.tsx` soltanto se necessario per il contesto dell'incontro. `lib/data/enemies.ts` è una fonte da leggere, non richiede nuovi nemici. Nessuna nuova dipendenza o migrazione prevista.

Test rosso/verde mirato, typecheck e una checklist browser per il lotto. Prima dell'eventuale merge: una sola esecuzione dei controlli finali disponibili, riusando esiti validi. Le prove elencate sopra sono criteri futuri, non verifiche già eseguite del nuovo comportamento.

## Collegamento alle probabilità già approvate

| Zona | Oggetto dopo vittoria normale | Oggetto dopo vittoria boss | Rarità, condizionata al ritrovamento |
|---|---:|---:|---|
| Foresta | 12% | 30% | comune 60%, non-comune 25%, raro 15% |
| Città | 18% | 45% | epico 70%, leggendario 30% |
| Torre | 25% | 60% | mitico 90%, segreto 10% |

Fonte delle percentuali oggetti: decisioni conservate nel rapporto `../reviews/2026-10-25-bugfix-readiness.md` e nelle note B10 di `PROGRESS.md`. Al massimo un oggetto per vittoria, stessa distribuzione di rarità per normali e boss della zona. La selezione uniforme dell'oggetto entro la rarità resta da approvare.

Con il nuovo 5%, le probabilità medie per **incontro vinto**, quando il futuro lotto ricompense sarà implementato, saranno 12,9% / 19,35% / 26,75%. Calcolo: 0,95 × probabilità normale + 0,05 × probabilità boss. Il segreto nella Torre sarà 2,675% per incontro vinto; 2,5% dopo normale e 6% dopo boss. Non sono percentuali implementate né probabilità per incontro iniziato: non includono il rischio di sconfitta o fuga.

## Passaggio al piano

Specifica approvata e piano degli incontri boss scritto con `superpowers:writing-plans`, per esecuzione diretta e sequenziale. Nessun subagente automatico. La successiva richiesta dell’utente ha approvato l’esecuzione del piano in worktree separato. Esiti nel rapporto di verifica, solo commit locale; nessun merge, push o deploy.
