# QA mobile — Galleria, Collezione, Combattimento e Hub

Richiesta esplicita dell'utente del 26 ottobre 2026: verificare le quattro schermate da telefono, migliorare grafica/animazioni e pubblicare su GitHub e Vercel. Identità Risonanza, dati, ricompense, abilità e regole conservati. Checkout isolato della chat; nessuna modifica al Desktop o ai worktree delle altre conversazioni.

## Hub — stabilità del ritratto
Nuovo FeaturedPortrait: il ritratto già caricato resta visibile finché il successivo non è pronto; dissolvenza di220ms, indicatore di attesa e fallback SafeImg esistente. Timer ripuliti e risposta tardiva ignorata quando la selezione cambia. Prova browser con immagine ritardata6s:2 immagini,1 caricata, indicatore attivo; cambi rapidi Umberto→Bruno mantengono Bruno dopo l'arrivo tardivo. Percorso Netrunner→hub: zero particelle e classe body-segreto assente. Il vecchio glitch descritto dall'utente non è stato riprodotto come difetto persistente; stabilizzato il cambio dei ritratti senza dichiarare una causa storica non dimostrata.

## Pannelli e controlli condivisi
Riprodotto scorrimento dello sfondo mentre Task giornalieri è aperto: rs-main.top64→-333.5 con gesto di scorrimento nel pannello. Correzione: blocco overflow del body con ripristino e focus senza salto; overscroll contenuto e blur del backdrop evitato sotto580px. Prova dopo: rs-main.top132.195→132.195, body overflow hidden; chiusura ripristina hidden auto. Pulsanti header/chiusura44×44px, animazione ridotta rispettata.

## Galleria e collezione
Campi ricerca/filtro prima14px, ora16px su mobile; controlli cancella e backup con area minima44px. Eliminato flash bianco a schermo intero osservato aprendo una carta: il flash legacy è soppresso solo nelle viste Risonanza, con ingresso discreto sul ritratto. Le nuove carte entrano come una mano di carte, la barra collezione presenta il valore effettivo con scaleX; feedback alla pressione e reduced motion. Ricerca Umberto→dettaglio riuscita; overlay display:none; collezione a320px senza overflow (320=320). Nessun numero o salvataggio alterato.
