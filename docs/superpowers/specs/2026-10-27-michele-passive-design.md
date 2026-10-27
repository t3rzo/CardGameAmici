# Michele Castaldo — specifica approvata

Approvazione: intervista in chat e richiesta esplicita di implementazione completa del 2026-10-27. Solo carta giocabile Michele Castaldo, nessun duo o nemico. Rarità comune invariata; numero di passive deciso dall'utente. Nessuna migrazione o modifica a valuta, ricompense, catalogo statistiche o salvataggi.

## Regole
- Il Terzo: ogni terzo attacco diretto normale o da abilità offensiva applica +33% al danno finale (Furia/critico inclusi), per difetto. Cure, potenziamenti e riflessi esclusi. Contatore azzerato a inizio scontro e dopo il bonus; conservato durante la trasformazione.
- Fondatore: il primo colpo nemico letale lascia 1 HP, una volta per scontro, anche dopo la trasformazione; non si ricarica.
- Prima si risolvono colpo, Fondatore e Trappola, poi vittoria/sconfitta, poi eventuale trasformazione. Solo se entrambi vivi e HP strettamente sotto il 33% del massimo effettivo (equipaggiamento incluso).
- Super Saiyan 3: una volta per scontro, cura floor(maxHP*63/100) limitata al massimo, attacco ×1.66 e difesa ×1.33 fino alla fine. HP massimi, velocità e critico invariati. Mantiene le altre passive e il loro stato. Scudo moltiplica la difesa già trasformata. Statistiche frazionarie conservate fino al calcolo del danno; formule pregresse delle altre carte preservate.
- Revisione visiva richiesta dall'utente: animazione circa 5000ms, con carica progressiva e rivelazione completata dopo circa3s; ultimi2s dedicati alla forma trasformata. Arena intera, pausa completa, comandi bloccati, nessuna azione/ricarica/turno extra. Cura e forma diventano operative alla conclusione. Ki animato attorno alla carta fino alla fine dello scontro: lingue dorate ascendenti, particelle e scariche azzurre. Con reduced-motion il ki rimane statico; fuori schermo o con documento nascosto il loop si sospende. Audio sincronizzato agli stessi5s.
- Audio originale sincronizzato, volume/mute rispettati, nessun suono accodato se autoplay impedito; cancellazione su uscita. Nessuna scrittura del progresso temporaneo.
- Obiettivo di potenza: trasformazione molto forte, competitiva anche con leggendarie/mitiche; è un obiettivo da misurare, non una garanzia ottenuta dai soli valori approvati. Nessun ritocco dei valori senza nuova approvazione.

## Architettura e alternative
Scelta minima: helper puri tipizzati per stato delle tre passive e risoluzione del colpo; Fight mantiene stato temporaneo e pausa, componente dedicato per presentazione della trasformazione. Un motore generico di eventi aggiungerebbe complessità senza altri personaggi specificati; nessuna nuova dipendenza.

## Accettazione
Test RED/GREEN di conteggio, moltiplicatori/critici/Scudo, soglia esatta, letali e riflessi, priorità esiti, reset/consumo singolo e carte escluse. Browser con componenti reali e fixture in memoria: pausa 2s, comandi/ricarica, immagine, audio/mute, reduced-motion, mobile 320/390px e desktop, cleanup/retry/navigazione. Suite, typecheck, build e diff-check sul risultato finale. Revisione visiva prima di merge; nessun deploy.
