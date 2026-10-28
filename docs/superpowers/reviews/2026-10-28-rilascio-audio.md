# Rilascio audio approvato

Il2026-10-28 l’utente approva tutti gli effetti e richiede merge su main, push GitHub e deploy Vercel, incluso il nuovo ki. L’autorizzazione vale per questo rilascio manuale; `git.deploymentEnabled:false` resta invariato.

## Perimetro

- `9062c12`: traccia ki5s, impatto a3s, preload/fallback e controlli esistenti preservati.
- `7fc52a0`: nove campioni per attacco/hit/abilità/vittoria/sconfitta, cariche×1/×10, ogni carta e riepilogo. Reveal finale più profondo0,65s, coordinamento con la canzone, stop/mute/cleanup per scena.
- Nessuna modifica applicativa aggiuntiva durante il rilascio; nessuna dipendenza nuova. Nessuna credenziale nel commit o nella copia da pubblicare.

## Verifiche prima del merge

334/334 test, typecheck, build e diff PASS sul contenuto finale;28 test audio mirati e browser con store solo in memoria. Confronto con main remoto aggiornato: nessun nuovo commit da integrare. Verifiche riusate sul medesimo codice, come previsto dal Metodo, senza ripetere build/test inutilmente. I rapporti audio documentano ×1/×10, dieci reveal e singolo riepilogo, spese uniche, mute/skip e viewport320px.

## Procedura e accettazione

Proteggere e ripristinare i documenti non committati del Desktop senza includerli nel push. Merge `--no-ff`, unico push main, conferma SHA remoto e controllo stati GitHub. Deploy manuale da archivio pulito del commit pubblicato sul progetto esistente `gachamico`, mantenendo i deploy Git automatici disabilitati.

Dopo il deploy: READY, targetproduction, alias `https://gachamico.vercel.app` e metadato del commit coincidente con main. Cinque route HTTP200, bundle con i nuovi controller/cue e tutti i dieci file audio pubblici identici per SHA256 ai file del commit. Solo verifiche pubbliche in lettura, nessuna evocazione o battaglia sul salvataggio reale.

SHA finale ed esiti post-pubblicazione riportati nella risposta, senza un secondo push di sole note. Il timbro è approvato dall’utente; nessuna promessa di resa identica su tutti i dispositivi fisici.
