# 11 · Release

## Prerequisiti

| Strumento | Versione | Serve per |
|---|---|---|
| Node.js | **24.x** | sviluppo, test, build |
| npm | incluso in Node | dipendenze |
| Git | qualsiasi recente | storia e pubblicazione |
| Godot | **4.7.2** | solo per modificare o riesportare l'arena |
| Template Web Godot | `web_nothreads_*` | solo export arena |

`.nvmrc` contiene `24`; `package.json` dichiara `engines.node >= 24`. Le
dipendenze sono poche e bloccate dal `package-lock.json`: Next 15, React 19,
TypeScript, `tsx` e Vercel Analytics. Non ci sono servizi, database o variabili
d'ambiente obbligatorie.

Godot **non** serve per compilare il sito: il runtime Web è già versionato in
`public/battle-2d/<hash>/`. Serve solo se cambi scene, script, sprite o mappe
dell'arena.

## Setup locale

```sh
git clone https://github.com/t3rzo/CardGameAmici.git
cd CardGameAmici
npm ci
npm run dev
```

Il sito è su `http://localhost:3000`. La prima apertura crea un salvataggio
nuovo nel browser; per le prove usare un profilo dedicato, non il salvataggio
personale.

### Clone veloce

Il repository completo è pesante per via della storia degli asset e delle
vecchie build Arena. Per consultare o compilare il sito:

```sh
git clone --depth 1 https://github.com/t3rzo/CardGameAmici.git
```

Per lavorare su storia, provenienza o ripristino di file rimossi serve il clone
completo.

## Verifica prima della pubblicazione

Eseguire nell'ordine, dal repository pulito:

```sh
npm ci
npm run typecheck
npm test
npm run check:public
npm run check:runtime
npm run build
```

Criteri di accettazione:

- `typecheck` senza errori;
- `npm test` con **0 fallimenti**;
- `check:public` entro il budget e senza build orfane;
- `check:runtime` con tutti i file e gli hash del manifest;
- `build` Next completata, inclusa la verifica `checkWeb`;
- nessuna modifica a `vercel.json` (`git.deploymentEnabled: false`);
- nessun file di salvataggio o asset personale nel diff.

La build di produzione richiama `checkWeb` da `next.config.mjs`: se il runtime
Godot è incompleto o manomesso, la build fallisce anche invocando Next
direttamente. Non aggirare il controllo: rigenerare il pacchetto.

## Build locale

```sh
npm run build
npm run start
```

`next start` serve la build su `http://localhost:3000`. Non è configurato un
export statico: il progetto usa il server Next anche se non ha API route.

## Arena Godot

### Quando rigenerarla

Solo se cambiano:

- scene, script o asset in `godot/`;
- sprite o animazioni esportati;
- mappe condivise;
- protocollo o snapshot in `lib/godot-battle.ts`.

### Procedura

```sh
# 1. importare il progetto
"$GODOT_BIN" --headless --path godot --editor --import

# 2. eseguire le suite Godot
"$GODOT_BIN" --headless --path godot --script res://tests/run.gd -- --suite all

# 3. verificare il riferimento React/Godot
node --import tsx --test tests/godot-reference.test.ts

# 4. esportare e impacchettare il runtime Web
node --import tsx tools/godot/package_web.mts

# 5. verificare hash e manifest
npm run check:runtime
```

Su Windows il binario è `Godot_v4.7.2-stable_win64.exe` (o il nome della build
installata); il progetto non presume un percorso fisso. I template devono essere
quelli **single-threaded** (`web_nothreads_release.zip` e debug).

Il packaging crea `public/battle-2d/<hash>/` con `manifest.json`. Il vecchio
runtime va rimosso solo dopo che il nuovo è verificato e referenziato. La build
Next usa il manifest attivo: non modificare i file del runtime a mano.

## Pubblicazione su GitHub

`main` è il ramo canonico. Il flusso richiesto è:

```sh
git switch -c work/<lotto>
# implementazione + test + memoria
git add -A
git commit -m "<tipo>: <descrizione>"

git switch main
git merge --no-ff work/<lotto>
npm run typecheck && npm test && npm run build
git push origin main
```

Regole:

- un solo push del lotto verificato, senza secondi push di sole note;
- niente force push, niente rewrite della storia;
- non cancellare branch o PR di altre persone;
- prima del push controllare `vercel.json`;
- dopo il push verificare SHA remoto e stato GitHub, senza dichiarare
  aggiornato il sito Vercel.

## Vercel

Il progetto Vercel è `gachamico`, team `GachaCardGameFriends`, dominio
`https://gachamico.vercel.app`. `vercel.json` contiene:

```json
{
  "git": { "deploymentEnabled": false }
}
```

Questo significa che **un push su GitHub non aggiorna il sito**. Il deploy è
manuale e richiede un'autorizzazione esplicita dell'utente. Non usare comandi
Vercel, non cambiare dominio, team, accessi o impostazioni del pannello.

Se il deploy è autorizzato:

1. verificare che il commit su `main` sia quello testato;
2. eseguire il deploy manuale dal pannello o con la CLI già autenticata;
3. attendere lo stato `READY` e l'alias di produzione;
4. verificare le route principali e gli asset rispetto al locale;
5. registrare SHA, deployment ID e alias;
6. non riattivare i deploy Git automatici.

Senza autorizzazione, il lavoro resta su GitHub e il sito non cambia.

## `.vercelignore`

Non vengono caricati sul sito:

```text
/art/
/godot/
/docs/
/tests/
/.superpowers/
/.tools/
/.forge/
/.agents/
/.codex/
```

`public/` sì: immagini, audio, font e runtime Arena sono serviti al browser.
`lib/`, `components/`, `app/` e i file di configurazione fanno parte della
build.

## Cache e asset

- Le immagini e gli audio hanno nomi stabili; se sostituisci un file con lo
  stesso nome, la CDN può servire la versione vecchia fino alla scadenza.
- Il runtime Arena è sotto un percorso con hash: un nuovo pacchetto non entra
  in conflitto con quello vecchio.
- Non aggiungere query string casuali per forzare la cache: rinomina o
  versiona l'asset.
- Dopo un deploy verificato, controllare almeno un'immagine, un MP3 e il
  runtime Arena sul dominio pubblico.

## Rollback

### Codice

Un rollback è un nuovo commit che ripristina lo stato precedente, non un force
push. Se il problema è solo di deploy, Vercel permette di ripromuovere un
deployment precedente; l'operazione va autorizzata e registrata.

### Salvataggi

Un deploy non tocca `localStorage`: i salvataggi restano nel browser. Un
rollback del codice può però rendere illeggibile uno schema più nuovo. Per
questo:

- non aumentare `version` senza migrazione e test;
- conservare sempre export e copia di recupero prima di un cambio schema;
- se il sito torna a una versione vecchia, avvisare gli utenti di esportare il
  salvataggio prima del deploy.

### Arena

Se il runtime nuovo rompe l'arena, il fallback React resta disponibile. Per
tornare indietro: ripristinare il pacchetto precedente e il manifest, eseguire
`check:runtime` e rifare la build. Non modificare gli hash a mano.

## Dopo la pubblicazione

1. Aprire `/hub`, `/summon`, `/gallery`, `/collection`, `/battle` sul dominio
   pubblico.
2. Controllare la console: nessun errore rosso bloccante.
3. Evocare una carta con un salvataggio di prova e verificare la scrittura.
4. Esportare il salvataggio e reimportarlo.
5. Aprire un matchup Arena supportato e uno non supportato.
6. Provare il layout mobile in landscape.
7. Registrare esito, data, SHA e deployment.

## Cosa non fare

- Non pubblicare con test rossi o build non eseguita.
- Non dichiarare un deploy eseguito senza SHA e stato `READY`.
- Non riattivare i deploy Git automatici.
- Non cambiare il progetto Vercel o il dominio.
- Non caricare `art/`, `godot/` o `docs/` sul sito.
- Non usare un salvataggio reale per le prove di release.
- Non forzare la cache rinominando asset senza aggiornare i riferimenti.
