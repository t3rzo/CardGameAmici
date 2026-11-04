# Godot 2D collegato alla progressione reale

Stato: approvato dall’utente il2026-11-03, dopo controllo indipendente senza domande bloccanti; sostituisce l’ipotesi di pubblicare una demo separata. Richiesta: procedere con integrazione nel sito, smettere di rifinire le animazioni, collegare prima la progressione reale. La destinazione finale resta l’intero gioco in Godot.

## Risultato visibile

Nel normale combattimento, quando la carta posseduta è Ugo e Cesarini e l’avversario estratto è Matteo Iazzetta, è disponibile la visuale «Arena 2D». Usa proprio quell’incontro: statistiche effettive, equipaggiamento utilizzabile, HP, due abilità realmente assegnate, passivi, turni e ricompense. Nessun incontro artificiale e nessuna ricompensa di prova.

Il boss viene estratto con la probabilità attuale; non si forza Matteo né si aumenta il5%. La visuale2D compare solo per la coppia supportata, inizialmente in Foresta e Città con i rispettivi dati della zona. Le altre coppie conservano il combattimento funzionante. Il primo rilascio non pretende di coprire tutto il catalogo.

## Approccio

L’utente ha scelto il collegamento alla progressione reale, scartando il primo accesso pubblico a una demo senza progressione. Per questo lotto propongo un collegamento di presentazione: il motore TypeScript già attivo resta l’unica autorità su comandi, casualità, regole, esito e salvataggio; Godot riceve dati e segnali visivi e disegna i fighter/arena approvati. I comandi e il risultato rimangono nel normale flusso del sito. Evita di introdurre subito due motori economici o una migrazione dei salvataggi.

Alternativa considerata: rendere subito autorevole il resolver Godot e riportarne gli esiti nel sito. Richiederebbe un nuovo percorso di liquidazione, verifica di tutte le carte/passive e recupero dello stato. È un lotto successivo, con porting completo della persistenza, non un requisito per vedere i combattimenti reali in2D.

## Responsabilità e contratto

- `components/Battle.tsx` continua a selezionare l’incontro naturale, verificare carta/zona, acquisire `playerBattleStats(card, game.equipmentOwnership)`, applicare skill e usare `applyBattleOutcome` una sola volta. Il renderer non comunica mai premi, danni o vittorie da liquidare.
- Un adattatore tipizzato invia solo l’identità dell’incontro, statistiche/HP visibili, skill corrente/ricarica, fase Ugo e segnali di attacco, impatto, abilità, dado, dominio, slot, jackpot, moneta e sconfitta. Nessun intero salvataggio, inventario o valuta attraversa il collegamento.
- Snapshot e segnali provengono dai punti reali in cui il componente applica e rende visibili gli effetti. Non si ricostruisce un esito da un modello parallelo, né si invia prima della rivelazione il risultato di dado/slot/moneta. Un identificativo per incontro e contatori monotoni scartano messaggi vecchi o ripetuti.
- Il contenitore web valida origine e finestra del frame. Dal frame accetta solo disponibilità/errore del renderer, non comandi economici o esiti. Godot non legge né scrive `cardGame` o altri dati del giocatore.
- La scena Godot integrata parte vuota e silenziosa: nessun `reset_encounter` sintetico, RNG, menu Prova o comando di reset/fuga indipendente. Riutilizza fighter/arena/media, ma non lancia il resolver del prototipo. Il sito resta l’unico proprietario dell’audio per questo lotto.
- Il tempo attivo del combattimento resta quello di `BattleTimeline`. Pausa di visibilità/caricamento e ritorno alla visuale classica devono mantenere un insieme esplicito di motivi di pausa, senza riprendere mentre il documento è nascosto. Montaggio, smontaggio e cambio visuale non consumano azioni e non ricreano l’incontro.

## Caricamento, recupero e pubblicazione

Il download Godot parte solo scegliendo la visuale2D, senza rallentare Hub o evocazioni. Caricamento, timeout, WebGL non disponibile e risorse mancanti mostrano uno stato comprensibile e consentono di continuare con la visuale classica nello stesso incontro. Nessun ricalcolo di RNG, HP o premi al ritorno. UI e controlli conservano etichette/leggibilità e almeno44px; landscape resta la direzione del combattimento2D.

L’export viene preparato in una cartella statica versionata del sito, con tutti i file e un manifesto di integrità; non dipende da Godot installato sul server Vercel. Verificare MIME WASM, percorsi relativi e ritorno al normale combattimento. La build ordinaria deve fallire se il pacchetto richiesto manca o è incoerente; non pubblicare un pulsante rotto. Nessun cambio di progetto/dominio o riattivazione dei deploy Git automatici.

La richiesta di integrare nel sito attivo autorizza a preparare e pubblicare il lotto verificato sul progetto esistente, dopo questo chiarimento di ambito. Prima verificare baseline GitHub/produzione, preservare le modifiche Desktop, eseguire review e controlli finali, poi merge `--no-ff`, un push e deploy manuale. Pubblicare come visuale iniziale opzionale; i test su telefoni fisici rimangono esplicitamente pendenti se non disponibili. Non dichiarare completata la migrazione o accettata la milestone mobile.

## Verifiche di accettazione del collegamento

1. Dati sintetici di QA esercitano il normale percorso: carta posseduta/non posseduta, zona bloccata, bonus equipaggiamento, Matteo con statistiche Foresta/Città e skill realmente assegnate.
2. Stessa sequenza di comandi/RNG in classico e2D produce stati, richieste al sistema dei salvataggi e ricompense identici; vittoria, sconfitta, fuga e allenamento mantengono le rispettive regole. Il frame non può chiedere liquidazioni.
3. Doppi input, doppia fine, segnali ripetuti/obsoleti, reset/navigazione, StrictMode e caricamento fallito non duplicano casualità, avanzamento, premi o scritture. Nessuna modifica dei dati reali durante QA.
4. Confronto visivo con stato host: attacchi/impatti, cambio arena e reveal di Ultima/slot sincronizzati. Il renderer non anticipa valori e non riproduce due volte video/audio.
5. Browser desktop e layout landscape844×390/740×360, recupero senza WebGL, ritorno al classico, nascondi/riprendi. Prove fisiche Safari/Android registrate separatamente, senza sostituirle con screenshot desktop.

## Confini

File previsti: adattatore/protocollo dedicati in `lib/`, componente renderer in `components/`, modifiche locali a `Battle.tsx`, nuova entrata/scena Godot di sola presentazione e script di confezionamento export, relativi test e note. Niente nuove animazioni, carte/passive inventate, probabilità modificate, schema di salvataggio, nuove dipendenze o riscrittura del sistema dei salvataggi.

Decisioni del progettista da approvare: visuale2D opzionale per le sole coppie supportate; autorità delle regole mantenuta nel sito durante la transizione; distribuzione iniziale con stato dei test fisici dichiarato. Il piano esecutivo segue l’approvazione di questo documento.
