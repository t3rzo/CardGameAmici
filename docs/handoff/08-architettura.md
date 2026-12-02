# 08 · Architettura

## Vista d'insieme

CardGameAmici è una web app **Next.js 15 App Router** con React 19 e
TypeScript. Non ha backend applicativo, database, account o API di gioco: tutta
la logica gira nel browser e il salvataggio vive in `localStorage`. L'unica
componente esterna è l'iframe Godot opzionale, servito come file statici dallo
stesso dominio.

```text
Browser
  ├─ Next.js (app router)
  │   ├─ GameProvider
  │   │   └─ GameStore ── localStorage `cardGame`
  │   ├─ Schermate React (hub, summon, gallery, collection, battle)
  │   └─ iframe Godot (solo matchup supportati)
  ├─ public/ (immagini, audio, font, runtime arena)
  └─ Vercel Analytics (solo telemetria, nessun dato di gioco)
```

Non esistono route API, Server Actions o chiamate che trasportino il
salvataggio. Le immagini e gli audio sono file statici in `public/`. La build è
una normale build Next; non è configurato un export statico.

## Stack e requisiti

| Componente | Versione / nota |
|---|---|
| Node | **24** (`.nvmrc`, `engines.node >= 24`) |
| Next.js | 15.5.x, App Router |
| React | 19.1.x |
| TypeScript | 5.9.x, `strict: true`, `noEmit` |
| Test | `tsx --test`, Node test runner |
| Arena | Godot 4.7.2, renderer Compatibility, export Web |
| Stili | CSS globale e CSS per componente; nessun framework CSS |
| Icone | SVG inline (`Glyph`) |
| Font | Google Fonts via `<link>` + font locali in `public/fonts/` |

## Struttura del repository

```text
app/                 route Next e layout
components/          UI React, provider e ponte Godot
components/redesign/ UI "Risonanza", pannelli, catalogo
lib/                 save, storage, audio, mappe, ponte Godot
lib/data/            catalogo, nemici, zone, equip, task, passive
lib/game/            regole pure, store, passives, ricompense
public/              asset serviti (immagini, audio, arena, font)
godot/               progetto e test dell'arena
art/                 sorgenti e provenienza degli asset
docs/                documentazione, specifiche e questo handoff
tests/               suite Node
tools/godot/         export, packaging e controlli dell'arena
scripts/             audit, report e generazione handoff
```

Le cartelle `art/` e `godot/` sono escluse dal deploy tramite
`.vercelignore`; `public/` è ciò che arriva al browser. `docs/`, `tests/` e
`tools/` restano nel repository per manutenzione.

## Route

| Route | File | Ruolo |
|---|---|---|
| `/` | `app/page.tsx` | Redirect a `/hub` |
| `/hub` | `app/hub/page.tsx` | Home, vetrina, accessi rapidi |
| `/summon` | `app summon` | Gacha x1/x10 |
| `/gallery` | `app/gallery/page.tsx` | Catalogo e scheda carta |
| `/collection` | `app/collection/page.tsx` | Compagnia e backup |
| `/battle` | `app/battle/page.tsx` | Scelta e combattimento |
| `/gacha` | `app/gacha/page.tsx` | Redirect legacy a `/summon` |

`app/layout.tsx` monta `GameProvider` e `PresentationGate`. Tutti i percorsi
attivi usano il layout Risonanza e preservano rotta e query su deep-link e
refresh (`Shell.tsx` è stato rimosso).

La scheda carta non è una route separata: è `/gallery?author=<nome>`. Il
combattimento è `/battle?card=<nome>&zone=<id>`. I nomi nell'URL sono
`encodeURIComponent` e devono corrispondere **esattamente** al nome nel
catalogo.

## Livelli dell'applicazione

### 1. Dati di gioco (`lib/data/`)

Sono definizioni pure, senza stato:

| File | Contenuto |
|---|---|
| `cards.ts` | 25 carte, descrizioni, rarità, statistiche generate |
| `passives.ts` | Testi e regole descrittive delle passive speciali |
| `roster-passives.ts` | Catalogo delle passive condivise delle 20 carte roster |
| `enemies.ts` | Nemici, statistiche base, override per zona, nemico prova |
| `zones.ts` | 5 zone, prova, pool, boss, moltiplicatori e ricompense |
| `equipment.ts` | 17 oggetti, slot, bonus, critico |
| `tasks.ts` | 4 task giornalieri |
| `battle-maps.json` | 11 mappe con hash e texture Godot |
| `skills.ts` | Codice storico delle abilità attive, non usato dal catalogo |

Le statistiche delle carte sono deterministiche: `genStats(nome, rarità)`
produce gli stessi valori a ogni avvio. Non sono salvate nel salvataggio. Un
cambio di formula o di rarità cambia tutte le carte esistenti: è una modifica
di bilanciamento, non una migrazione dati.

### 2. Regole pure (`lib/game/`)

Le funzioni di regole non conoscono React, DOM, timer o storage. Ricevono dati e
restituiscono risultati. Questo rende possibile testarle in Node.

| Modulo | Responsabilità |
|---|---|
| `battle.ts` | Statistiche player, danno, iniziativa, zone, vittoria, sconfitta |
| `battle-rewards.ts` | Probabilità e rarità dei drop |
| `gacha.ts` | Pesi, estrazione x1/x10, garanzia |
| `state.ts` | Mutazioni pure del salvataggio |
| `store.ts` | Stato osservabile, persistenza, API del gioco |
| `daily-tasks.ts` | Giorno Europe/Rome, progressi, riscossione |
| `collection.ts` | Carte possedute e punti |
| `equipment.ts` / `equipment-ownership.ts` | Bonus e disponibilità delle copie |
| `*-passives.ts` | Resolver delle passive speciali |
| `roster-passives.ts` | Resolver delle passive condivise |
| `player-actions.ts` | Fine azione e passaggio del turno |
| `shield.ts` / `trap.ts` | Scudo e trappola (meccaniche storiche) |

Le passive speciali sono in file separati per carta:

- `michele-passives.ts`
- `michele-bruno-passives.ts`
- `stepan-cesarini-passives.ts`
- `antonio-passives.ts`
- `ugo-cesarini-passives.ts`
- `roster-passives.ts`

### 3. Persistenza (`lib/save.ts`, `lib/storage.ts`)

`lib/save.ts` è puro: schema, default, `parseSave`, riparazione, serializzazione.
`lib/storage.ts` è l'unico punto che parla con `localStorage`:

- `loadOrMigrate` legge `cardGame`, migra le chiavi legacy o crea un nuovo
  salvataggio;
- `SaveSession` espone `persist`, `exportBackup`, `exportRecovery` e
  `importBackup`;
- `loadGameSave` conserva una copia di un contenuto illeggibile prima di
  riparare;
- il Web Lock `cardGame.writer` è gestito da `lib/tab-lock.ts` e da
  `GameProvider`.

I dettagli sono in [07 · Salvataggi](07-salvataggi.md).

### 4. Stato React (`components/GameProvider.tsx`)

`GameProvider` è l'unico contesto di gioco. Al mount:

1. acquisisce il lock esclusivo `cardGame.writer`;
2. crea lo store con `getBrowserStorage(window)`;
3. pubblica lo snapshot iniziale;
4. si iscrive agli aggiornamenti;
5. aggiorna le task ogni 30 secondi, al focus e alla visibility change.

Se il lock non è disponibile, mostra l'attesa. Se lo storage è negato, mostra
la sessione temporanea. Se il salvataggio cambia in un'altra scheda, lo store
entra in conflitto e blocca le scritture.

### 5. UI

Le schermate "Risonanza" sono componenti client. Non calcolano ricompense né
danni: leggono lo snapshot e chiamano i metodi dello store. Le eccezioni
consentite sono i calcoli di presentazione (barre, formattazione, anteprime
delle statistiche), che non modificano il salvataggio.

`components/Battle.tsx` è il componente più grande: orchestra timer, log,
animazioni, trasformazioni, cue e chiamate a `applyBattleOutcome`. La logica di
danno e passive resta nei resolver puri.

## Ciclo di vita di una mutazione

Esempio: evocazione x1.

```text
UI: Evoca ×1
  → GameStore.summon(1)
  → state.spend(save, 50)
  → pullOne(rng)
  → state.addCards(...)
  → advanceDailyTasks(...)
  → commit(next, true)
  → SaveSession.persist(next)
  → localStorage.setItem('cardGame', serializeSave(next))
  → snapshot aggiornato → React render
```

`commit` aggiorna lo stato solo dopo una scrittura riuscita, quando la
persistenza è richiesta. Se la scrittura fallisce, lo store segnala il problema
e non finge che il progresso sia salvato. Le operazioni di sola lettura non
scrivono.

## Combattimento e arena

### Resolver React

Il combattimento è un duello a turni:

- `components/Battle.tsx` gestisce lo stato locale dello scontro, i timer e la
  presentazione;
- `lib/game/battle.ts` calcola statistiche, danno e ricompense;
- i resolver delle passive trasformano lo stato locale;
- `applyBattleOutcome` è l'unico confine degli effetti persistenti: prova,
  vittoria, sconfitta, XP, Fragment, pozioni, drop, task.

Il combattimento **non** è un secondo gioco dentro Godot. Un cambio di danno o
di regola deve stare nei resolver React; l'arena riceve solo snapshot.

### Ponte Godot

`lib/godot-battle.ts` definisce:

```ts
interface GodotPacket {
  protocol: 1;
  session: string;
  revision: number;
  type: 'snapshot';
  snapshot: LiveBattleSnapshot;
}
```

- L'host React è l'unica autorità sul tempo (`nowMs`), sui turni e sull'esito.
- L'iframe riceve snapshot ogni 50 ms quando è pronto.
- Il messaggio di risposta accettato è solo `{protocol:1, session, type:'ready'|'error'}`.
- La sessione e l'origine sono verificate; un messaggio di un'altra origine o
  con campi extra viene ignorato.
- Se l'iframe non risponde entro 40 secondi, l'arena va in errore e la vista
  React resta disponibile.
- `supportsGodotBattle(card, enemy, zone)` decide il matchup. Oggi: 4 carte,
  2 nemici, 6 zone (`foresta`, `città`, `torre`, `lungomare`, `trono`, `prova`).
- `GodotViewLifecycle` gestisce tentativi, retry e StrictMode; `PauseReasons`
  evita che la chiusura di una pausa riattivi il combattimento mentre un'altra
  pausa è ancora attiva.

Il runtime è in `public/battle-2d/<id>/`, con `manifest.json` che elenca file,
hash e byte. `tools/godot/package_core.mjs` verifica il manifest e i file. La
build Next richiama `checkWeb` in fase di produzione: un runtime manomesso o
incompleto blocca la build.

## Asset

`lib/assets.ts` centralizza i percorsi:

```ts
imageUrl(cardName)  // /images/<nome>.png, eccezione Michele Castaldo
soundUrl(cardName)  // /sounds/<nome>.mp3
```

Le immagini delle carte sono in `public/images/`, i suoni in `public/sounds/`.
Le mappe sono in `public/images/battle-maps/` e nel catalogo
`lib/data/battle-maps.json`. I font locali sono in `public/fonts/`.

L'arena ha asset propri in `godot/assets/`; il pacchetto web viene esportato in
`public/battle-2d/`. Il runtime attivo è **uno solo**; le build storiche sono
state rimosse e documentate in [ARCHIVE-BUILDS.md](../ARCHIVE-BUILDS.md).

## Build e controlli

```sh
npm run typecheck      # tsc --noEmit
npm test               # Node test runner
npm run check:public   # budget public/ e build orfane
npm run check:runtime  # hash del runtime Godot
npm run build          # Next production + checkWeb
```

`next.config.mjs` verifica il runtime Godot (`checkWeb`) durante la build di
produzione, imposta `outputFileTracingRoot` e configura gli header di sicurezza
(`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`). `vercel.json`
disabilita i deploy Git automatici. La CI GitHub Actions
(`.github/workflows/verify.yml`) esegue typecheck, test, controlli, build e
smoke test E2E su push e pull request.

## Mappa dei file principali

| File | Se devi… |
|---|---|
| `lib/data/cards.ts` | Cambiare catalogo, rarità o descrizioni |
| `lib/data/zones.ts` | Cambiare zone, boss, reward |
| `lib/data/enemies.ts` | Cambiare nemici o override |
| `lib/game/battle.ts` | Cambiare danno, XP, sconfitta |
| `lib/game/state.ts` | Cambiare una mutazione del salvataggio |
| `lib/storage.ts` | Cambiare backup, import o migrazione |
| `components/Battle.tsx` | Cambiare orchestrazione o presentazione |
| `lib/godot-battle.ts` | Cambiare protocollo o snapshot |
| `components/GodotBattleView.tsx` | Cambiare caricamento e fallback arena |
| `tools/godot/package_web.mts` | Rigenerare o verificare il runtime |
| `scripts/check-public-budget.mjs` | Cambiare le regole del budget |

## Regole per modificare senza rompere

1. **Un solo confine per il salvataggio.** Non scrivere `localStorage` da
   componenti o resolver. Usa lo store.
2. **Le regole restano pure.** Niente `Date.now()`, `Math.random()` implicito o
   DOM nei resolver: passa `clock` e `rng`.
3. **La presentazione non decide.** Non far dipendere HP, drop o esito da
   animazioni o misure CSS.
4. **Il ponte è versionato.** Un cambio di forma dello snapshot richiede un
   aggiornamento coordinato di host, runtime e test; non cambiare `protocol` in
   silenzio.
5. **Il runtime è un artefatto.** Non modificare i file dentro
   `public/battle-2d/<id>/` a mano: rigenera il pacchetto e lascia che il
   manifest cambi.
6. **Un lotto, una verifica.** Non mescolare schema, combattimento e restyling
   nello stesso commit.
7. **Documenta i limiti.** Se una cosa non è coperta da test o browser reale,
   scrivilo in [Problemi noti](KNOWN-ISSUES.md).
