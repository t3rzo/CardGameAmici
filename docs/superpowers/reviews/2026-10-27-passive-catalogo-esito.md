# Passive leggibili e schede dal banner — esito locale

Richiesta e impostazione approvate in chat: tutte le regole aperte, Effetto/Condizioni/Limiti separati, font maggiori e stessa scheda dal banner e dalla collezione. Ramo `work/michele-passive`, base di questo lotto0fffd7b. Nessun cambiamento a salvataggi, combattimento, valori o estrazioni.

## Modifiche
- `lib/data/passives.ts` e `CharacterPassivesPanel`: descrizioni centralizzate delle tre passive approvate di Michele, stati live mantenuti, placeholder esplicito per le altre24 carte. Vecchio pannello specifico e stili obsoleti rimossi.
- `CardDetail`: collegamento «Leggi le passive», sezione a larghezza piena sotto statistiche/equipaggiamento. Tutte le regole renderizzate, senza accordion o contenuto nascosto. Figtree16px/line-height1,7 per le regole, nomi20–23px; titoli/palette Risonanza conservati. Etichette14px distinte dal corpo.
- `BannerCharacters` in Risonanza/NextAdapter reale:25 personaggi, ricerca, percentuale della singola pescata e link `/gallery?author=...`, identico al collegamento della collezione. La decima x10 viene spiegata separatamente; helper read-only segue pesi/carte per rarità e ripiego del gacha senza cambiarlo. Thumbnail con fallback locale già presente nel progetto.
- Fixture `scripts/qa-michele.cjs`: `?view=summon`, `?view=collection` e `?detail=1`, componenti reali, router adattato e store solo in memoria, arma assegnata nella fixture per verificare che resti visibile. Carica gli stessi font della pagina reale.

## Verifiche
- RED: test iniziali fallivano per componenti/helper non ancora presenti. GREEN:6 test nuovi di descrizioni, placeholder di tutte le carte, stato live, percentuali e collegamenti; sostituito il precedente test del pannello specifico con quelli del componente condiviso.
- `npm test`: **326/326 PASS** sul codice finale. `npm run typecheck`, `npm run build`, `git diff --check`: PASS. Warning Next sul lockfile esterno preesistente; nessuna configurazione modificata.
- Detector Impeccable sulle nuove superfici e sul dettaglio: `[]`. Autorevisione del diff; nessuna revisione indipendente automatica.
- Browser integrato: banner→Michele e collezione→Michele producono lo stesso testo,3 slot e Pugnale da Cucina conservati. Ricerca senza risultati/ricerca azzerata/25 link presenti, apertura da tastiera con Enter, nomi lunghi a320px. Duo non posseduto: passive da definire, combattimento e tutti gli slot ancora disabilitati.
- Regole con9 etichette (3×Effetto/Condizioni/Limiti),0 elementi nascosti/accordion. Font del corpo rilevato16px, line-height27,2px. Verificati320/390/1024/1280px; nessun overflow, sezione a larghezza dell'intera scheda. Collegamento nativo al blocco delle passive funzionante.
- Combattimento reale nella fixture: il pannello condiviso passa da0/3 a1/3 dopo un attacco, Fondatore disponibile e trasformazione da sbloccare; nessuna variazione ai relativi effetti.
- Consultazione: contenuto persistito identico prima/dopo, contatore scritture **0→0**. Console senza errori/avvisi osservati. Nessun salvataggio reale usato.

## Prove e limiti
Artefatti della chat nella cartella `/Users/afppar017/.codex/visualizations/2026/10/27/01a17ecc-48d5-7930-9d53-68bb2ea2c6a2/`: `passive-scheda-desktop.png`, `passive-scheda-390.png`, `passive-scheda-320.png`, `banner-personaggi-desktop.png`, `banner-personaggi-320.png`, `passive-catalogo-browser-evidence.json`.

QA con componenti reali/router adattato, non E2E Next della persistenza né telefono fisico. Nessuna nuova passiva inventata per gli altri personaggi. Il confronto di potenza fra rarità resta fuori da questo lotto di presentazione. Lavoro locale e anteprima disponibile; revisione visiva necessaria prima del merge secondo AGENTS.md, nessun push o deploy.
