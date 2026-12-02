<p align="center">
  <img src="docs/handoff/media/logo.png" alt="amici. — CardGameAmici" width="460">
</p>

<h3 align="center">Il gacha a turni del gruppo.</h3>

<p align="center">
  Venticinque Amici, passive automatiche e un'arena 2D.<br>
  Nessun account, nessun server: il salvataggio vive nel tuo browser.
</p>

<p align="center">
  <a href="https://gachamico.vercel.app"><img src="https://img.shields.io/badge/Gioca%20ora-gachamico.vercel.app-f5ce87?style=for-the-badge&amp;labelColor=080c24" alt="Gioca ora su gachamico.vercel.app"></a>
</p>

<p align="center">
  <a href="https://github.com/t3rzo/CardGameAmici/actions/workflows/verify.yml"><img alt="CI GitHub Actions" src="https://github.com/t3rzo/CardGameAmici/actions/workflows/verify.yml/badge.svg?branch=main"></a>
  <img alt="Next.js 15" src="https://img.shields.io/badge/Next.js-15-080c24?style=flat-square&amp;logo=nextdotjs&amp;logoColor=f5ce87">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-080c24?style=flat-square&amp;logo=react&amp;logoColor=f5ce87">
  <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-080c24?style=flat-square&amp;logo=typescript&amp;logoColor=f5ce87">
  <img alt="Node 24" src="https://img.shields.io/badge/Node-24-080c24?style=flat-square&amp;logo=nodedotjs&amp;logoColor=f5ce87">
  <img alt="525 test superati" src="https://img.shields.io/badge/test-525%2F525-2ea44f?style=flat-square">
  <img alt="Licenza proprietaria" src="https://img.shields.io/badge/licenza-proprietaria-ac95ff?style=flat-square">
</p>

<p align="center">
  <img src="docs/handoff/media/attacco-arena.gif" alt="Attacco normale di Ugo e Cesarini nell'arena 2D" width="640">
  <br>
  <sub><strong>Un attacco nell'arena 2D.</strong> Ugo e Cesarini contro Mario Postongino, Foresta di Marzabot.</sub>
</p>

## Cos'è

**CardGameAmici** è un gacha singleplayer a turni nato tra amici. Ogni carta è
una persona del gruppo — o un duo — con nome, ritratto, rarità e passive proprie.
Si evocano le carte, si compone la compagnia, si assegnano armi e accessori e si
affrontano cinque zone sempre più difficili.

Non è un servizio: niente account, niente cloud, niente acquisti. Il gioco gira
interamente nel browser e il progresso vive in un **salvataggio locale** con
backup, importazione validata e copia di recupero.

Il combattimento ha un solo comando offensivo: **Attacca**. La profondità arriva dalle
**54 passive automatiche**, che cambiano ritmo, danni e sopravvivenza senza
chiedere input a tempo. Niente menu di mosse speciali, niente Guardia/Finta.

| Carte | Passive | Oggetti | Zone | Nemici | Mappe | Test |
|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **25** | **54** | **17** | **5** | **8** | **11** | **525** |

## Come si gioca

1. **Evoca.** Nella Camera delle risonanze si pesca **×1 a 50 Fragment** oppure
   **×10 a 500 Fragment**. Nel ×10 l'ultima carta è garantita da **raro** in su.
2. **Componi.** La Galleria mostra tutte le 25 carte, anche quelle non possedute.
   La Collezione contiene solo gli Amici sbloccati, con punti e equipaggiamento.
3. **Combatti.** Si sceglie carta e zona, poi si preme **Attacca**. Le passive si
   attivano da sole; il boss di zona compare con il **5%** di probabilità a ogni
   incontro. **Tenta la fuga** riesce al 60%.
4. **Cresci.** Le vittorie danno XP, Fragment, pozioni ed equipaggiamento. I
   quattro task giornalieri valgono fino a **350 Fragment al giorno**. Le zone si
   sbloccano con il livello del giocatore.

### Le cinque zone

| Zona | Livello | Boss |
|---|---:|---|
| Foresta di Marzabot | 1 | Matteo Iazzetta |
| Città di Napoli | 5 | Cesarini Shadow |
| Torre del Cazzeggio | 8 | Stepan il Guerriero |
| Lungomare del Parthenopeo | 12 | Stepan Il Parthenopeo |
| Trono dell'Ammiraglio | 16 | Pinguino (Posa Akainu) |

Il **Combattimento di prova** è sempre accessibile: un avversario da 100.000 HP,
nessuna ricompensa e nessuna penalità, per testare le passive a bassa vita.

> **Un solo comando, cinquantaquattro modi di cambiare la battaglia.**
> Le passive hanno nomi narrativi — *Leggera Brezza Amichevole*, *Compiti da
> svolgere*, *Rimpatriata*, *Sindrome del giocatore sfrenato* — e dichiarano
> soglie, percentuali e limiti. Se una regola non è spiegata, è un difetto.

## Galleria

Le schermate sono state catturate con un salvataggio sintetico, mai con un
salvataggio reale. La galleria navigabile offline è
[`docs/handoff/index.html`](docs/handoff/index.html).

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/handoff/media/hub-desktop.png" alt="Hub di CardGameAmici" width="100%"><br>
      <sub><strong>Hub.</strong> Vetrina rotante, saldo Fragment e compagnia.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/handoff/media/evocazioni-desktop.png" alt="Schermata delle evocazioni" width="100%"><br>
      <sub><strong>Evocazioni.</strong> ×1 a 50 Fragment, ×10 a 500, probabilità dichiarate.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/handoff/media/galleria-desktop.png" alt="Galleria delle carte" width="100%"><br>
      <sub><strong>Galleria.</strong> Tutte le 25 carte, con ricerca e filtri.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/handoff/media/scheda-ugo.png" alt="Scheda di Ugo e Cesarini" width="100%"><br>
      <sub><strong>Scheda carta.</strong> Statistiche, audio, tre slot e assegnazioni.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/handoff/media/collezione-desktop.png" alt="Collezione della compagnia" width="100%"><br>
      <sub><strong>Collezione.</strong> Gli Amici posseduti e i punti totali.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/handoff/media/task-giornalieri.png" alt="Task giornalieri" width="100%"><br>
      <sub><strong>Task giornalieri.</strong> Quattro obiettivi, reset a mezzanotte italiana.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/handoff/media/combattimento-react.png" alt="Combattimento React alla Torre del Cazzeggio" width="100%">
  <br>
  <sub><strong>Combattimento React.</strong> Torre del Cazzeggio: Ugo e Cesarini contro Bruno il Pinguino.</sub>
</p>

<p align="center">
  <img src="docs/handoff/media/combattimento-arena.png" alt="Arena 2D Godot nella Foresta di Marzabot" width="100%">
  <br>
  <sub><strong>Arena 2D.</strong> La Foresta di Marzabot nella resa Godot, riservata a una parte degli scontri.</sub>
</p>

### Mobile

<table>
  <tr>
    <td align="center" valign="middle">
      <img src="docs/handoff/media/hub-mobile.png" alt="Hub su mobile" height="340"><br>
      <sub><strong>Hub.</strong> 390 px di larghezza.</sub>
    </td>
    <td align="center" valign="middle">
      <img src="docs/handoff/media/combattimento-mobile.png" alt="Combattimento su mobile in landscape" height="340"><br>
      <sub><strong>Combattimento.</strong> Pensato per il telefono in landscape.</sub>
    </td>
  </tr>
</table>

### Evocazione ×10

<p align="center">
  <img src="docs/handoff/media/evocazione-x10.gif" alt="Evocazione x10 dalla schermata delle evocazioni alla prima carta rivelata" width="640">
  <br>
  <sub>Dalla schermata delle evocazioni alla prima carta rivelata. Il salvataggio è già avvenuto.</sub>
</p>

## Salvataggi

Il progresso è nel `localStorage` del browser, chiave `cardGame`, schema v1.
Non esiste sincronizzazione server. Web Locks impedisce a due schede di scrivere
insieme; se lo storage è negato, il gioco apre una sessione temporanea e lo dice.

- **Scarica backup** salva un JSON con l'ultimo salvataggio realmente scritto.
- **Importa un backup JSON** (massimo 1 MB) mostra un riepilogo e richiede conferma.
- Prima della sostituzione viene conservata una **copia precedente**, scaricabile
  anche dopo un refresh.
- File incompleti o di versioni non supportate vengono rifiutati senza modifiche.

Dettagli completi: [`docs/handoff/07-salvataggi.md`](docs/handoff/07-salvataggi.md).

<p align="center">
  <img src="docs/handoff/media/salvataggi-dettaglio.png" alt="Backup e importazione del salvataggio" width="100%">
  <br>
  <sub><strong>Gestisci il salvataggio.</strong> Backup, importazione e copia precedente nella Collezione.</sub>
</p>

## Sviluppo

Serve **Node.js 24** (verificato con 24.21.0). L'applicazione attiva è nella
radice del repository.

```sh
npm ci
npm run dev        # http://localhost:3000
```

| Comando | Cosa fa |
|---|---|
| `npm run verify` | Controlli Node e build: README, TypeScript, test, public, runtime e build |
| `npm run check:readme` | Riferimenti locali di `README.md` e del dossier |
| `npm run typecheck` | Controllo TypeScript |
| `npm test` | 525 test Node |
| `npm run test:e2e` | 4 smoke test Playwright su hub, evocazione, backup e mobile |
| `npm run test:e2e:install` | Installa Chromium per Playwright |
| `npm run check:public` | Budget di `public/` e build Arena orfane |
| `npm run check:runtime` | SHA-256 del runtime Godot attivo |
| `npm run handoff:data` | Rigenera catalogo e dati del dossier dal codice |
| `npm run build` | Build Next.js e verifica runtime |

I test E2E usano `next start` sulla build esistente: eseguire prima
`npm run build`, poi `npm run test:e2e`. La prima volta serve
`npm run test:e2e:install`.

La CI GitHub Actions (`.github/workflows/verify.yml`) esegue gli stessi
controlli su push e pull request, più i 4 smoke test E2E e l'archiviazione
degli artefatti in caso di errore.

Negli ambienti che vietano la pipe IPC di `tsx`, i test si eseguono con
`node --import tsx --test tests/*.test.ts`.

### Pubblicazione

**Gioca online:** [gachamico.vercel.app](https://gachamico.vercel.app) — nessuna
installazione, si apre nel browser.

Il repository canonico è
[github.com/t3rzo/CardGameAmici](https://github.com/t3rzo/CardGameAmici). La
pubblicazione su Vercel è **manuale**: `vercel.json` mantiene
`git.deploymentEnabled: false`, quindi un push su GitHub non avvia un deploy.
Non cambiare dominio per risolvere un deploy: i salvataggi locali sono legati
all'origine del sito.

## Documentazione

| Documento | Contenuto |
|---|---|
| [Dossier di handoff](docs/handoff/README.md) | Indice completo: prodotto, regole, carte, mondi, economia, architettura, asset, test, release |
| [Le 25 carte](docs/handoff/03-carte.md) | Catalogo e passive generati dal codice |
| [Combattimento](docs/handoff/04-combattimento.md) | Turni, danni, passive e casi limite |
| [Salvataggi](docs/handoff/07-salvataggi.md) | Schema, backup, import e recupero |
| [Problemi noti](docs/handoff/KNOWN-ISSUES.md) | Limiti e difetti accettati |
| [Checklist](docs/handoff/CHECKLIST.md) | Primo giorno e pre-release |
| [Build Arena](docs/ARCHIVE-BUILDS.md) | Build storiche e archivio |
| [Crediti](CREDITS.md) | Provenienza di immagini, audio e ispirazioni |

## Licenza e crediti

Progetto **proprietario, tutti i diritti riservati**. Il repository è pubblico
per consultazione, non per riuso. Vedi [LICENSE](LICENSE) e [NOTICE.md](NOTICE.md).

CardGameAmici è un progetto originale, ispirato — non copiato — a anime, manga e
videogiochi citati nel gioco. Le persone raffigurate nelle carte hanno
acconsentito all'uso delle proprie immagini. I dettagli su asset, audio e
provenienza sono in [CREDITS.md](CREDITS.md).

---

<p align="center">
  <sub>CardGameAmici · <a href="https://gachamico.vercel.app">gachamico.vercel.app</a> · Ogni Amico ha la sua storia.</sub>
</p>
