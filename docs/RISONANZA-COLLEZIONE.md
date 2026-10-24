# Risonanza — collezione e backup (2026-10-24)

Lotto locale `work/risonanza-collection-backup`, basato su `4f28788`. Galleria/dettaglio approvati visivamente; questo lotto richiede revisione prima di merge e deploy. Nessun push che avvii preview remote, nessun cambiamento alla configurazione Vercel.

## Design e confini
- `/collection`: album con fotografie, nome, rarità, livello e le quattro statistiche già mostrate; ordine originale delle carte conservato. Conteggio, punti e possesso derivano dagli helper esistenti; avanzamento sul catalogo reale. Stato vuoto con accesso alle evocazioni.
- Stesso contenitore Risonanza della galleria, navigazione Collezione selezionata, avvisi di salvataggio conservati. Un solo GameProvider; nessun doppio SaveTools nella nuova pagina. Collegamenti alle schede `/?author=…` mantenuti.
- Backup in tre aree: esportazione in evidenza, input file nativo e conferma di sostituzione, recupero precedente. Nessuna data/disponibilità inventata. Conferme, errori e limite di 1 MB conservati. Aspetto legacy ancora disponibile nelle viste non migrate.
- Collegamenti `#save-tools`: posizionamento all'apertura anche quando il contenuto compare dopo l'attesa iniziale del provider. È un effetto di presentazione, senza scritture.
- File: `CollectionView.tsx`, markup di `SaveTools.tsx`, `CatalogFrame.tsx`, `PresentationGate.tsx`, nuovo `redesign/collection.css`. Palette e font riutilizzati, focus visibile, campi e comandi nativi, layout da 320 px e movimento ridotto ereditato.

## Verifiche effettive
- `npm run typecheck` e `git diff --check` riusciti. `node --import tsx --test tests/collection.test.ts tests/backup.test.ts tests/import.test.ts`: 43/43 passati; suite eseguita una volta.
- Confronto testuale con HEAD: stato e gestori `download`, `selectFile`, `confirmImport` identici. Annullamento, disabilitazione della conferma quando `!game.saving` e messaggi originali conservati. Nessuna modifica a provider, `lib/`, schema, dipendenze o chiavi legacy.
- Browser: download da tastiera, file non valido rifiutato, anteprima di file valido, annullamento e confronto byte per byte del backup prima/dopo: identici. Importazione valida eseguita nella sola sessione locale QA `localhost:3103`, distinta dall'anteprima `127.0.0.1:3103` e dalla produzione.
- Fixture QA: 700 Fragment, due carte a livelli 3/2. Refresh conserva saldo e carte; scheda carta e ritorno funzionanti. Download della copia precedente dopo refresh: identico byte per byte al backup iniziale.
- Backup iniziale QA reimportato a fine verifica; nuova esportazione identica byte per byte all'originale. Copie e download di verifica conservati. Nessuna azione sui dati dell'anteprima dell'utente o della produzione.
- Controllo visivo in iframe: collezione a 390 px, backup a 320 px con apertura diretta dell'ancora; stato vuoto in contesto iframe separato. I controlli del flusso file sono stati provati nella pagina desktop; nessuna prova su dispositivi fisici.
- Nessun errore o warning nei log acquisiti durante il flusso desktop. Corretto il posizionamento dell'ancora osservato nel collaudo mobile. Screenshot con fixture QA dichiarata, senza introdurre dati dimostrativi nel codice del sito.

Limiti: build e suite completa rinviate al passaggio prima del merge; preferenza di sistema per movimento ridotto non attivata manualmente. Errori di storage e conflitti coperti dai test, senza cambiare permessi del browser. File QA in `/tmp`, nessuna fixture o download committato; `check-assets.mts` dell'utente intatto.

Prossimo passo: revisione visiva; successivo lotto proposto combattimento e pannelli, senza avvio automatico. Regole e bug di dominio restano separati.
