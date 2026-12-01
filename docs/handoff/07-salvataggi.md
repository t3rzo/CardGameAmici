# 07 · Salvataggi

> Terminologia: nel gioco e in questo dossier si dice **salvataggio**, non
> “partita”. Le chiavi tecniche restano `cardGame` per compatibilità.

## Dove vive

Tutto nel `localStorage` del browser, sull'origine del sito:

```text
chiave principale: cardGame
formato: JSON, schema versione 1
server: nessuno
cloud: nessuno
```

Nessuna richiesta di rete trasporta il salvataggio. Non esiste un account: se
cambi browser, profilo o dominio, il salvataggio non segue.

## Schema v1

```ts
interface GameSaveV1 {
  version: 1;
  updatedAt: number;                       // epoch ms, aggiornato a ogni scrittura
  player: { level: number; xp: number };   // livello del GIOCATORE
  currency: { fragments: number };
  collection: Record<string, {             // chiave = nome esatto della carta
    collectedAt: number;
    level: number;                         // livello della CARTA (oggi sempre 1)
    xp: number;                            // XP della CARTA (oggi sempre 0)
  }>;
  equipment: Record<string, {              // chiave = nome della carta
    weapon?: string;                       // nome dell'oggetto
    armor?: string;
    accessory?: string;
  }>;
  inventory: {
    potions: number;
    items: string[];                       // nomi; i doppioni sono copie
  };
  dailyTasks: Record<string, Record<string, true>>; // data ISO → id premio riscosso
  dailyProgress?: Record<string, {         // opzionale, aggiunto in B11
    wins: number;
    pulls: number;
    cards: number;
  }>;
  flags: { welcomeBonusGranted: boolean };
  settings: { theme: 'default' | 'dark' | 'light' };
}
```

### Valori predefiniti

```json
{
  "version": 1,
  "updatedAt": 0,
  "player": { "level": 1, "xp": 0 },
  "currency": { "fragments": 0 },
  "collection": {},
  "equipment": {},
  "inventory": { "potions": 0, "items": [] },
  "dailyTasks": {},
  "flags": { "welcomeBonusGranted": false },
  "settings": { "theme": "default" }
}
```

`updatedAt` viene impostato all'ora corrente alla creazione. Il bonus di
benvenuto vale **100 Fragment** e viene scritto insieme a
`welcomeBonusGranted: true`, quindi non è duplicabile.

### Cosa non viene salvato

- Statistiche delle carte: derivano da nome e rarità.
- Rarità: deriva dal catalogo.
- Zone sbloccate: derivano dal livello giocatore.
- Oggetti completi: si salva solo il nome; un nome sconosciuto resta nel
  salvataggio ma viene ignorato.
- Stato del combattimento: vive solo in memoria e riparte a ogni scontro.

## Validazione e riparazione

`lib/save.ts` è puro: non legge `localStorage` e non chiama `Date.now()`.

| Campo | Regola | Se non valido |
|---|---|---|
| `player.level` | intero ≥ 1 | 1 |
| `player.xp` | intero ≥ 0 | 0 |
| `currency.fragments` | intero finito ≥ 0 | 0 |
| `inventory.potions` | intero ≥ 0 | 0 |
| `collection[x]` | `level` intero ≥ 1, `xp` intero ≥ 0, `collectedAt` numero | ripara solo quella voce; la carta resta posseduta |
| nomi carta/oggetto sconosciuti | tenuti | non mostrati né usati |
| `version` diversa da 1 | non si tocca | migrazione esplicita, mai lettura “a caso” |

Principio: un campo non valido ripristina il default **solo per quel campo**. Un
salvataggio illeggibile non viene mai sovrascritto prima di averne conservato una
copia.

## Chiavi legacy

La migrazione gira solo se `cardGame` manca. Le chiavi legacy non vengono
cancellate e restano come backup.

| Chiave legacy | Diventa |
|---|---|
| `gachaCurrency` | `currency.fragments` |
| `welcomeBonus` | `flags.welcomeBonusGranted = true` |
| `cardGameSave.level` / `.xp` | `player.level` / `player.xp` |
| `cardGameSave.equipped[carta][slot]` | `equipment[carta][slot]` = nome |
| `cardGameCollection[carta]` | `collection[carta]` = `collectedAt`, `level`, `xp` |
| `equippedItems.potions` | `inventory.potions` |
| `equippedItems.inventory[]` | `inventory.items` = nomi |
| `dailyTasks` legacy | data ISO; i flag preesistenti restano |
| `dailyTask` (singolare) | ignorata |

Priorità:

1. Se `cardGame` è valido, le chiavi legacy vengono ignorate, non cancellate.
2. Ogni chiave legacy si migra in modo indipendente.
3. La migrazione è ripetibile senza duplicare valuta, carte o bonus.
4. Se `cardGame` esiste ma è illeggibile, si parte dai default e il testo
   originale viene conservato in `cardGame.backup.<ora>`.
5. Il bonus di benvenuto va solo a chi non ha né un salvataggio canonico né dati
   legacy migrabili.

## Una sola scheda alla volta

`GameProvider` acquisisce il Web Lock esclusivo **`cardGame.writer`** prima di
leggere, migrare o scrivere. Una seconda scheda resta in attesa e carica
automaticamente quando la prima si chiude.

In più, `SaveSession.persist` confronta il testo corrente di `cardGame` con
l'ultimo testo letto o scritto dalla sessione. Se differisce, non scrive e
`hasConflict()` resta vero fino a un nuovo caricamento. Lo store blocca le
modifiche e mostra un avviso persistente.

Limite: il confronto non è atomico da solo; l'esclusione tra avvii simultanei è
garantita dal Web Lock. Schede con versioni precedenti del gioco non adottano il
lock.

## Storage negato

Se il getter di `window.localStorage` lancia `SecurityError` o `getItem`
fallisce:

- stato `unavailable`, origine `read-only`;
- nessun bonus, migrazione, backup o scrittura;
- il gioco si apre con valori temporanei e un avviso;
- il gacha è rifiutato;
- il lock resta acquisito: le altre schede attendono;
- non c'è promozione automatica a scrivibile: serve ricaricare o aprire una nuova
  sessione dopo il rilascio.

## Backup

### Esportazione

`SaveSession.exportBackup()` rilegge `cardGame` e restituisce **esattamente il
testo già presente nello storage**, solo se:

- la sessione è autorizzata alla lettura;
- il contenuto è riconosciuto come schema v1 da `parseSave`;
- non c'è conflitto con un'altra scheda.

Non serializza lo stato in memoria, non ripara il file, non modifica `updatedAt`.
I campi sconosciuti e la formattazione vengono preservati. Il file è il
salvataggio canonico diretto, senza contenitore.

Nome: `cardgameamici-backup-<data UTC>.json`. Il download è un Blob locale; nessuna
richiesta di rete.

### Importazione

`lib/backup.ts` accetta JSON fino a **1.048.576 byte UTF-8**. Richiede:

- schema v1 completo;
- `parseSave` senza segnalazioni;
- risultato strutturalmente identico all'originale, indipendentemente
  dall'ordine delle chiavi.

Sono rifiutati campi mancanti, valori che riceverebbero un default e dati che
verrebbero scartati. I campi sconosciuti di primo livello e le carte non in
catalogo restano conservati. Le estensioni annidate che il parser eliminerebbe
sono rifiutate.

Prima della sostituzione:

1. controlla che il salvataggio corrente sia completo e reimportabile;
2. controlla il testo corrente rispetto all'ultima versione della sessione;
3. salva una copia esatta in `cardGame.beforeImport.<timestamp>.<contatore>`;
4. verifica la rilettura;
5. registra e verifica il puntatore `cardGame.importRecovery`;
6. ricontrolla il canonico;
7. scrive il testo importato esatto in `cardGame`.

Timestamp e flag del backup sono conservati; nessun nuovo bonus viene assegnato.
Un errore di copia/verifica/puntatore impedisce la sostituzione. Un errore della
scrittura canonica lascia il salvataggio corrente invariato e la copia
disponibile. Una modifica esterna rilevata prima o dopo la copia blocca
l'importazione.

### Recupero

`exportRecovery()` scarica l'ultima copia precedente anche dopo un refresh, usando
solo il puntatore `cardGame.importRecovery`. Nome:
`cardgameamici-recupero-<data UTC>.json`.

Il file passa dalla stessa importazione validata. Il ripristino conserva a sua
volta una copia del salvataggio sostituito. Le copie storiche non vengono
cancellate; l'interfaccia espone la più recente.

Dopo un tentativo fallito può restare una copia aggiuntiva del salvataggio
invariato. Copie e puntatore occupano spazio locale e spariscono se l'utente
cancella i dati del browser. Chiavi legacy intatte. Nessuna trasmissione a
server. Il reset non è implementato.

## Procedura di recupero

1. Non cancellare i dati del browser.
2. Aprire `/collection#save-tools`.
3. Scaricare **Copia precedente**.
4. Controllare il riepilogo (livello, Fragment, numero carte).
5. Confermare **Importa e sostituisci il salvataggio**.
6. Se il file è rifiutato, non forzare: conservarlo e controllare la versione.
7. Se il salvataggio canonico è corrotto, cercare `cardGame.backup.<ora>` nel
   `localStorage` e conservarlo prima di qualsiasi intervento.

## Testare senza toccare il salvataggio reale

- Usare un profilo Chrome dedicato (`--user-data-dir` temporaneo).
- Oppure un'origine diversa (porta diversa) e un salvataggio sintetico.
- Non usare mai il profilo personale per screenshot o prove di import.
- Per generare un salvataggio sintetico, partire da `defaultSave` / `newGameSave`
  e iniettarlo in `localStorage` prima del caricamento della pagina.
- Non committare mai un backup reale nel repository.

## File coinvolti

| File | Ruolo |
|---|---|
| `lib/save.ts` | Schema, default, parse, repair, serialize |
| `lib/storage.ts` | Chiavi, migrazione, backup, import, recovery, lock |
| `lib/migrate.ts` | Conversione delle chiavi legacy |
| `lib/backup.ts` | Validazione del file importato |
| `lib/tab-lock.ts` | Web Lock `cardGame.writer` |
| `components/GameProvider.tsx` | Ciclo di vita della sessione |
| `components/SaveTools.tsx` | UI di backup/import/recovery |
| `docs/data-schema.md` | Contratto dati canonico |

## Regole per chi modifica lo schema

1. Alzare `version` e scrivere una migrazione esplicita.
2. Non rimuovere chiavi legacy finché la migrazione non è verificata.
3. Aggiungere test per: salvataggio valido, corrotto, versione futura, campi
   mancanti, campi sconosciuti, import incompleto, conflitto tra schede.
4. Aggiornare `docs/data-schema.md` e questo capitolo.
5. Provare export → import → recovery su un profilo pulito.
6. Non cambiare formato dati, logica di combattimento e interfaccia nello stesso
   lotto.
