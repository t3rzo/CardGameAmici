# Problemi noti

Limiti, comportamenti sorprendenti e difetti accettati. Non è una lista di
scuse: serve a evitare di scambiare un limite per una regressione o di
dichiarare completo ciò che non lo è.

## Salvataggio

### Il salvataggio vive solo nel browser

Non esiste un account, un server o una sincronizzazione. Se l'utente cancella i
dati del sito, cambia browser, profilo o dominio, il salvataggio non segue.
L'unico trasferimento è **export/import manuale** dalla schermata Collezione.

**Mitigazione:** esportare prima di cambiare dispositivo o fare pulizia; non
usare un salvataggio reale per le prove.

### Una sola scheda scrive

Il Web Lock `cardGame.writer` impedisce scritture contemporanee. Una seconda
scheda resta in attesa o entra in conflitto. Non c'è merge automatico tra due
salvataggi divergenti.

**Mitigazione:** chiudere l'altra scheda prima di giocare; esportare se compare
un conflitto.

### Import limitato a 1 MB

`MAX_BACKUP_BYTES` è 1 MB. Un file più grande viene rifiutato con
`too-large`; non viene troncato né importato parzialmente.

### Versioni future in sola lettura

Un salvataggio con `version` diversa da 1 non viene riparato né sovrascritto.
Il gioco può mostrarlo in memoria, ma non deve essere considerato compatibile.
Una migrazione richiede codice e test dedicati.

### Nessuna atomicità tra più chiavi

L'importazione scrive copia, puntatore e salvataggio canonico in passaggi
separati. I test coprono i fallimenti intermedi e il rollback, ma non esiste
una transazione del browser. Un'interruzione fisica nel mezzo può lasciare una
copia di recupero: usare il percorso di recovery, non cancellare le chiavi.

## Arena Godot

### Copertura limitata

L'arena supporta solo:

- 4 carte: Ugo e Cesarini, Michele Castaldo, Antonio Marino, Michele e Bruno;
- 2 nemici: Matteo Iazzetta, Mario Postongino;
- 2 zone: Foresta, Città.

Tutti gli altri matchup usano la vista React. Non è un errore: è la copertura
attuale. Aggiungere un nome all'elenco senza asset e QA non è supporto reale.

### Richiede WebGL e WebAssembly

Su dispositivi molto vecchi, browser con WebGL disabilitato o contesto grafico
perso, l'arena può fallire. Il fallback React resta disponibile, ma non è
identico all'arena.

### Il controllo integrità è nella build di produzione

`checkWeb` viene richiamato durante `next build`. In `next dev` un runtime
corrotto può caricarsi e fallire a runtime. Per una verifica completa eseguire
`npm run check:runtime` e la build.

### Il runtime è un artefatto

I file in `public/battle-2d/<hash>/` non vanno modificati a mano. Un cambio
manuale invalida il manifest e la build. Rigenerare con il packaging.

## Contenuti

### 10 carte senza MP3

Le carte con audio sono 15 su 25. Nelle altre il pulsante audio non compare.
Non è un errore di caricamento: il file non esiste. L'audio è opzionale e non
blocca la carta.

### Nessuna localizzazione

L'interfaccia e i testi sono in italiano, scritti nel codice. Non c'è un sistema
di traduzioni. Cambiare lingua è un progetto a sé.

### Nomi e file sono accoppiati

Il ritratto e l'audio usano il nome della carta. Rinominare una carta senza
rinominare i file e gestire il salvataggio interrompe la risorsa. Non è
supportato rinominare una carta esistente senza migrazione.

### Il cast illustrato non è completo

Alcune carte hanno master o clip, altre hanno solo il set precedente, altre
ancora nessun set dedicato. Le passive complete non implicano sprite completi.
Vedi [12 · Roadmap](12-roadmap.md).

### Font da Google

Il layout Risonanza carica Unbounded e Figtree da Google Fonts. Senza rete
usa i fallback di sistema: la pagina resta leggibile, ma il carattere cambia.
Non è un requisito per giocare.

## Comportamento dell'interfaccia

### I link profondi ripartono dall'hub

`PresentationGate` riporta a `/hub` un documento aperto direttamente su
un'altra route. La navigazione interna funziona; ricaricare `/gallery?author=...`
o `/battle?...` porta invece all'hub. È una scelta di presentazione, non un
controllo di accesso.

**Conseguenza:** per condividere una scheda o un matchup non basta copiare
l'URL se l'altra persona lo apre da zero.

### Mobile: landscape per l'arena

L'arena è pensata per il paesaggio. Su un telefono in verticale l'esperienza
principale resta React; l'arena può risultare compressa. Non è certificata su
dispositivi fisici.

### Animazioni e movimento ridotto

Molte animazioni rispettano `prefers-reduced-motion`, ma non tutte le
transizioni CSS e non tutti gli effetti sono coperti. Un audit completo non è
stato eseguito.

### Accessibilità non certificata

Non c'è un audit axe completo. Focus, contrasto, ordine di tabulazione e
annunci degli screen reader sono stati curati in punti specifici, non
certificati sull'intero flusso.

## Qualità e processo

### CI su GitHub, non un gate per i push diretti

Il workflow `.github/workflows/verify.yml` esegue typecheck, test, controlli,
build e 4 smoke test E2E su push di `main` e `work/**`, sulle pull request e su
richiesta. Un push
diretto su `main` avvia la CI solo dopo che il commit è arrivato: per usarla
come gate, pushare il ramo `work/<lotto>` e attendere il verde prima del merge.

### Smoke test E2E limitati

`e2e/` contiene 4 smoke test Playwright in Chromium: hub, evocazione con
persistenza, export/import del backup e hub mobile 390×844. Non coprono
battaglia, Arena Godot, audio, import non valido, focus o animazioni. Layout e
qualità visiva restano verificati a mano; gli screenshot del dossier sono una
prova visiva, non un test regressione.

### Dispositivi fisici non provati

Le prove mobile usano viewport emulati (390×844, 844×390). Non sostituiscono
iPhone o Android reali, soprattutto per audio, gesture e prestazioni.

### Repository pesante

La storia Git contiene vecchie build Arena e asset. Un clone completo può
superare 1 GB anche se `public/` è stato ridotto a 221,1 MB. Per il solo codice
usare `--depth 1`.

### Nessuna misura di prestazioni

Non ci sono benchmark automatici di FPS, memoria, batteria o LCP. Le immagini
pesanti e il runtime Arena possono essere costosi su reti lente.

### Bilanciamento PvE, non PvP

I test di bilanciamento simulano scontri PvE. Non dimostrano che il roster sia
equo in PvP. Le future modalità competitive richiedono regole e test separati.

## Pubblicazione

### Il push non aggiorna il sito

`vercel.json` mantiene `git.deploymentEnabled: false`. Un push su GitHub non
pubblica nulla. Il deploy è manuale e richiede autorizzazione esplicita.

### Licenza provvisoria

`LICENSE` usa `t3rzo` come titolare. Se serve il nome legale, va sostituito
consapevolmente in `LICENSE` e `NOTICE.md`, senza toccare la volontà di
proprietà.

### Crediti e consensi

Le persone raffigurate hanno consentito l'uso delle immagini nel progetto. I
credits e il notice di non affiliazione vanno conservati. Non usare immagini,
musica o video di terzi senza licenza.

## Come segnalare un problema

1. Verificare che non sia uno dei limiti qui sopra.
2. Riprodurre su un salvataggio sintetico, non su quello personale.
3. Annotare route, viewport, passi, risultato atteso e risultato reale.
4. Allegare console e, se possibile, un export minimo.
5. Aggiungere il caso a un test se è una regola; altrimenti documentarlo qui.
