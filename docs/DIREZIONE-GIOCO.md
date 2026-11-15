# Direzione del gioco

## Aggiornamento vigente — 2026-11-15

Pubblicato il lotto cinque kit e note su GitHub main709bc5f, con deploy Vercel disabilitato. L'utente richiede poi di completare tutti i personaggi: tutte25carte hanno ora un kit passivo esplicito nel ramo locale work/complete-passive-roster. Venti carte prima prive di passive ricevono due effetti automatici tematici; niente eredità implicita dai singoli, loadout casuali o comandi aggiuntivi. Michele e gli altri quattro kit già definiti conservano regole/animazioni. [Roster e verifiche](PASSIVE-ROSTER-COMPLETE-2026-11-15.md).

Le note sotto sul limite cinque carte sono storiche e superate dalla nuova richiesta. Completamento del gameplay non significa completamento dei set sprite Godot individuali; FX procedurali presenti, asset dedicati futuri. Multiplayer, aste/offerte, scambi, 1v1 e ranked restano obiettivi futuri nella stessa direzione a turni, normali/passive.

## Decisione finale dell'utente — 2026-11-14

Bilanciamento locale completato su delega: mantenuti i cinque kit, con Ultima Ugo automatica solo entro la finestra finale stimata di due colpi jackpot e mai durante jackpot attivo. Coefficienti, costo, moneta e deadline restano; nessuna vittoria garantita. [Consegna corrente](PASSIVE-BALANCE-COMPLETE-2026-11-14.md) con verifiche, stato locale e limiti. I resoconti sotto descrivono le fasi precedenti.

Taratura locale successiva al playtest dei cinque kit: Brezza recupera40% della perdita effettiva, cap10%HPmassimi; Stepan primi3colpi+50%, Rimpatriata30%; Rinforzi canini sotto40%HP. Michele e Ugo invariati. [Misure e limiti](PASSIVE-BALANCE-PLAYTEST-2026-11-14.md); nessuna nuova mossa attiva o pubblicazione.

Aggiornamento implementativo successivo: su richiesta «adatta TUTTI», tutti e cinque i personaggi con passive sono convertiti localmente nel combattimento principale. Compiti usa tre attacchi, Popolano i normali, Ultima è automatica con costo sopravvivibile. Michele conserva regole e animazioni; aggiunti FX procedurali distinti e accessibili. [Esito completo](PASSIVES-ONLY-ROSTER-2026-11-14.md). Le descrizioni sotto del primo lotto solo Michele sono storiche; nessuna pubblicazione o completamento dei set sprite mancanti è implicito.

Gioco 2D rigorosamente a turni, semplice da comandare: attacco normale e **SOLO PASSIVE** per caratterizzare i personaggi e rendere divertenti gli scontri. Le passive si attivano automaticamente alle proprie condizioni, con animazioni riconoscibili, trasformazioni ed effetti speciali curati. L'obiettivo è la qualità delle interazioni e della presentazione, non aumentare il numero di comandi.

Sono superate le proposte di Guardia/Finta universali, menu di speciali/skill attive e combo/counter selezionabili. Il laboratorio Michele/Bruno resta un esperimento locale storico: la taratura è interrotta e non va integrata nel gioco. Primo adattamento implementato e verificato localmente nel combattimento principale: Michele Castaldo ha Attacca e passive automatiche, senza skill attive o rotazione. Il Terzo, Fondatore, SS3 e le relative animazioni conservano regole e asset. Non è ancora la conversione dell'intero cast né una pubblicazione: gli altri personaggi conservano il flusso precedente finché le loro passive legate alle skill attive non hanno una proposta di conversione esplicita.

Le animazioni rappresentano eventi del resolver a turni: non decidono danni o attivazioni. Mantenere contatori, soglie e risultati comprensibili per il futuro 1v1. Higgsfield Ultra può essere valutato in seguito per la produzione di animazioni/FX; non è ancora scelto un modello/preset, né è autorizzata una generazione a pagamento in questa fase.

Prossimo lotto singolo: scegliere e definire una conversione fra Compiti da svolgere (oggi richiede due skill), Popolano di Casoria (oggi solo skill offensive) e Jolly manuale di Ugo (oggi rischio/costo volontari). Non basta nascondere i comandi: i relativi effetti devono restare raggiungibili e comprensibili senza inventare nuove condizioni automaticamente. Nessun nuovo kit attivo o networking in questo lotto.

## Oggi

CardGameAmici è un gioco di carte collezionabili con progressione, equipaggiamenti, abilità e combattimento a turni. Le carte determinano identità, statistiche e passive. Il sito conserva l'autorità su danni, RNG, turni, premi e salvataggio; Godot rappresenta lo stesso scontro con personaggi animati.

Il primo cast animato completo è Ugo/Cesarini contro Matteo Iazzetta: due corpi per il duo, cinque sequenze24frame per personaggio e gesti separati del dominio. Le sei zone hanno ambientazioni specifiche e cinque varianti boss. Gli incontri supportati usano automaticamente gli sprite; gli altri mantengono temporaneamente le carte finché i loro asset sono pronti. Errori tecnici del renderer consentono di proseguire senza interrompere il combattimento.

## Obiettivi futuri multiplayer confermati il 2026-11-14

La direzione del gioco comprende multiplayer online, compravendita di carte con aste e offerte (bidding), scambi tra giocatori, duelli PvP 1v1 a turni e una successiva modalità classificata (ranked). La scelta SOLO PASSIVE conserva questi obiettivi, la progressione e la collezione; sostituisce la precedente direzione con mosse e skill attive selezionabili.

Questi sistemi multiplayer ed economici sono obiettivi futuri, non funzionalità già implementate o una garanzia che il codice attuale sia già pronto per il multiplayer. Architettura di rete, account, proprietà delle carte, regole di aste/scambi e classifiche richiedono progettazione e verifica separate prima dell'implementazione. La richiesta corrente aggiorna soltanto la documentazione.

## Passaggio in corso

Michele Castaldo è integrato localmente nello stesso standard: identità dalla foto, gi arancione/blu, aureola, idle eretto minaccioso, trasformazione SS3 e ki blast. Undici sequenze del corpo e due effetti separati,24frame ciascuno; animazioni approvate dall’utente il2026-11-06,integrazione autorizzata. Le regole di trasformazione già esistenti restano la fonte dei tempi e dei bonus. Ogni personaggio deve mantenere scala, appoggio e raccordi coerenti; il numero di frame da solo non certifica la fluidità.

## Prima conferma a turni — superata nelle scelte di comando

L'utente ritira le precedenti richieste di combattimento in tempo reale e conferma il sistema a turni originale, con mosse, mosse speciali, abilità e passive. Il giocatore sceglie l'azione nel proprio turno; effetti, risposta nemica e ricariche seguono le regole a turni esistenti. Le animazioni mostrano preparazione, impatto, reazione e recupero dell'azione scelta. Il controllo diretto dei personaggi e la conversione in tempo reale sono esclusi dalla direzione corrente.

Ordine corrente: pubblicare cast/mappe approvati con apertura automatica; produrre e rivedere Michele; completare progressivamente i nemici e le altre carte; quindi scegliere un miglioramento concreto del combattimento.

## Preferenze tattiche storiche del2026-11-06 — da rileggere alla luce di SOLO PASSIVE

L'utente sceglie decisioni tattiche come centro del gioco e chiede scelte diverse con conseguenze chiare. Vuole scontri equilibrati contro nemici con abilità e debuff propri, vinti attraverso passive e più strategie oltre alle statistiche.

- Intenzione nemica visibile prima della scelta, con effetto e bersaglio.
- Sopportare un debuff per preparare una combo è la risposta preferita; difesa preventiva e purificazione restano alternative interessanti.
- Spendere una risorsa consumabile per purificarsi non deve diventare obbligatorio.
- Preparazione e buona strategia possono compensare differenze di rarità entro una fascia di potenza; non annullano qualsiasi divario.
- Evitare il debuff, consumarlo con una mossa meno importante o sfruttarlo attraverso una passiva devono restare strategie valide: nessuna risposta universalmente obbligata.
- Dopo una sconfitta si deve poter riprovare cambiando carta ed equipaggiamento senza farming preliminare obbligatorio.
- Uno scontro normale ben giocato deve durare circa2–4minuti, con poche decisioni importanti.

Queste sono preferenze di design, non nuove regole già implementate. Prossima proposta consigliata: un solo nemico con intenzione leggibile e debuff riconoscibile, almeno due risposte praticabili senza consumabili obbligatori e un riepilogo che spieghi perché una scelta ha funzionato. Prima servono approvazione del design e criteri di bilanciamento; nessuna modifica a economia o salvataggi in questo lotto.
