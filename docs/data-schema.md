# Contratto dati canonico (task 1.2) — APPROVATO

Stato: approvato dall'utente il 2026-10-14 (decisioni A, B, C, D). Implementato in `lib/save.ts` (task 1.3); la migrazione dei dati legacy è il task 1.4.

## Storage
`localStorage` del browser, nessun server. Confermato dall'architettura del porting: tutto passa da `components/GameProvider.tsx` e `lib/storage.ts`.

## Schema canonico, versione 1

Una sola chiave: **`cardGame`**, contenente un unico oggetto JSON.

```ts
interface GameSaveV1 {
  version: 1;
  updatedAt: number;                       // millisecondi epoch, aggiornato a ogni scrittura
  player: { level: number; xp: number };   // livello del GIOCATORE
  currency: { fragments: number };
  collection: Record<string, {             // chiave = nome della carta
    collectedAt: number;
    level: number;                         // livello della CARTA (oggi non cresce mai)
    xp: number;                            // XP della CARTA
  }>;
  equipment: Record<string, {              // chiave = nome della carta
    weapon?: string; armor?: string; accessory?: string;   // nome dell'oggetto
  }>;
  inventory: { potions: number; items: string[] };         // items = nomi, i doppioni sono copie
  dailyTasks: Record<string, Record<string, true>>;        // data ISO "2026-10-14" → id premi già riscossi
  dailyProgress?: Record<string, { wins: number; pulls: number; cards: number }>; // opzionale, B11
  flags: { welcomeBonusGranted: boolean };
  settings: { theme: 'default' | 'dark' | 'light' };
}
```

### Estensione B11 approvata il 2026-10-26
Giorno civile `Europe/Rome`; progressi facoltativi, assenti nei vecchi salvataggi e inizialmente zero. I contatori si saturano alle soglie3 vittorie/3 evocazioni/5 carte; ×10 vale dieci e i duplicati contano. Solo gli eventi riusciti vengono registrati. I flag preesistenti `dailyTasks` sono trattati conservativamente come premi già riscossi. Premio e flag vengono scritti insieme solo su Riscuoti; la storia e le chiavi legacy restano conservate. Nessuna migrazione o ricostruzione retroattiva degli eventi.

### Valori predefiniti (salvataggio assente)
`version 1`, `updatedAt` = ora, `player {level 1, xp 0}`, `fragments 0`, `collection {}`, `equipment {}`, `inventory {potions 0, items []}`, `dailyTasks {}`, `welcomeBonusGranted false`, `theme 'default'`.
Bonus di benvenuto: se non c'è né `cardGame` né dati legacy, si assegnano 100 Fragment **e** si imposta `welcomeBonusGranted` nella stessa scrittura, così non si può duplicare.

### Cosa NON si salva (si ricava dalle definizioni in `lib/data/`)
- Statistiche della carta e snapshot `stats_rpg`: oggi sono salvate ma derivano da nome e rarità, quindi non si perde nulla scartandole. Un cambio di bilanciamento si propaga a tutti.
- Rarità: stessa ragione.
- Zone sbloccate: oggi derivano dal livello giocatore; resta così finché il task 1.7 non decide altrimenti.
- Oggetti come oggetti completi: si salva solo il nome; nome sconosciuto resta nei dati ma viene ignorato a runtime.

### Regole di validazione (task 1.3)
| Campo | Regola | Se non valido |
|---|---|---|
| `player.level` | intero ≥ 1 | 1 |
| `player.xp` | intero ≥ 0 | 0 |
| `currency.fragments` | intero finito ≥ 0 | 0 |
| `inventory.potions` | intero ≥ 0 | 0 |
| `collection[x]` | oggetto con `level` intero ≥ 1, `xp` intero ≥ 0, `collectedAt` numero | solo quella voce si ripara (level 1, xp 0); mai scartata se la carta esiste |
| nomi carta/oggetti non presenti nelle definizioni | tenuti | non mostrati né usati |
| `version` diversa da 1 | non si tocca il salvataggio | migrazione esplicita, mai lettura "a caso" |

Principio: un campo non valido ripristina il default **solo per quel campo**; un salvataggio non leggibile non viene mai sovrascritto prima di averne conservato una copia.

## Chiavi legacy e mappatura

| Chiave legacy | Contenuto | Diventa |
|---|---|---|
| `gachaCurrency` | intero come stringa | `currency.fragments` |
| `welcomeBonus` | flag `'true'` | `flags.welcomeBonusGranted = true` |
| `cardGameSave.level`, `.xp` | livello e XP **giocatore** | `player.level`, `player.xp` |
| `cardGameSave.equipped[carta][slot]` | oggetto completo | `equipment[carta][slot]` = `nome` dell'oggetto |
| `cardGameCollection[carta]` | `rarity`, `collectedAt`, `stats`, `stats_rpg`, `level`, `xp`, `equipped` (sempre vuoto) | `collection[carta]` = `collectedAt`, `level` (1 se assente), `xp` (0 se assente); il resto scartato |
| `equippedItems.potions` | intero | `inventory.potions` |
| `equippedItems.inventory[]` | oggetti completi | `inventory.items` = nomi |
| `dailyTasks` | chiave `toDateString()` | data ISO; nessun dato è mai stato scritto, quindi niente da convertire |
| `dailyTask` (singolare) | solo il vecchio PHP | ignorata |

Nota: le entry scritte dal vecchio `search.php` non hanno `level`/`xp`/`stats_rpg`: ricevono level 1 e xp 0.

### Priorità in caso di conflitto
1. Se esiste un `cardGame` valido, tutte le chiavi legacy vengono ignorate, non cancellate.
2. Ogni chiave legacy si migra in modo indipendente: una chiave non valida si salta, le altre passano.
3. La migrazione gira solo quando `cardGame` manca, quindi è ripetibile senza duplicare valuta, carte o bonus.
4. Le chiavi legacy restano intatte come backup finché non decidi di rimuoverle.
5. `welcomeBonus` legacy presente significa bonus già dato: non se ne assegna un secondo.
6. Il bonus di benvenuto va solo a chi non ha né un salvataggio canonico né dati legacy migrabili (`newGameSave`). Chi ha dati ma non il flag `welcomeBonus` li conserva, non riceve il bonus e ha `welcomeBonusGranted = false`. (Decisione presa nel task 1.4.)
7. Se `cardGame` esiste ma è illeggibile, si riparte da predefiniti senza usare i dati legacy; il testo originale resta in `cardGame.backup.<ora>`. Il ripristino guidato è il task 1.7. (Decisione presa nel task 1.4.)
8. `dailyTask` e `dailyTasks` legacy non contano come dati: non hanno mai contenuto nulla di migrabile.

## Stato dell'implementazione (task 1.6a)
Dal task 1.6a il gioco legge e scrive solo `cardGame`. `lib/game/store.ts` carica con `loadOrMigrate`, applica le modifiche con le funzioni pure di `lib/game/state.ts` e scrive solo tramite `persist`. Le chiavi legacy non vengono più scritte né cancellate. Prova nel browser: `docs/prova-browser-1.6a.md`.
Dal task 1.6b la collezione arriva ai componenti nel formato canonico (nome → `collectedAt`, `level`, `xp`): rarità, statistiche e punti si ricavano sempre dal catalogo con `ownedCards` e `collectionPoints` (`lib/game/collection.ts`), la ricerca è per nome esatto (`cardByName`) e il possesso si verifica con la chiave propria (`isOwned`). Le carte non più in catalogo restano nel salvataggio ma non si mostrano. Equipaggiamento e inventario passano ancora da piccole "viste" di compatibilità (`saveView`, `itemsView`), da togliere nei task 1.6d ed 1.6e.

## Accesso da più schede (task 1.7, 2026-10-22)

`GameProvider` acquisisce il Web Lock esclusivo `cardGame.writer` tramite `lib/tab-lock.ts` prima di creare lo store: il lock copre anche lettura iniziale, migrazione e backup. Una seconda scheda non carica lo stato né permette di giocare finché la prima rimane aperta; mostra un messaggio di attesa. Quando il lock viene rilasciato, la scheda in attesa carica automaticamente il salvataggio aggiornato. Smontare il provider annulla le richieste in attesa e rilascia il lock già acquisito.

Serve un browser con Web Locks disponibile sull'origine del gioco. Se l'API manca o rifiuta l'accesso, il gioco mostra un avviso e non inizializza lo store. Non viene usato un ripiego che consenta scritture concorrenti.

Inoltre `SaveSession.persist` confronta il testo corrente di `cardGame` con l'ultimo testo letto o scritto dalla stessa sessione. Se differisce, non scrive e `hasConflict()` resta vero fino a un nuovo caricamento; lo store blocca ulteriori modifiche e mostra un avviso persistente che chiede di ricaricare. Il confronto copre anche modifiche con lo stesso timestamp, cancellazioni o sostituzioni con dati non validi; un errore di lettura/scrittura resta invece ritentabile. Il confronto da solo non è un'operazione atomica: l'esclusione fra avvii simultanei è garantita dal Web Lock. Tutte le schede devono eseguire questa versione per rispettarlo; schede con versioni precedenti non adottano il lock.

Schema e chiavi legacy restano invariati. I test `save.test.ts`, `store.test.ts` e `tab-lock.test.ts` coprono conflitti, gacha obsoleto, coda del lock, rilascio, annullamento e ciclo di effetti StrictMode. I test del lock reale richiedono un runtime Node che esponga `navigator.locks` (verificati con Node 24.21.0).

## Accesso negato allo storage (task 1.7, 2026-10-22)

Dopo aver acquisito il lock, il provider ottiene lo storage tramite `getBrowserStorage(window)`. L'helper protegge il getter `window.localStorage`, che può lanciare `SecurityError` prima di `getItem`: in caso di errore restituisce `null` e registra la diagnosi. `null` indica storage non disponibile, non un salvataggio assente: il caricamento restituisce `status: 'unavailable'`, origine `read-only`, nessun bonus, migrazione, backup o scrittura.

Il gioco si apre con valori temporanei e un avviso persistente che spiega che i dati precedenti non sono stati caricati e i progressi attuali non verranno salvati. Le normali operazioni restano in memoria; x1 e x10 sono rifiutate. Lo stesso avviso vale se il getter riesce ma `getItem` fallisce. Il lock resta acquisito anche nella sessione temporanea: le altre schede continuano ad attendere.

La sessione non tenta di diventare scrivibile automaticamente se torna il permesso: occorre ricaricare o aprire una nuova sessione dopo il rilascio del lock. Il nuovo caricamento legge i progressi originali; lo stato temporaneo non viene importato né usato per sovrascriverli. Gli errori del lock restano distinti e impediscono l'avvio dello store come prima.

## Esportazione del backup (task 1.7, 2026-10-22)

`SaveSession.exportBackup()` rilegge `cardGame` e restituisce esattamente il testo già presente nello storage solo se la sessione è autorizzata alla lettura della partita e il contenuto è riconosciuto come schema v1 da `parseSave`. Non serializza lo stato in memoria, non ripara il file esportato e non modifica `updatedAt`: vengono preservati anche campi sconosciuti e formattazione. Il file è il salvataggio canonico JSON diretto, senza un nuovo contenitore o una migrazione di formato. Chiavi legacy e copie `cardGame.backup.*` restano intatte e non sono incluse.

Il confronto con l'ultimo testo caricato/scritto rileva modifiche esterne, cancellazioni o sostituzioni anche a timestamp invariato. Il conflitto blocca il download e le successive mutazioni fino al ricaricamento; lo store aggiorna l'avviso in pagina. Storage negato o illeggibile, sessioni temporanee, dati assenti/corrotti e versioni non supportate non producono file dai valori predefiniti. Un errore di lettura successivo all'avvio consente un nuovo tentativo. Se una normale scrittura è fallita, il backup può ancora copiare l'ultimo dato valido su disco: i progressi soltanto in memoria sono esplicitamente esclusi nell'interfaccia.

Il componente `SaveTools`, incluso in `Shell`, crea localmente un Blob `application/json`, avvia il download `cardgameamici-backup-<data UTC>.json` e libera l'URL temporaneo dopo l'avvio. Un messaggio segnala l'avvio o il fallimento; l'app non può verificare se l'utente conserva il file dopo il download. Nessuna richiesta di rete trasporta il backup.

## Importazione validata e recupero (task 1.7, 2026-10-22)

`lib/backup.ts` accetta JSON fino a 1.048.576 byte UTF-8. Richiede schema v1 completo: `parseSave` deve riconoscerlo senza segnalazioni e il risultato deve coincidere strutturalmente con il contenuto originale, indipendentemente dall'ordine delle chiavi. Campi mancanti, valori che riceverebbero default o dati che verrebbero scartati sono rifiutati. I campi sconosciuti di primo livello e le carte non presenti nel catalogo restano conservati; estensioni annidate che il parser eliminerebbe sono rifiutate. Non cambia il caricamento riparatore già esistente.

La selezione del file è locale, non scrive e mostra livello, Fragment e numero di carte prima della conferma. Le letture asincrone superate da una nuova selezione o dallo smontaggio vengono ignorate. La conferma ripete la validazione nello storage. Lo store rifiuta sessioni non scrivibili e progressi soltanto in memoria dopo errori di persistenza. Anche il salvataggio corrente deve essere completo e reimportabile: l'importazione non sovrascrive dati correnti corrotti, incompleti, non caricati o di versioni future.

Sotto il Web Lock esistente, `SaveSession.importBackup` controlla il testo corrente rispetto all'ultima versione della sessione, salva una copia esatta in una nuova chiave `cardGame.beforeImport.<timestamp>.<contatore>` e ne verifica la rilettura. Non sovrascrive copie già esistenti, anche con timestamp uguale. Registra e verifica il puntatore `cardGame.importRecovery`; solo dopo ricontrolla il canonico e scrive il testo importato esatto in `cardGame`. Timestamp e flag del backup sono conservati, senza nuovi bonus. Un errore di copia/verifica/puntatore impedisce la sostituzione; un errore della scrittura canonica lascia il salvataggio corrente invariato e la copia disponibile. Una modifica esterna rilevata prima o dopo la copia blocca l'importazione e le successive mutazioni fino al refresh. Il confronto non sostituisce il lock: client vecchi che non lo rispettano restano un limite già documentato.

Stato in memoria e schermate si aggiornano solo dopo la scrittura riuscita. Il provider rimonta le schermate per eliminare stati e timer legati al salvataggio sostituito. `exportRecovery()` consente di scaricare l'ultima copia anche dopo un refresh, usando solo un puntatore nel namespace previsto e dati reimportabili. Il file `cardgameamici-recupero-<data UTC>.json` passa attraverso la stessa importazione validata per ripristinare il salvataggio precedente; quel ripristino conserva a sua volta una copia del salvataggio sostituito. Le copie storiche non sono cancellate; l'interfaccia espone la più recente. Dopo un tentativo fallito può restare una copia aggiuntiva del salvataggio invariato. Copie e puntatore occupano spazio locale e spariscono se l'utente cancella i dati del browser. Chiavi legacy intatte; nessuna trasmissione del file a server. Reset escluso.

## Statistiche (task 1.5)

Nomi canonici, solo ASCII: `attack`, `health`, `defense`, `speed` (`lib/game/stats.ts`, tipo `Stats`).
Mappatura verificata sul codice: `forza` = `attacco` = `attack`; `mentalità` = `vita` = `health`; `tecnica` = `difesa` = `defense`; `velocità` = `speed`.
I salvataggi non contengono statistiche (decisione C): vengono dalle definizioni. La conversione dal generatore storico sta in `lib/game/stats.ts` (`genStats`, `fromLegacy`) e non inventa mai valori mancanti. Nessun codice legge statistiche dai salvataggi, quindi non esiste un lettore di dati vecchi: la funzione `parseStats` scritta nel task 1.5 è stata rimossa nella revisione del 1.5d perché nessuno la usava.
Dal task 1.5a `Card.stats` usa i nomi canonici e i componenti leggono le statistiche (e i punti) dalle definizioni delle carte, non da copie salvate. Dal task 1.6b non esiste più nessun codice che scriva il formato storico delle voci di collezione (`stats`, `stats_rpg`, `rarity`): `makeEntry`, `toLegacy`, `toRpg` e `RpgStats` sono stati rimossi.
Dal task 1.5d anche il combattimento usa solo `Stats` (`playerBattleStats` restituisce `Stats`, `BattleStats` è stato rimosso) e `tests/legacy-names-guard.test.ts` impedisce che i nomi storici tornino nel codice di gioco (accesso con il punto, chiavi di oggetto e tipi) in componenti, `lib/data`, `battle.ts`, `gacha.ts`, `equipment.ts`; restano solo dove servono, cioè nella lettura/scrittura dei salvataggi (`stats.ts`, `collection.ts`, `types.ts`, `migrate.ts`).
Un controllo automatico (`tests/unicode.test.ts`) garantisce che i sorgenti non contengano lettere accentate in forma scomposta, che su macOS hanno lo stesso aspetto ma sono chiavi diverse.

## Decisioni (approvate)
- **A.** Una sola chiave `cardGame` con `version`, al posto delle 6 attuali. Vantaggio: scrittura unica, migrazione chiara. Svantaggio: un dato corrotto colpisce tutto (mitigato dalla copia di sicurezza).
- **B.** La collezione resta indicizzata per **nome** della carta. Le immagini e i suoni usano già il nome. Rischio: rinominare una carta ne orfana i salvataggi.
- **C.** Niente statistiche né rarità nei salvataggi.
- **D.** L'equipaggiamento si salva come riferimento per nome. Resta aperto se in futuro si equipaggia dal catalogo (oggi) o solo da ciò che si possiede.

## Questioni aperte, non bloccanti per 1.2
- Regola dei duplicati (copie, frammenti o XP): decisione di gioco della Fase 2. Quando verrà presa, si aggiunge un campo e si alza `version`.
- Se le carte avranno davvero un livello proprio (Fase 4): i campi `level`/`xp` di `collection` restano, a 1 e 0, per non dover migrare di nuovo.
- Il premio dei task giornalieri (quando si incassa): task 1.6.
