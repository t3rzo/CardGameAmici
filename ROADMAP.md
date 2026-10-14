# Roadmap del Gacha Game

<<<<<<< HEAD
Questa roadmap deriva dalle criticità elencate nella nota di analisi iniziale. Ogni task va verificato sul codice corrente prima di implementarlo: le note potrebbero non riflettere più lo stato del repository.

## Fase 1 — Stabilizzazione dati e salvataggi (priorità massima)

### 1.1 — Ricognizione mirata del sistema attuale
- [ ] Individuare stack, entry point e struttura del repository.
- [ ] Cercare letture/scritture di `cardGameSave`, `cardGameCollection`, `gachaCurrency`, `equippedItems`, `dailyTask`, `dailyTasks`, `welcomeBonus`.
- [ ] Mappare le pagine/moduli che leggono e modificano questi dati.
- [ ] Verificare dove vengono definite e convertite le statistiche delle carte e dei nemici.
- [ ] Riportare evidenze con percorsi e nomi di funzioni; non modificare ancora la logica di gioco.
- **Criterio di completamento:** mappa concisa dei punti di lettura/scrittura e proposta d'integrazione basata sui file reali.

### 1.2 — Definire il contratto dati canonico
- [ ] Confermare quale sistema di storage è effettivamente usato (browser, sessione/server o altro).
=======
Ogni task va verificato sul codice corrente prima di implementarlo: le note potrebbero non riflettere più lo stato del repository.

## Fase 0 — Migrazione a Next.js/Vercel
- [x] 0.1 Porting del codice PHP in Next.js + TypeScript (scritto, vedi `MIGRAZIONE.md`).
- [ ] 0.2 Verifica sul repository reale: `npm install`, `typecheck`, `test`, `build`, avvio in locale.
- [ ] 0.3 Verifica manuale di galleria, gacha, combattimento, collezione e task nel browser.
- [ ] 0.4 Deploy su Vercel e prova dello stesso percorso in produzione.
- **Criterio di completamento:** build pulita, schermate raggiungibili, nessun errore in console, deploy online.

## Fase 1 — Stabilizzazione dati e salvataggi (priorità massima, dopo la Fase 0)

### 1.1 — Ricognizione mirata del sistema attuale
- [x] Eseguita sul codice PHP (vedi `PROGRESS.md`). Va riletta sul codice Next.js solo dove serve: i punti di lettura/scrittura sono ora `components/GameProvider.tsx` e `lib/storage.ts`.

### 1.2 — Definire il contratto dati canonico
- [ ] Storage: `localStorage` nel browser (confermato dall'architettura del porting).
>>>>>>> ad70a31 (versione nextJS)
- [ ] Definire schema canonico e valori predefiniti senza perdere campi già usati.
- [ ] Definire chiavi legacy da migrare e priorità in caso di conflitto.
- [ ] Separare livello giocatore e livello carta.
- **Criterio di completamento:** schema approvato e mappatura vecchio → nuovo documentata. Nessuna modifica distruttiva.

### 1.3 — Implementare caricamento, validazione e salvataggio centralizzati
<<<<<<< HEAD
- [ ] Implementare funzioni centrali solo nel percorso coerente con l'architettura esistente.
- [ ] Gestire JSON malformato e dati incompleti con fallback sicuri.
=======
- [ ] Validare lo schema in `lib/storage.ts` (oggi c'è solo il fallback su JSON malformato).
- [ ] Gestire dati incompleti con fallback sicuri senza sovrascrivere dati validi.
>>>>>>> ad70a31 (versione nextJS)
- [ ] Validare valuta, XP, livelli, collezione, inventario, equipaggiamento e progressione.
- [ ] Aggiornare `updatedAt` e mantenere i dati validi non riconosciuti quando appropriato.
- **Criterio di completamento:** test su salvataggio valido, mancante, incompleto e corrotto; nessuna perdita dei dati validi.

### 1.4 — Migrazione compatibile dei salvataggi legacy
<<<<<<< HEAD
- [ ] Migrare le chiavi legacy individuate in 1.1.
=======
- [ ] Migrare le chiavi legacy (`dailyTask`, entry di `search.php` senza `stats_rpg`, ecc.).
>>>>>>> ad70a31 (versione nextJS)
- [ ] Rendere la migrazione ripetibile senza duplicare valuta, copie o bonus.
- [ ] Conservare temporaneamente il vecchio formato o un backup fino alla verifica.
- [ ] Testare dati parziali, conflitti e migrazione ripetuta.
- **Criterio di completamento:** vecchi dati recuperati correttamente e migrazione idempotente.

### 1.5 — Normalizzare le statistiche
<<<<<<< HEAD
- [ ] Verificare la semantica reale delle statistiche legacy prima di mapparle.
- [ ] Definire nomi interni coerenti, preferibilmente ASCII (`attack`, `health`, `defense`, `speed`) se compatibili col progetto.
- [ ] Centralizzare la conversione dei dati legacy.
=======
- [ ] Definire nomi interni ASCII (`attack`, `health`, `defense`, `speed`) con la mappatura verificata: forza→attack, mentalità→health, tecnica→defense.
- [ ] Centralizzare la conversione dei dati legacy (oggi `legacyToRpg` in `lib/game/stats.ts`).
>>>>>>> ad70a31 (versione nextJS)
- [ ] Allineare statistiche carta, nemico, equipaggiamento e combattimento in task separati.
- **Criterio di completamento:** nessun fallback silenzioso causato da chiavi discordanti nei percorsi verificati; test di conversione.

### 1.6 — Collegare le funzionalità al salvataggio canonico
Ordine suggerito, un task per volta:
- [ ] Collezione e creazione delle carte.
<<<<<<< HEAD
- [ ] Valuta e pescate gacha.
=======
- [ ] Valuta e pescate gacha (inclusa la perdita della carta se non si clicca "Aggiungi").
>>>>>>> ad70a31 (versione nextJS)
- [ ] Inventario ed equipaggiamento.
- [ ] Combattimento e risultati.
- [ ] Progressione delle zone.
- [ ] Task giornalieri ed eventi reali.
- [ ] Tema e impostazioni.
- **Criterio di completamento:** ogni area legge e aggiorna la fonte canonica; refresh e navigazione non perdono i dati.

### 1.7 — Protezioni e strumenti di recupero
- [ ] Reset esplicito e confermato.
<<<<<<< HEAD
- [ ] Backup/esportazione e importazione validata, se compatibili con l'architettura.
- [ ] Protezione da zone non sbloccate sia nell'interfaccia sia nella logica autorevole.
=======
- [ ] Backup/esportazione e importazione validata.
- [ ] Protezione da zone non sbloccate sia nell'interfaccia sia nella logica.
>>>>>>> ad70a31 (versione nextJS)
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
- [ ] Palette `#319ce1`.
- [ ] Layout responsive e mobile.
- [ ] Interfaccia gacha più chiara e carte leggibili.
- [ ] Animazioni leggere e impostazione per riduzione del movimento.

## Problemi secondari da verificare in seguito
<<<<<<< HEAD
- [ ] Vecchia applicazione `search.php` e possibile duplicazione della galleria.
- [ ] Descrizioni o campi mancanti nelle carte.
- [ ] ID DOM non coerenti con gli script.
- [ ] Immagini e fallback esterni.
- [ ] Sicurezza del pannello admin e autenticazione.
=======
- [x] Vecchia applicazione `search.php`: rimossa dal porting.
- [ ] Descrizioni o campi mancanti nelle carte.
- [ ] Pozioni droppate ma senza pulsante per usarle; pool nemici della Torre con nomi inesistenti.
- [ ] Immagini, suoni e gif da spostare in `public/` e da verificare.
- [ ] Gestione delle carte custom senza `admin.php` (oggi in `CUSTOM_CARDS`).
>>>>>>> ad70a31 (versione nextJS)
- [ ] Eventuali penalità XP alla sconfitta.

## Regola di avanzamento
Non iniziare una nuova fase finché i criteri di completamento della fase precedente non sono verificati. Non lavorare su più task della roadmap nella stessa richiesta, salvo autorizzazione esplicita.
