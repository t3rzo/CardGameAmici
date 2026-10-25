# A5 — verifica mirata del dettaglio e movimento ridotto

2026-10-25 · base `a0461b4` · branch `work/audit-a5-motion`. Verifica della segnalazione attuale, non audit completo o riscrittura degli effetti approvati.

## Misure e riscontri

Dimensioni dei file sorgenti su disco, in MB decimali: **non sono i byte trasferiti nel browser**, dove possono intervenire ottimizzazione e cache.

| Carta mitica | GIF | Foto PNG | MP3 |
|---|---:|---:|---:|
| Antonio e Stepan | 16,376 | 0,163 | 0,923 |
| Michele e Stepan | 0,458 | 0,152 | 0,873 |
| Ugo e Cesarini | 3,509 | 0,089 | 5,481 |
| Umberto Cesarini | 19,210 | 3,275 | 1,775 |
| Bruno Silvati | 13,350 | 0,951 | 0,515 |

- Nel browser reale, Umberto Cesarini con “Il suo mondo” chiuso: GIF lazy con complete=false e naturalWidth=0. Aprendo la sezione, complete=true e naturalWidth=840. Non è stato riprodotto un caricamento iniziale di quella GIF.
- La foto principale ha filter=none e animation-name=none; l’arcobaleno è sulla cornice rs-prismatic-edge. Il vecchio hue-rotate sull’intera carta non descrive questa vista.
- La pioggia speciale di Michele e Stepan programma 80 timer da 0 a 8690 ms. Usa un unico URL Pasta.png (329102 byte): **80 nodi non dimostrano 80 download**. Le altre particelle rispettavano già la preferenza di movimento ridotto.
- Difetto confermato: pastaRain non controllava la preferenza. Nel laboratorio browser con la sola preferenza simulata, il codice precedente programma 80 timer e crea immagini anche in modalità ridotta.

## Correzione e verifica

Una guardia in lib/fx.ts, coerente con spawnParticles, evita l’intera pioggia quando prefers-reduced-motion è attivo. Modalità normale, fotografie, GIF, musica ed effetti delle rarità restano invariati. Nessun cambiamento a salvataggi, regole, dipendenze o deploy.

- tests/pasta-rain.test.ts: 3 regressioni su zero timer/nodi in modalità ridotta, 80 immagini e rimozione a fine animazione in modalità normale, cleanup con timer pendenti all’uscita. Prima della correzione: 1 fallisce e 2 passano; dopo: 3/3 passano.
- Suite completa npm test: **194/194**; npm run typecheck, npm run build e git diff --check superati. Una sola suite completa e una sola build prima del merge; warning root Next preesistente.
- Laboratorio browser con funzione reale: modalità ridotta prima = 80 timer/3 immagini già create; dopo = 0 timer/0 immagini. Modalità normale dopo = 80 timer/4 immagini al campionamento; cleanup = 0 immagini attive. I conteggi intermedi non sono un picco o il totale della pioggia; i test verificano tutti gli 80 nodi.
- Preferenza simulata solo fuori repo, senza cambiare impostazioni del sistema/browser. Nessun salvataggio importato o modificato. Screenshot e fixture esterni al repository; server dev ripristinato su 3103 dopo build.

## Limiti e seguito

Non è stato dimostrato un nesso causale tra peso dei media e ritardi MP3. Questa verifica riguarda dimensioni sorgenti, caricamento lazy, allocazione DOM/timer e cleanup: non è una profilazione CPU/GPU/FPS su telefoni fisici. Le GIF restano pesanti quando richieste; non vengono ricodificate né rimosse senza necessità provata.

A5 è verificato con il difetto concreto corretto; le ipotesi generiche del report non diventano bug confermati. Prossimo task singolo **A6: pausa e silenziamento nel dettaglio carta**, distinto dai controlli delle evocazioni. Pubblicazione main secondo il metodo; esiti post-push nella risposta e nel prossimo lotto, senza secondo push documentale.
