# 09 · Asset e stile

## Direzione visiva

Lo stile attivo è una miscela controllata di **ritratto illustrato**, interfaccia
editoriale scura e arena cinematografica:

- fondo blu notte (`#080c24`), pannelli blu-vetro (`#151c3b`), testo avorio
  (`#f3ecdd`) e argento (`#abb4d2`);
- oro caldo (`#f5ce87`) per azioni primarie, focus e dettagli;
- ametista (`#ac95ff`) per accenti e stati passivi;
- cornici con gradiente corallo/oro/ciano e aura per rarità;
- tipografia **Unbounded** per titoli e **Figtree** per testo corrente, con
  Anton/Bangers/Black Ops per le vecchie viste;
- grana, alone e gradienti lenti, ma niente rumore che renda illeggibili i
  dati.

Il tono è affettuoso e ironico, non aziendale. Le card descrivono persone reali
del gruppo; i nomi, i ritratti e le battute non vanno normalizzati o
"professionalizzati" senza una richiesta esplicita.

## Cosa è attivo e cosa è archivio

| Area | Stato | Note |
|---|---|---|
| `art/illustrated-cast` | **attivo** | Master, contatti e clip del cast illustrato |
| `art/higgsfield-duo` | **attivo** | Ugo e Cesarini, una carta con due corpi |
| `art/stage-maps` | **attivo** | Sorgenti delle 11 ambientazioni |
| `art/release-default-sprites` | **attivo** | Set di riserva per il renderer |
| `art/michele-castaldo` | **archivio** | Pixel art storica, preservata |
| `art/ugo-cesarini` | **archivio** | Pixel art storica, preservata |
| `art/mario-postongino` | **archivio** | Pixel art storica, preservata |
| `art/matteo-iazzetta` | **archivio** | Pixel art storica, preservata |
| `art/combat-footwork` | **archivio** | Footwork storico, preservato |
| `art/archive` | **archivio** | Asset pubblici non usati e provenienza |

Le cartelle di pixel art non sono morte: sono la provenienza storica del cast.
**Non cancellarle** per fare spazio. Il `.vercelignore` esclude `art/` dal
deploy, quindi non pesano sul sito pubblico.

## Il cast illustrato

`art/illustrated-cast/` contiene:

- `antonio/`, `bruno/`, `mario/`, `matteo/`, `michele/`, `michele-bruno/`;
- master, frame di contatto, clip `.mp4`, metadati di direzione, timing e QA;
- `README.md` e `provenance.json` per ricostruire la produzione.

`art/higgsfield-duo/` contiene Ugo e Cesarini: due corpi distinti, **una sola
carta**, una sola barra vita e un solo esito. Gli attacchi sono alternati; il
compagno resta in guardia mentre l'altro colpisce.

Regole visive del duo:

- i due corpi non sono due combattenti;
- non hanno HP separati;
- la sconfitta è condivisa;
- i frame di contatto sono allineati all'attacco, non al centro della cella;
- il ritorno in guardia segue la direzione effettiva, senza corsa sul posto.

## Asset serviti al browser

### Ritratti

`public/images/` contiene 25 ritratti di carta più extra di scena:

- `Michele Castaldo` usa `michele-original.png` per scelta esplicita;
- gli altri usano `/images/<nome>.png`, con `encodeURIComponent`;
- `placeholder.svg` è il fallback;
- le immagini extra (`michele-risveglio.png`, `antonio-rinforzi.jpg`,
  `ugo-domain-hands.png`, `Pasta.png`) sono usate da trasformazioni e passive.

I nomi dei file devono restare allineati ai nomi delle carte. Rinominare una
carta senza rinominare file e salvataggio ne interrompe il ritratto e l'audio.

### Mappe

Le 11 mappe sono in `public/images/battle-maps/` (circa 5,2 MB) e sono
referenziate da `lib/data/battle-maps.json` con:

```json
{
  "id": "foresta-normal",
  "src": "/images/battle-maps/foresta-normal.png",
  "godotTexture": "res://assets/battle/maps/foresta-normal.png",
  "sha256": "…"
}
```

Sono **presentazione**. Il catalogo non contiene HP, rarità o ricompense: il
resolver passa `isBoss` e la mappa giusta viene scelta.

### Audio

`public/sounds/` contiene 15 MP3 di carta; 10 carte non hanno audio. In
`public/audio/` ci sono effetti e clip di sistema (evocazione, attacco, colpo,
vittoria, sconfitta, trasformazione, dominio). Il combattimento può essere
silenziato e il volume regolato.

L'audio delle carte è opzionale: il pulsante compare solo se il file esiste. Un
MP3 mancante non deve bloccare la scheda. I nomi seguono lo stesso schema dei
ritratti.

### Font

`public/fonts/` contiene Anton, Bangers e Black Ops One con le rispettive
licenze OFL. Il layout Risonanza carica anche Unbounded e Figtree da Google
Fonts tramite `<link>`; senza rete il testo usa i fallback di sistema. Questo è
un limite noto dell'anteprima offline, non del gioco in produzione.

## Pipeline degli asset

### Ritratti e illustrazioni

1. Il master viene prodotto o rifinito con gli strumenti registrati in
   `CREDITS.md` (host image generation, Seedance/Higgsfield, montaggio manuale).
2. La provenienza (prompt, hash, modello, costo se esposto) va in
   `provenance.json` o nel README della cartella.
3. Il master resta in `art/`; solo la versione necessaria finisce in
   `public/images/`.
4. Il nome pubblico deve coincidere con il nome carta.
5. Verifica visiva: volto, corpo, mani, ritaglio, coerenza con la carta.

Non inventare un modello, un costo o un'autorizzazione. Se un dato non è
disponibile, si registra `null` o "non esposto".

### Arena Godot

Il flusso completo è in `tools/godot/`:

1. estrazione dei frame dagli atlas o dai video;
2. preparazione delle clip e dei metadati;
3. import in Godot;
4. test delle suite Godot;
5. export Web con template `web_nothreads_*`;
6. packaging in `public/battle-2d/<id>/`;
7. `manifest.json` con SHA-256 e byte;
8. `npm run check:runtime` e build Next.

Comandi di riferimento (con Godot 4.7.2 locale in `.tools/godot/`):

```sh
node --import tsx tools/godot/export_reference.mts
"$GODOT_BIN" --headless --path godot --editor --import
"$GODOT_BIN" --headless --path godot --script res://tests/run.gd -- --suite all
node --import tsx --test tests/godot-reference.test.ts
node --import tsx tools/godot/package_web.mts
npm run check:runtime
```

Il progetto Godot usa GDScript tipizzato, renderer Compatibility e template
**single-threaded**. Il runtime web è un artefatto: non modificare i file
dentro `public/battle-2d/<hash>/` a mano.

### Mappe

Le sorgenti stanno in `art/stage-maps/` con `raw/`, `revisions/`, `prompts/`,
`stages/`, `provenance.json`, `plan.json`, `qa-findings.json`. La pipeline
`tools/godot/package_stage_maps.py` applica un fattore uniforme, ritaglia e
riduce a 640×360. Il catalogo `lib/data/battle-maps.json` è la fonte condivisa
tra React e Godot. Non allargare le soglie di QA per nascondere un difetto.

## Pixel art storica

Le cartelle storiche contengono atlas, frame, palette, QA e README. Non sono
servite al browser e non vanno "ottimizzate" o cancellate. Se serve spazio:

- si archivia in `art/archive/`, con provenienza;
- si documenta in `art/archive/README.md`;
- non si tocca il pixel art del cast.

Il repository completo è pesante (oltre 1 GB con la storia Git): per un clone
veloce usare `--depth 1`, ma per lavorare sugli asset serve la storia completa.

## Come aggiungere o sostituire un asset

### Un ritratto

1. Aggiungi il file in `public/images/` con il nome esatto della carta.
2. Verifica `imageUrl` (eccezione Michele Castaldo).
3. Controlla proporzioni 4:5, volto leggibile, sfondo trasparente o coerente.
4. Prova la scheda galleria, la vetrina, la collezione e il combattimento.
5. Non cambiare il nome della carta per far combaciare il file.

### Un suono

1. Aggiungi `/public/sounds/<nome>.mp3`.
2. Verifica che il player compaia e che il file sia servito.
3. Non aggiungere audio pesanti o non compressi: il salvataggio non li contiene,
   ma la pagina sì.
4. Aggiorna `docs/handoff/data/game-data.json` con `npm run handoff:data`.

### Una mappa

1. Aggiungi il PNG in `public/images/battle-maps/`.
2. Aggiorna `lib/data/battle-maps.json` con id, `src`, `godotTexture`, SHA-256.
3. Se la mappa serve Godot, copiala in `godot/assets/battle/maps/` e rigenera
   il pacchetto.
4. Verifica la scena normale e boss.
5. Aggiungi o aggiorna il test delle mappe.

### Un'animazione arena

1. Non generare nulla senza una scelta esplicita del personaggio/passiva e
   un'autorizzazione al modello richiesto.
2. Segui `docs/SPRITE-STANDARD.md`.
3. Registra provenienza e QA.
4. Esegui le suite Godot e il test di riferimento.
5. Rigenera il runtime e verifica gli hash.
6. Prova il fallback React con il runtime spento.

## Cosa non fare

- Non usare immagini o audio di terzi senza licenza.
- Non rimuovere i crediti o il notice.
- Non cambiare i nomi delle carte per comodità di file.
- Non inserire asset pesanti in `public/` senza misurare il budget.
- Non modificare il runtime Godot a mano.
- Non cancellare pixel art o provenienza.
- Non dichiarare un'animazione "pronta" senza QA e revisione visiva.
- Non usare un salvataggio reale per le prove visive.
