# Direzione del gioco

## Oggi

CardGameAmici è un gioco di carte collezionabili con progressione, equipaggiamenti, abilità e combattimento a turni. Le carte determinano identità, statistiche e passive. Il sito conserva l'autorità su danni, RNG, turni, premi e salvataggio; Godot rappresenta lo stesso scontro con personaggi animati.

Il primo cast animato completo è Ugo/Cesarini contro Matteo Iazzetta: due corpi per il duo, cinque sequenze24frame per personaggio e gesti separati del dominio. Le sei zone hanno ambientazioni specifiche e cinque varianti boss. Gli incontri supportati usano automaticamente gli sprite; gli altri mantengono temporaneamente le carte finché i loro asset sono pronti. Errori tecnici del renderer consentono di proseguire senza interrompere il combattimento.

## Obiettivi futuri multiplayer confermati il 2026-11-14

La direzione del gioco comprende multiplayer online, compravendita di carte con aste e offerte (bidding), scambi tra giocatori, duelli PvP 1v1 a turni e una successiva modalità classificata (ranked). La conferma del combattimento a turni conserva questi obiettivi e la progressione, la collezione, le mosse, le mosse speciali, le abilità e le passive esistenti.

Questi sistemi multiplayer ed economici sono obiettivi futuri, non funzionalità già implementate o una garanzia che il codice attuale sia già pronto per il multiplayer. Architettura di rete, account, proprietà delle carte, regole di aste/scambi e classifiche richiedono progettazione e verifica separate prima dell'implementazione. La richiesta corrente aggiorna soltanto la documentazione.

## Passaggio in corso

Michele Castaldo è integrato localmente nello stesso standard: identità dalla foto, gi arancione/blu, aureola, idle eretto minaccioso, trasformazione SS3 e ki blast. Undici sequenze del corpo e due effetti separati,24frame ciascuno; animazioni approvate dall’utente il2026-11-06,integrazione autorizzata. Le regole di trasformazione già esistenti restano la fonte dei tempi e dei bonus. Ogni personaggio deve mantenere scala, appoggio e raccordi coerenti; il numero di frame da solo non certifica la fluidità.

## Combattimento a turni confermato il 2026-11-14

L'utente ritira le precedenti richieste di combattimento in tempo reale e conferma il sistema a turni originale, con mosse, mosse speciali, abilità e passive. Il giocatore sceglie l'azione nel proprio turno; effetti, risposta nemica e ricariche seguono le regole a turni esistenti. Le animazioni mostrano preparazione, impatto, reazione e recupero dell'azione scelta. Il controllo diretto dei personaggi e la conversione in tempo reale sono esclusi dalla direzione corrente.

Ordine corrente: pubblicare cast/mappe approvati con apertura automatica; produrre e rivedere Michele; completare progressivamente i nemici e le altre carte; quindi scegliere un miglioramento concreto del combattimento.

## Priorità tattica confermata il2026-11-06

L'utente sceglie decisioni tattiche come centro del gioco e chiede scelte diverse con conseguenze chiare. Vuole scontri equilibrati contro nemici con abilità e debuff propri, vinti attraverso passive e più strategie oltre alle statistiche.

- Intenzione nemica visibile prima della scelta, con effetto e bersaglio.
- Sopportare un debuff per preparare una combo è la risposta preferita; difesa preventiva e purificazione restano alternative interessanti.
- Spendere una risorsa consumabile per purificarsi non deve diventare obbligatorio.
- Preparazione e buona strategia possono compensare differenze di rarità entro una fascia di potenza; non annullano qualsiasi divario.
- Evitare il debuff, consumarlo con una mossa meno importante o sfruttarlo attraverso una passiva devono restare strategie valide: nessuna risposta universalmente obbligata.
- Dopo una sconfitta si deve poter riprovare cambiando carta ed equipaggiamento senza farming preliminare obbligatorio.
- Uno scontro normale ben giocato deve durare circa2–4minuti, con poche decisioni importanti.

Queste sono preferenze di design, non nuove regole già implementate. Prossima proposta consigliata: un solo nemico con intenzione leggibile e debuff riconoscibile, almeno due risposte praticabili senza consumabili obbligatori e un riepilogo che spieghi perché una scelta ha funzionato. Prima servono approvazione del design e criteri di bilanciamento; nessuna modifica a economia o salvataggi in questo lotto.
