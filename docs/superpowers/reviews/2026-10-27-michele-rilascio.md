# Rilascio Michele e schede passive

## Autorizzazione e perimetro

Il 2026-10-27 l’utente approva la grafica e richiede merge su main, push GitHub e deploy Vercel. L’autorizzazione al deploy manuale vale per questo lotto; `git.deploymentEnabled:false` resta invariato.

Commits applicativi: `fca528a` (passive e trasformazione Michele), `0fffd7b` (cinematica 5s e ki persistente), `d6721a6` (schede passive condivise e personaggi selezionabili dal banner). Main contiene già `d41e812` e il merge `ebf22c3` sui pannelli giornalieri: conservarli nella cronologia. Nessuna nuova regola, migrazione o dipendenza introdotta durante il rilascio.

## Accettazione e verifiche

- Conservare i file locali non committati del checkout principale; integrarvi il lotto con merge `--no-ff`.
- Suite, typecheck, build e diff verificati sul contenuto finale prima del push. Ultima verifica applicativa: 326/326 test, typecheck e build PASS; browser desktop/mobile e consultazione senza scritture documentati nei rapporti Michele e catalogo passive.
- Unico push main; verificare SHA remoto e stati GitHub.
- Deploy manuale da copia pulita del commit pubblicato sul progetto esistente `gachamico`; verificare READY e alias `https://gachamico.vercel.app`.
- Controllare route e bundle pubblici per passive, cinematica 5s, ki e schede; nessuna azione di gioco sul salvataggio reale.

Esiti del merge, del push e del deploy da verificare dopo l’esecuzione e riportare nella risposta finale, senza secondo push di sole note. Restano validi i limiti dei rapporti di verifica: nessuna certificazione di bilanciamento contro tutte le rarità o di fluidità su dispositivi fisici.
