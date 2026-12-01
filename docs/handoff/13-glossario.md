# 13 · Glossario

Termini usati nel gioco, nel codice e nelle note. Le definizioni descrivono il
comportamento attuale; non sono promesse per il futuro.

## Gioco

| Termine | Significato |
|---|---|
| **Amico** | Una carta del catalogo. Nel codice è `card`, nel salvataggio è la chiave della collezione. |
| **Evocatore** | Il giocatore. Compare nei titoli dell'interfaccia. |
| **Evocazione / summon** | L'estrazione dal gacha. Costa Fragment, può dare una carta nuova o un duplicato. |
| **Compagnia** | L'insieme delle carte possedute. |
| **Collezione** | La schermata con le carte possedute e la vista catalogo. |
| **Catalogo** | Le 25 carte, anche quelle non possedute. |
| **Roster** | L'elenco delle carte con le rispettive passive. |
| **Kit** | L'insieme delle passive di una carta. |
| **Carta** | L'unità di collezione e di combattimento. Può raffigurare una persona o un duo. |
| **Duo** | Una sola carta con due corpi alleati (per esempio Ugo e Cesarini). HP, turno e sconfitta sono condivisi. |
| **Rarità** | Fascia della carta: comune, non comune, raro, epico, leggendario, esotico, mitico, segreto. |
| **Statistiche** | Attacco, Salute, Difesa, Velocità. Sono generate dal nome e dalla rarità, non salvate. |
| **Punti** | Somma delle statistiche di una carta, usata nella collezione. |
| **Livello carta** | Progresso della singola carta nella collezione. Non cambia le statistiche di combattimento. |
| **XP** | Esperienza del giocatore. Sale vincendo, non con la prova. |
| **Livello giocatore** | Sblocca zone e contenuti. Non si perde mai. |
| **Fragment / FF** | Valuta del gioco. Si ottiene vincendo e con i task; si spende per evocare. |
| **Pozione** | Consumabile che cura durante il combattimento. |
| **Equipaggiamento** | Arma, armatura o accessorio assegnato a una carta. |
| **Copia** | Un esemplare fisico di un oggetto. Una copia può essere assegnata a una sola carta. |
| **Duplicato** | Carta già posseduta. Non crea una seconda carta; conserva livello e data. |
| **Drop** | Oggetto trovato dopo una vittoria, secondo probabilità di zona e rarità. |
| **Task giornaliero** | Obiettivo che si rinnova a mezzanotte, ora Europe/Rome. |
| **Prova** | Combattimento didattico contro 100.000 HP, senza premi, XP o task. |

## Combattimento

| Termine | Significato |
|---|---|
| **Attacco normale** | L'unica azione offensiva del giocatore. |
| **Passiva** | Effetto automatico che si attiva a una condizione. Non richiede un pulsante. |
| **Turno** | Unità di alternanza tra giocatore e nemico. |
| **Iniziativa** | Chi agisce per primo, deciso dalla Velocità. |
| **Rapidità** | Passiva che concede due azioni nel turno successivo, con una sola risposta nemica. |
| **Scudo** | Difesa aumentata per due risposte nemiche, inclusa quella immediata. |
| **Trappola** | Riflesso singolo del 50% del danno finale, per difetto. |
| **Critico** | Danno maggiorato; può essere garantito da un effetto. |
| **Danno finale** | Danno dopo bonus, critico, scudo e riduzioni. È la base di molte passive. |
| **HP effettivi** | HP di combattimento del giocatore: Salute × 5. |
| **HP massimi effettivi** | Massimo dopo equipaggiamento e bonus. Usato per soglie e cure. |
| **Soglia** | Percentuale di HP che fa scattare una passiva. |
| **Cura** | Recupero di HP, limitato al massimo e mai oltre la morte. |
| **Doppio KO** | Entrambi a zero HP. È sempre sconfitta, anche se il nemico muore per riflesso. |
| **Fuga** | Uscita dallo scontro. Rinuncia ai premi e alle azioni residue. |
| **Boss** | Nemico potenziato della zona, con bonus di XP e Fragment. |
| **Zona** | Ambientazione con pool di nemici, livello minimo, mappe e ricompense. |
| **Pool** | Insieme dei nemici estraibili in una zona. |
| **Override** | Statistiche speciali di un nemico in una zona. |
| **Cue** | Evento di presentazione (attacco, impatto, trasformazione, dominio) inviato all'arena. |
| **Snapshot** | Fotografia dei dati di combattimento inviata a Godot. Non contiene il salvataggio. |
| **Runtime** | Pacchetto Web esportato da Godot. |
| **Arena** | La vista Godot opzionale del combattimento. |
| **Fallback** | Vista React usata quando l'arena non è disponibile o non supporta il matchup. |

## Passive e nomi interni

| Nome | Carta | Nota |
|---|---|---|
| **Il Terzo** | Michele Castaldo | Terzo attacco normale con bonus; cue dedicato. |
| **Fondatore** | Michele Castaldo | Lascia 1 HP a un colpo letale, una volta. |
| **Risveglio / SS3** | Michele Castaldo | Trasformazione con nuove statistiche e ki blast. |
| **Brezza prismatica** | Antonio e Bruno (VARIANT) | Riduce il danno finale secondo la risposta nemica. |
| **Compiti da svolgere** | Michele e Bruno | Tre attacchi normali danno un bonus. |
| **Brezza / canini** | Michele e Bruno | Riduzione e recupero con soglie di HP. |
| **Rimpatriata** | Stepan e Cesarini | Cura una volta sotto la soglia. |
| **Combinazione inaspettata** | Stepan e Cesarini | Bonus sui primi attacchi, con autodanno. |
| **Popolano di Casoria** | Antonio Marino | Bonus alternato sui normali. |
| **Rinforzi canini** | Antonio Marino | Forma canina e attacchi potenziati sotto soglia. |
| **Fortuna / Volontà ludopatica** | Ugo e Cesarini | Dado, slot e modificatori. |
| **Scommettitore nato** | Ugo e Cesarini | Jackpot e moneta. |
| **Espansione del dominio** | Ugo e Cesarini | Sequenza di dominio con dado e slot. |
| **Ultima puntata · Jolly Mitica** | Ugo e Cesarini | Finisher automatico con costo e requisiti. |
| **Hakari** | Ugo e Cesarini | Riferimento visivo al tema verde del jackpot. |
| **Pasta rain** | Michele e Stepan | Effetto scenico della passiva Pasta e Piselli. |

## Codice e documentazione

| Termine | Significato |
|---|---|
| **Store** | Oggetto osservabile che espone lo stato e le mutazioni del gioco. |
| **Provider** | Contesto React che crea lo store e gestisce il lock tra schede. |
| **Commit** | Scrittura atomica del salvataggio; avviene solo dopo una persistenza riuscita. |
| **Persist** | Scrittura del salvataggio in `localStorage`. |
| **Schema v1** | Formato canonico del salvataggio, documentato in `docs/data-schema.md`. |
| **Legacy** | Chiavi del vecchio gioco, migrate ma non cancellate. |
| **Migrazione** | Trasformazione dei dati legacy nel formato canonico. |
| **Riparazione** | Correzione campo per campo di un salvataggio incompleto. |
| **Recovery** | Copia conservata prima di un'importazione o di una riparazione. |
| **Backup** | Export manuale del salvataggio. |
| **Lock** | Web Lock `cardGame.writer` che impedisce scritture da due schede. |
| **Conflitto** | Salvataggio cambiato altrove; lo store blocca le scritture. |
| **Sessione temporanea** | Gioco in memoria quando `localStorage` è negato. |
| **Manifest** | Elenco di file, hash e byte del runtime Arena. |
| **Hash** | SHA-256 usato per verificare i file. |
| **Seed** | Valore iniziale del generatore casuale, usato nei test. |
| **RNG** | Generatore di numeri casuali iniettato nelle regole pure. |
| **Resolver** | Funzione pura che applica una passiva o calcola un esito. |
| **Cue** | Vedi sopra: evento di presentazione, non di regola. |
| **Snapshot** | Vedi sopra: dati di sola presentazione. |
| **P0/P1/P2** | Gravità di un problema: bloccante, importante, minore. |
| **WARN/FAIL** | Esiti dei controlli artistici, conservati e non nascosti. |
| **QA** | Verifica, manuale o automatica, documentata. |
| **Handoff** | Questo dossier: ciò che serve per continuare senza il contesto della chat. |

## Parole da non usare

- **“Partita”** nei messaggi dell'interfaccia e nelle nuove note: usare
  **“salvataggio”**.
- **“Skill”** per le passive: le passive sono automatiche, non skill
  selezionabili.
- **“Personaggio”** per una carta duo: la carta è una sola, anche se ha due
  corpi.
- **“Deploy”** come sinonimo di push: su questo progetto il push non pubblica
  il sito.
