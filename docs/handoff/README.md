# Dossier CardGameAmici

> Handoff completo del progetto: prodotto, regole, carte, mondi, economia,
> salvataggi, architettura, asset, test e pubblicazione.
>
> Destinatario: **t3rzo**, unico sviluppatore e titolare del progetto.
> Lingua: italiano. Ultimo aggiornamento: **1 dicembre 2026**.

## In 5 minuti

**Gioca online:** [gachamico.vercel.app](https://gachamico.vercel.app).

CardGameAmici è un gacha singleplayer a turni ambientato nel gruppo di amici.
Si evocano 25 carte, si costruisce la propria compagnia, si equipaggiano gli
Amici e si affrontano cinque zone più un combattimento di prova. Il combattimento
usa **solo attacchi normali e passive automatiche**: non ci sono menu di mosse
speciali, Guardia/Finta o controlli in tempo reale.

- **Stack:** Next.js 15, React 19, TypeScript, Godot 4.7.2 per l'arena opzionale.
- **Salvataggio:** `localStorage`, chiave `cardGame`, schema v1, nessun server.
- **Catalogo:** 25 carte, 54 passive, 17 oggetti, 5 zone, 8 nemici, 4 task giornalieri.
- **Arena 2D:** attiva per 4 carte × 2 nemici × 2 zone; gli altri scontri usano la vista React.
- **Licenza:** proprietaria, tutti i diritti riservati. Vedi [LICENSE](../../LICENSE).

## Da dove iniziare

| Se devi… | Leggi |
|---|---|
| Capire cosa è il gioco e a che punto è | [01 · Prodotto](01-prodotto.md) |
| Giocare o spiegare le schermate | [02 · Guida al gioco](02-guida-gioco.md) |
| Conoscere tutte le carte e le passive | [03 · Le 25 carte](03-carte.md) |
| Capire un combattimento nel dettaglio | [04 · Combattimento](04-combattimento.md) |
| Vedere zone, nemici, mappe e ricompense | [05 · Mondi e nemici](05-mondi-e-nemici.md) |
| Capire Fragment, gacha, equipaggiamento e task | [06 · Economia e progressione](06-economia-e-progressione.md) |
| Salvare, esportare, importare o recuperare | [07 · Salvataggi](07-salvataggi.md) |
| Toccare il codice senza rompere il ponte Godot | [08 · Architettura](08-architettura.md) |
| Disegnare, animare o sostituire asset | [09 · Asset e stile](09-asset-e-stile.md) |
| Eseguire test e capire cosa è verificato | [10 · Test e qualità](10-test-e-qualita.md) |
| Compilare, esportare e pubblicare | [11 · Release](11-release.md) |
| Sapere cosa è futuro e cosa è già fatto | [12 · Roadmap](12-roadmap.md) |
| Tradurre un termine del gruppo | [13 · Glossario](13-glossario.md) |
| Evitare le trappole note | [Problemi noti](KNOWN-ISSUES.md) |
| Fare il primo giro di verifica | [Checklist](CHECKLIST.md) |

## Mappa del dossier

```text
docs/handoff/
  README.md                  questo file
  01-prodotto.md             pitch, principi, stato
  02-guida-gioco.md          schermate, flussi, comandi
  03-carte.md                catalogo completo generato dal codice
  04-combattimento.md        turni, danni, passive, casi limite
  05-mondi-e-nemici.md       zone, nemici, mappe, ricompense
  06-economia-e-progressione.md  gacha, Fragment, equip, task, XP
  07-salvataggi.md           schema v1, backup, import, recupero
  08-architettura.md         moduli, store, ponte Godot
  09-asset-e-stile.md        cast illustrato, pixel art, pipeline
  10-test-e-qualita.md       suite Node e Godot, QA, limiti
  11-release.md              setup, build, export, deploy manuale
  12-roadmap.md              obiettivi futuri e decisioni aperte
  13-glossario.md            termini italiani e slang
  KNOWN-ISSUES.md            limiti e difetti accettati
  CHECKLIST.md               primo giorno e pre-release
  index.html                 dossier offline con galleria media
  data/game-data.json        snapshot macchina-leggibile
  media/                     screenshot, GIF, video, contatti
```

## Media

La galleria navigabile è [index.html](index.html): si apre offline e mostra tutti
gli scatti con le didascalie. Le immagini sono state catturate con un salvataggio
sintetico, mai con un salvataggio reale.

### Evocazione x10

![Rituale e rivelazione di un'evocazione x10](media/evocazione-x10.gif)

### Attacco nell'arena Godot

![Attacco normale di Ugo e Cesarini nell'arena](media/attacco-arena.gif)

| File | Cosa mostra |
|---|---|
| `media/logo.png` | Logo del progetto, ricostruito dal brand dell'interfaccia |
| `media/hub-desktop.png` | Hub a 1440×1000, rotazione in pausa |
| `media/evocazioni-desktop.png` | Evocazioni x1 e x10 |
| `media/galleria-desktop.png` | Catalogo e ricerca |
| `media/scheda-ugo.png` | Scheda di Ugo e Cesarini |
| `media/collezione-desktop.png` | Compagnia completa |
| `media/salvataggi-backup.png` | Export, import e recupero |
| `media/salvataggi-dettaglio.png` | Dettaglio di backup, import e copia precedente |
| `media/task-giornalieri.png` | Task giornalieri |
| `media/combattimento-react.png` | Combattimento React, Torre del Cazzeggio |
| `media/combattimento-arena.png` | Arena Godot, Foresta di Marzabot |
| `media/hub-mobile.png` | Hub mobile 390×844 |
| `media/combattimento-mobile.png` | Arena mobile 844×390 |

## Stato verificato al 1 dicembre 2026

| Verifica | Risultato |
|---|---|
| Test Node | **525/525** passati (`npm test`) |
| Smoke test E2E | **4/4** in Chromium (`npm run test:e2e`) |
| Suite Godot | **11** (`godot/tests/run.gd`, `--suite all`) |
| Runtime Arena | `6d924aa04713f73b`, **9/9** file verificati SHA-256 |
| Build Arena in `public/` | **1** attiva su 20 storiche |
| `public/` | **221,1 MB** (era 1.568,4 MB) |
| Catalogo | 25 carte, 54 passive, 25 ritratti, 15 audio |
| Copertura Arena | 4 carte, 2 nemici, 2 zone |
| Deploy automatico | **disattivato** (`vercel.json`) |

## Comandi rapidi

```sh
npm ci                    # installa le dipendenze
npm run dev               # sviluppo su http://localhost:3000
npm run typecheck         # TypeScript
npm test                  # 525 test Node
npm run check:public      # budget public/ e build orfane
npm run check:runtime     # SHA-256 del runtime Godot
npm run handoff:data      # rigenera 03-carte.md e game-data.json
npm run build             # build Next + verifica runtime
npm run test:e2e          # 4 smoke test Playwright (dopo la build)
```

## Verità da non perdere

1. **Il salvataggio è sacro.** Non cancellare chiavi legacy, non cambiare schema
   senza migrazione e non usare un salvataggio reale per le prove.
2. **Solo passive.** Le 25 carte combattono con attacchi normali e passive
   automatiche. Il vecchio sistema di skill attive resta nel codice per
   compatibilità, ma è disattivato per tutte le carte del catalogo.
3. **Il pixel art resta.** Le cartelle `art/michele-castaldo`, `art/ugo-cesarini`,
   `art/mario-postongino`, `art/matteo-iazzetta` e `art/combat-footwork` non vanno
   cancellate: sono provenienza storica.
4. **Niente deploy automatico.** Un push su GitHub non aggiorna Vercel.
5. **Licenza proprietaria.** Il repository è pubblico per consultazione, non per
   riuso. Vedi [LICENSE](../../LICENSE) e [NOTICE.md](../../NOTICE.md).

## Pubblicazione

Il repository canonico è
[github.com/t3rzo/CardGameAmici](https://github.com/t3rzo/CardGameAmici).
Il sito di riferimento è [gachamico.vercel.app](https://gachamico.vercel.app).
La pubblicazione su Vercel è manuale e richiede un'autorizzazione esplicita.
