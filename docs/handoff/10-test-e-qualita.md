# 10 · Test e qualità

## Cosa viene verificato

Il progetto ha **72 file di test Node** (oltre 6.300 righe) e **11 suite
Godot**. I test coprono le regole pure, il salvataggio, il ponte con l'arena e
alcune viste renderizzate. Non sostituiscono una prova su un telefono fisico o
un browser reale.

Stato verificato al 1 dicembre 2026:

| Controllo | Comando | Esito |
|---|---|---|
| Test Node | `npm test` | **525/525** |
| TypeScript | `npm run typecheck` | pulito |
| Runtime Arena | `npm run check:runtime` | **9/9** file, hash SHA-256 |
| Budget pubblico | `npm run check:public` | **221,1 MB**, nessuna build orfana |
| Build Next | `npm run build` | completata |
| CI GitHub Actions | workflow `verify` | verde su `work/ci-verify` (run `46756985702`) |
| Suite Godot | manuale, Godot 4.7.2 | non eseguita in questo handoff |

## Comandi

```sh
npm ci
npm run check:readme
npm run typecheck
npm test
npm run check:public
npm run check:runtime
npm run build
```

`npm run verify` esegue la stessa sequenza in un solo comando. La CI usa gli
stessi script su push e pull request.

Per i test Godot serve un'installazione locale di Godot 4.7.2 e i template web:

```sh
GODOT_BIN="$PWD/.tools/godot/Godot.app/Contents/MacOS/Godot"
"$GODOT_BIN" --headless --path godot --editor --import
"$GODOT_BIN" --headless --path godot --script res://tests/run.gd -- --suite all
```

Su Windows il percorso del binario cambia; il progetto non presume che Godot
sia installato.

## Aree coperte

### Salvataggio e recupero

File principali: `save.test.ts`, `store.test.ts`, `migrate.test.ts`,
`backup.test.ts`, `import.test.ts`, `tab-lock.test.ts`.

Coprono:

- schema v1, default, riparazione per campo;
- chiavi legacy e priorità;
- storage negato e sessione temporanea;
- conflitto tra schede;
- export del testo esatto;
- import validato, limite 1 MB, campi mancanti e sconosciuti;
- copia `beforeImport`, puntatore di recupero e rollback;
- gacha obsoleto e stato non persistito.

### Combattimento

File principali: `battle.test.ts`, `battle-stats.test.ts`,
`battle-rewards.test.ts`, `battle-commands.test.ts`,
`battle-timeline.test.ts`, `player-actions.test.ts`, `shield.test.ts`,
`trap.test.ts`, `training-battle.test.ts`, `advanced-zones.test.ts`,
`enemy-stats.test.ts`.

Coprono:

- formula del danno, critico, minimo 3;
- HP ×5 del giocatore;
- iniziativa e alternanza dei turni;
- Rapidità e azioni multiple;
- fuga e risposta nemica;
- boss, pool, override di zona;
- XP, livello singolo, sconfitta e perdita del 10%;
- pozione e drop equipaggiamento;
- prova senza conseguenze;
- doppio KO.

### Passive

File principali: `michele-passives.test.ts`, `michele-bruno-passives.test.ts`,
`stepan-cesarini-passives.test.ts`, `antonio-passives.test.ts`,
`ugo-cesarini-passives.test.ts`, `roster-passives.test.ts`,
`character-passives.test.ts`, `passive-balance.test.ts`,
`passive-stress.test.ts`, `passive-tuning.test.ts`,
`passive-feedback.test.ts`, `passive-sprite-cues.test.ts`.

Coprono le soglie, i contatori, i limiti, le cure, i riflessi, le trasformazioni
e i cue di presentazione. I test di bilanciamento sono simulazioni PvE: **non**
dimostrano un roster PvP bilanciato.

### Catalogo, gacha, equipaggiamento

File principali: `gacha.test.ts`, `banner-rates.test.ts`,
`collection.test.ts`, `card-stats.test.ts`, `card-access.test.ts`,
`equipment-effects.test.ts`, `equipment-ownership.test.ts`,
`equipment-stats.test.ts`, `stat-names.test.ts`, `unicode.test.ts`.

Coprono:

- pesi e garanzia x10;
- carte e rarità;
- possesso per chiave propria;
- punti collezione;
- bonus e copie disponibili;
- nomi canonici ASCII e assenza di accenti scomposti nei sorgenti.

### Arena e protocollo

File principali: `godot-battle.test.ts`, `godot-progression.test.ts`,
`godot-reference.test.ts`, `godot-web-package.test.ts`,
`godot-web-shell.test.ts`, `michele-sprites.test.ts`,
`ugo-domain-impact.test.ts`, `ugo-finisher.test.ts`.

Coprono:

- snapshot, revisione, sessione e origine;
- supporto ai matchup;
- tempo dell'host e contatto dei cue;
- integrità del manifest e dei file;
- riferimento tra React e Godot;
- casi di dominio, jackpot e trasformazione.

Le suite Godot vere e proprie (`godot/tests/run.gd`) verificano shell, regole,
presentazione, live, Michele, Antonio, duo, cast, locomotion e passive sprite.
Non girano su Node: richiedono Godot.

### UI e asset

File principali: `daily-tasks-ui.test.ts`, `battle-rewards-ui.test.ts`,
`assets.test.ts`, `safe-image.test.ts`, `card-audio.test.ts`,
`scene-audio.test.ts`, `ugo-audio.test.ts`, `theme-document.test.ts`,
`pasta-rain.test.ts`.

Alcune viste sono renderizzate con `react-dom/server` e controllate come HTML
statico. Non è un test end-to-end del browser: non misura layout, idratazione,
focus o animazioni reali.

## Test manuali consigliati

Prima di un rilascio:

1. **Desktop** a 1440×1000 e 1280×720: hub, evocazioni, galleria, scheda carta,
   collezione, battaglia React.
2. **Mobile** a 390×844 e 844×390: hub, navigazione, scheda carta e battaglia
   in landscape.
3. **Arena Godot**: Ugo/Matteo in Foresta e Città; attacco, risposta,
   trasformazione, dominio, jackpot e ritorno alla vista React con runtime
   spento.
4. **Salvataggio**: nuovo salvataggio, export, import, recovery, conflitto tra
   schede, storage negato.
5. **Gacha**: x1, x10, saldo insufficiente, duplicati, task.
6. **Prova**: nessun premio, nessuna perdita XP, nessuna task.
7. **Console**: nessun errore rosso bloccante; gli avvisi noti vanno annotati.

## Come è stata prodotta questa documentazione

- I dati di carte, passive, equipaggiamento, zone e nemici vengono letti dal
  codice con `scripts/handoff-data.mts`, non copiati a mano.
- `docs/handoff/03-carte.md` e `docs/handoff/data/game-data.json` si rigenerano
  con `npm run handoff:data`.
- Gli screenshot e le GIF sono stati catturati in Chrome headless con un
  **salvataggio sintetico** su un profilo temporaneo, mai con un salvataggio
  reale.
- Le immagini sono state ridimensionate e compresse; le GIF sono brevi loop
  dimostrativi, non trailer.
- I test citati sono stati eseguiti davvero. Ciò che non è stato eseguito è
  indicato come limite.

## Limiti di qualità noti

- Nessuna CI: i controlli sono manuali.
- Nessun test end-to-end con browser reale nella suite.
- Nessuna certificazione su iPhone/Android fisici.
- Nessuna misura automatica di FPS, memoria o battery drain.
- Nessun audit di accessibilità completo (axe o simile).
- Nessun test di rete reale per Google Fonts o Vercel Analytics.
- Le suite Godot non sono eseguibili senza il binario e i template locali.
- La copertura del codice non è misurata.
- I test di bilanciamento non certificano il PvP.

## Regola per i nuovi test

Ogni correzione di regola o salvataggio deve avere un test che **fallisce prima**
e passa dopo. Un test che non può fallire non prova nulla. Se una modifica non è
testabile in Node, va verificata in browser e il limite va scritto qui e in
[Problemi noti](KNOWN-ISSUES.md).
