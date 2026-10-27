# Michele Castaldo — esito locale 2026-10-27

## Revisione grafica successiva, richiesta dall'utente
Questa revisione sostituisce la durata2s e l'aura discreta della consegna iniziale descritta sotto. Durata condivisa portata a5s per pausa, CSS e audio; forma completamente visibile da3s e mantenuta per gli ultimi2s. Ki procedurale dorato con lingue ascendenti, particelle e archi azzurri, presente sia nella rivelazione sia attorno alla carta dopo la trasformazione. Nessuna modifica a numeri, salvataggi o altre carte. Riferimento dell'utente: [raccolta SSJ3 Tenor](https://tenor.com/search/super-saiyan-3-gifs), senza scaricare o incorporare GIF remote.

Nuovo componente `MicheleKiAura.tsx`: Canvas con risoluzione massima1,5× e cadenza massima30fps, niente RNG del combattimento. Pausa fuori schermo/documento nascosto e cleanup completo; aura statica con reduced-motion. Badge con sfondo opaco nella forma trasformata per evitare filtri backdrop sopra l'aura animata.

Verifiche: nuovo test audio inizialmente RED2s, poi GREEN5s per tutte e tre le sorgenti; suite**321/321**, typecheck/build PASS, detector Impeccable `[]`, diff-check PASS. Browser: circa5047ms tra comparsa e conclusione, comandi bloccati oltre2,3s, cura solo alla fine, ki persistente;390/320px senza overflow; stato aura `running`→`paused` fuori schermo→`running` al ritorno. Preferenza reduced-motion simulata nella fixture con CSS e matchMedia: `still` nella scena e sulla carta. Console senza errori/avvisi osservati. Cadenza effettiva su dispositivi fisici non misurata.

Artefatti della chat: `michele-trasformazione-5s.png`, `michele-ki-desktop.png`, `michele-ki-390.png`, `michele-ki-browser-evidence.json` nella cartella delle visualizzazioni già indicata sotto. Lavoro locale su `work/michele-passive`; nessun merge/push/deploy, revisione visiva ancora necessaria.

## Consegna iniziale

Base ebf22c36e6dba143da893f91ec51394bc577ee5f, branch `work/michele-passive`, worktree isolato. Checkout Desktop e sue note dirty preservati. Specifica approvata in chat; implementazione richiesta esplicitamente. Nessun merge/push/deploy: revisione visiva richiesta prima del merge.

## Consegna
- `lib/game/michele-passives.ts`: regole pure, stato temporaneo esclusivo della carta singola, nessuna migrazione. Il Terzo/Fondatore restano dopo il risveglio; esiti prima della trasformazione.
- `Battle`, anteprime e dettaglio: danni/statistiche coerenti, contatori e disponibilità, snapshot equipaggiato, pausa 2000ms indipendente da CSS/audio, revoca/unmount e timer gestiti dal ciclo esistente.
- `MicheleTransformation`, CSS e asset JPEG518KB: ki/aura/fulmini, immagine fornita e forma persistente nello scontro, mobile e movimento ridotto. Nessun asset remoto o dipendenza nuova.
- `lib/transformation-audio.ts`: suono sintetico originale di2s, volume/mute dedicati (non esiste un controllo globale SFX), conservati nei nuovi incontri della schermata. Nessun suono accodato se AudioContext sospeso; stop/dispose all'uscita.

## Verifiche eseguite
- RED iniziale: test regole senza modulo e presentazione senza componente falliscono per funzionalità assente. GREEN:9 regole e4 presentazione/audio. Nuova regressione su formato decimali e anteprime: RED funzione assente → GREEN.
- `npm test`: **320/320 PASS**,14 test aggiunti rispetto alla base306. La prima suite rilevava un falso positivo del guard storico sul testo «attacco:»; dicitura corretta, guard mantenuto.
- `npm run typecheck`: PASS. Primo tentativo limitato dal sandbox su tsbuildinfo; controllo senza cache passato, poi script standard passato con permessi sul worktree.
- `npm run build`: PASS sul codice finale, tutte le route compilate. Warning Next sul lockfile esterno preesistente.
- Impeccable context eseguito sul target Battle; detector su UI modificata: `[]`.
- Browser integrato reale, componenti e store reali con salvataggio esclusivamente in memoria:21 voci di prova. Tre attacchi24/24/31, Furia terzo colpo47, cura28→91 e Fondatore1→64, secondo letale=sconfitta, vittoria da riflesso senza trasformazione, Scudo trasformato17,29, contatore/cooldown conservati nei2s, Rapidità con due azioni contate separatamente, retry e duo escluso, dettaglio consultabile.
- Browser:320/390/1280px senza overflow orizzontale. CSS reduced-motion forzato dalla fixture: animazione `none`, trasformazione leggibile e pausa invariata; non cambiata la preferenza di sistema. Uscita durante il risveglio: overlay eliminato, nessuna cura/premio tardivo e zero scritture. Console senza errori osservati.
- Fix browser RED/GREEN: mute non conservato al retry; portato lo stato nel parent Battle. Statistiche con artefatti floating point: formattazione italiana soltanto visiva, precisione logica invariata.
- Autorevisione su diff completo: nessun cambiamento a schema, salvataggi, ricompense, valori del catalogo, configurazioni o carte duo. Nessun subagente automatico secondo istruzioni del repository.

## Riproduzione e prove
`node scripts/qa-michele.cjs` avvia una fixture locale su127.0.0.1:3127; `QA_PORT=3128` sceglie un'altra porta. Genera bundle e store in memoria nella cartella temporanea. I controlli QA cambiano soltanto stato temporaneo della fixture; produzione senza globali QA. Il nemico, le statistiche e le abilità sono controllati: questa fixture non misura il bilanciamento.

Schermate e JSON della chat: `/Users/afppar017/.codex/visualizations/2026/10/27/01a17ecc-48d5-7930-9d53-68bb2ea2c6a2/` (`michele-trasformazione.png`, `michele-combattimento.png`, `michele-mobile-320.png`, `michele-browser-evidence.json`).

## Limiti
Nessun test su iPad/telefono fisico né ascolto umano certificato; audio sintetico verificato con controller/fake AudioContext e percorso browser, non una traccia campionata dell'anime. QA di componenti reali con router/provider adattati, non E2E della persistenza Next. Forza relativa a leggendarie/mitiche non certificata da queste prove: valori approvati conservati integralmente. Revisione indipendente non eseguita (divieto di subagenti automatici). Prima dell'integrazione occorre la revisione visiva dell'utente prevista da AGENTS.md.
