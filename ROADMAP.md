# Roadmap del Gacha Game

Questa roadmap deriva dalle criticità elencate nella nota di analisi iniziale. Ogni task va verificato sul codice corrente prima di implementarlo: le note potrebbero non riflettere più lo stato del repository.

## Fase 0 — Migrazione a Next.js/Vercel
- [ ] 0.1 Porting del codice PHP in Next.js + TypeScript. Il primo porting (zip del 2026-10-13) non è mai arrivato nel repository: dal 2026-10-14 viene rifatto in `cardgameamici-nextjs/`, come copia fedele del PHP (bug compresi), lasciando il PHP intatto. Un passo per volta, ognuno con la sua PR:
  - [x] 0.1a Scheletro: Next.js + TypeScript strict, CSS copiati invariati, asset in `public/`, 4 pagine segnaposto collegate.
  - [ ] 0.1b Dati: `config/*.php` → `lib/data/*.ts` (carte, statistiche con `crc32`, pesi rarità, nemici, equipaggiamento, skill, task, zone); test di parità contro l'output del PHP.
  - [ ] 0.1c Logica: `game/functions.php` ed estrazioni pesate → `lib/game/`; test unitari.
  - [ ] 0.1d Salvataggi: `lib/storage.ts` con le stesse 7 chiavi e lo stesso formato; nessuna validazione nuova (è il task 1.3).
  - [ ] 0.1e Galleria (`gallery_view.php` e ricerca autore di `index.php`).
  - [ ] 0.1f Gacha (`gacha_view.php`).
  - [ ] 0.1g Battaglia (`battle_view.php`, carta e zona da query string).
  - [ ] 0.1h Collezione e shell (`collection_view.php`, tema, pannello collezione, task giornalieri, bonus di benvenuto).
- [ ] 0.2 Verifica sul repository reale: `npm install`, `typecheck`, `test`, `build`, avvio in locale. Parzialmente eseguita sullo scheletro (0.1a); da ripetere a porting completo.
- [ ] 0.3 Verifica manuale di galleria, gacha, combattimento, collezione e task nel browser.
- [ ] 0.4 Deploy su Vercel (Root Directory: `cardgameamici-nextjs`) e prova dello stesso percorso in produzione.
- [ ] 0.5 Rimozione del codice PHP, solo dopo 0.3 e con conferma esplicita.
- **Criterio di completamento:** build pulita, schermate raggiungibili, nessun errore in console, deploy online.

## Fase 1 — Stabilizzazione dati e salvataggi (priorità massima, dopo la Fase 0)

### 1.1 — Ricognizione mirata del sistema attuale
- [x] Eseguita sul codice PHP (vedi `PROGRESS.md`); punti principali riverificati il 2026-10-14. Va riletta sul codice Next.js solo dove serve: i punti di lettura/scrittura saranno in `lib/storage.ts` (passo 0.1d).

### 1.2 — Definire il contratto dati canonico
- [ ] Storage: `localStorage` nel browser (verificato sul codice PHP, previsto invariato dal porting). Fa eccezione `admin.php`, che scrive le carte custom su `assets/data/custom_cards.json`.
- [ ] Definire schema canonico e valori predefiniti senza perdere campi già usati.
- [ ] Definire chiavi legacy da migrare e priorità in caso di conflitto.
- [ ] Separare livello giocatore e livello carta.
- **Criterio di completamento:** schema approvato e mappatura vecchio → nuovo documentata. Nessuna modifica distruttiva.

### 1.3 — Implementare caricamento, validazione e salvataggio centralizzati
- [ ] Implementare funzioni centrali solo nel percorso coerente con l'architettura attiva (nel porting: `lib/storage.ts`, passo 0.1d).
- [ ] Gestire JSON malformato e dati incompleti con fallback sicuri senza sovrascrivere dati validi.
- [ ] Validare valuta, XP, livelli, collezione, inventario, equipaggiamento e progressione.
- [ ] Aggiornare `updatedAt` e mantenere i dati validi non riconosciuti quando appropriato.
- **Criterio di completamento:** test su salvataggio valido, mancante, incompleto e corrotto; nessuna perdita dei dati validi.

### 1.4 — Migrazione compatibile dei salvataggi legacy
- [ ] Migrare le chiavi legacy individuate in 1.1 (`dailyTask`, entry di `search.php` senza `stats_rpg`, ecc.).
- [ ] Rendere la migrazione ripetibile senza duplicare valuta, copie o bonus.
- [ ] Conservare temporaneamente il vecchio formato o un backup fino alla verifica.
- [ ] Testare dati parziali, conflitti e migrazione ripetuta.
- **Criterio di completamento:** vecchi dati recuperati correttamente e migrazione idempotente.

### 1.5 — Normalizzare le statistiche
- [ ] Definire nomi interni ASCII (`attack`, `health`, `defense`, `speed`) partendo dalla mappatura usata da `game/battle_view.php`: forza→attacco, mentalità→vita (×5), tecnica→difesa, velocità→velocità.
- [ ] Centralizzare la conversione dei dati legacy (nel porting: in `lib/game/`, passi 0.1b–0.1c).
- [ ] Allineare statistiche carta, nemico, equipaggiamento e combattimento in task separati.
- **Criterio di completamento:** nessun fallback silenzioso causato da chiavi discordanti nei percorsi verificati; test di conversione.

### 1.6 — Collegare le funzionalità al salvataggio canonico
Ordine suggerito, un task per volta:
- [ ] Collezione e creazione delle carte.
- [ ] Valuta e pescate gacha (inclusa la perdita della carta se non si clicca "Aggiungi").
- [ ] Inventario ed equipaggiamento.
- [ ] Combattimento e risultati.
- [ ] Progressione delle zone.
- [ ] Task giornalieri ed eventi reali.
- [ ] Tema e impostazioni.
- **Criterio di completamento:** ogni area legge e aggiorna la fonte canonica; refresh e navigazione non perdono i dati.

### 1.7 — Protezioni e strumenti di recupero
- [ ] Reset esplicito e confermato.
- [ ] Backup/esportazione e importazione validata.
- [ ] Protezione da zone non sbloccate sia nell'interfaccia sia nella logica.
- [ ] Test automatici per lo schema e i casi limite.
- **Criterio di completamento:** procedure di recupero testate e nessuna cancellazione accidentale.

## Fase 2 — Gacha funzionante
- [ ] Pescata singola e multipla.
- [ ] Probabilità documentate e coerenti con il codice.
- [ ] Ricompense garantite iniziali con assegnazione idempotente.
- [ ] Ogni carta ottenuta entra nella collezione.
- [ ] Duplicati gestiti secondo una regola esplicita (copie, frammenti o esperienza).
- [ ] Feedback chiaro al giocatore.

## Fase 3 — Combattimento giocabile
- [ ] Statistiche effettive di giocatore, carte, nemici ed equipaggiamento.
- [ ] Turni e ordine di azione.
- [ ] Abilità e cooldown.
- [ ] Vittoria/sconfitta e ricompense.
- [ ] Nessun blocco dopo la battaglia.
- [ ] Verifica e sblocco progressivo delle zone.

## Fase 4 — Progressione
- [ ] Livello ed esperienza giocatore.
- [ ] Livello ed esperienza carta, distinti.
- [ ] Equipaggiamento e bonus.
- [ ] Difficoltà delle zone e bilanciamento rarità.
- [ ] Obiettivi giornalieri basati su eventi verificabili.

## Fase 5 — Restyling
Il gioco resta un RPG gacha a carte 2D: niente personaggi o combattimenti 3D.
- [ ] UI dark fantasy premium con palette basata sul blu elettrico `#319ce1`.
- [ ] Layout responsive e mobile.
- [ ] Carte leggibili e animate, con effetti dedicati a ogni rarità.
- [ ] Interfaccia di combattimento basata sulle carte.
- [ ] Gacha cinematografico e più chiaro.
- [ ] Animazioni leggere e impostazione per riduzione del movimento.

## Espansioni future (proposte, non pianificate)
Minigiochi che riusano la collezione esistente. Non svilupparli prima che le fasi precedenti siano completate e che l'utente li autorizzi: Duello Lampo, Memory delle Carte, Torre delle Sfide, Sfida delle Rarità, Boss Rush, Puzzle Tattico, Sfida delle Coppie.

## Problemi secondari da verificare in seguito
- [ ] Vecchia applicazione `search.php` e possibile duplicazione della galleria (il porting prevede di eliminarla; oggi è ancora nel repository).
- [ ] Descrizioni o campi mancanti nelle carte.
- [ ] ID DOM non coerenti con gli script.
- [ ] Pozioni droppate ma senza pulsante per usarle; pool nemici della Torre con nomi inesistenti.
- [ ] Immagini, suoni e gif: copiati invariati in `cardgameamici-nextjs/public/` (0.1a); da verificare i nomi con spazi e parentesi negli URL e i fallback esterni.
- [ ] Sicurezza del pannello admin e autenticazione, finché esiste `admin.php`.
- [ ] Gestione delle carte custom senza `admin.php` (nel porting: `CUSTOM_CARDS`).
- [ ] Commit non uniti del branch `claude/sad-tereshkova-cffd98` (fix chiavi velocità e progressione zone): valutarli nelle fasi 1.5 e 3.
- [ ] Eventuali penalità XP alla sconfitta.

## Regola di avanzamento
Non iniziare una nuova fase finché i criteri di completamento della fase precedente non sono verificati. Non lavorare su più task della roadmap nella stessa richiesta, salvo autorizzazione esplicita.
