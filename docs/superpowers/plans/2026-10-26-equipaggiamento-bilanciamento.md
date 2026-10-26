# Equipaggiamento e bilanciamento — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** applicare i bonus posseduti alle statistiche effettive e rendere progressiva la difficoltà per rarità e zona.
**Architecture:** calcolo puro unico dai bonus del catalogo con assegnazioni validate; snapshot del combattente a inizio scontro. Secondo lotto con budget fissi per rarità e taratura statica dei nemici per zona, verificata da simulatore deterministico delle regole reali.
**Tech Stack:** TypeScript, React19, Next15, node:test/tsx; dipendenze esistenti.
**Spec:** `docs/superpowers/reviews/2026-10-26-equipaggiamento-bilanciamento.md`, approvata dall'utente il26/10, con richiesta esplicita di preparare il piano e procedere con entrambi i lotti.

## Global Constraints

- `HP = vita base × 5 + bonus HP`, minimo1; ATK minimo1, DEF/SPD minimo0.
- Critico `clamp(0.1 + bonus, 0, 1)`; critico garantito ×1.5 una sola volta.
- Solo assegnazioni `usable`, catalogo corrente; nessuna migrazione o mutazione di salvataggi/carte/cataloghi nel calcolo.
- Accessi, boss5%, nomi/rarità, ricompense/valuta/XP, probabilità gacha/drop e regole delle abilità invariati.
- Worktree esistente `work/bilanciamento-equipaggiamento`; esecuzione sequenziale autorizzata nella richiesta, senza ulteriore pausa per la scelta del metodo.
- Nessun deploy Vercel, automatico o manuale; blocco `git.deploymentEnabled:false` preservato.

## Review Focus

- Oggetti storici `pending`, slot errati e copie insufficienti: zero bonus, riferimenti conservati (Task1).
- Bonus HP e critici: unità effettive, malus/minimi, critico garantito e nessun bonus al nemico (Task1/2).
- Modifica equipaggiamento o aggiornamento premi durante uno scontro: snapshot immutato, nuovo incontro aggiornato (Task2).
- Matteo condiviso tra Foresta e Città: difficoltà statica per zona senza dipendere dalla carta o dal livello (Task3).
- Set massimi, carte singole deboli e uso delle abilità: niente medie che nascondano muri o vittorie gratuite (Task3/4).

## Task 1: statistiche effettive e critico

**Files:** `lib/game/equipment.ts`, `lib/game/battle.ts`, commento `lib/data/equipment.ts`; `tests/equipment-effects.test.ts`, `tests/battle-stats.test.ts`.
**Interfaces:** `equipmentBonuses(cardName: string, ownership?: EquipmentOwnership): Stats & {crit: number}`; `PlayerBattleStats extends Stats {critChance:number}`; `playerBattleStats(card?:Card, ownership?:EquipmentOwnership):PlayerBattleStats`; quinto parametro opzionale `critChance=0.1` in `calcDamage`, primi quattro invariati.

- [x] Scrivere regressioni: carta sintetica ATK20/vita30/DEF10/SPD15 con Sudario → HP210, DEF35; tre oggetti Trio attuali →175/535/130/118/65%; inventario non assegnato e `pending` senza effetti; dato non mutato; malus e limiti.
- [x] Eseguire test e osservare i fallimenti prima del fix. Verificare critici con RNG.2: bonus.15 produce critico, default nemico no; garantito applica una sola volta×1.5.
- [x] Implementare il calcolo dal catalogo per nome/slot delle assegnazioni `usable`, quindi integrare HP dopo×5 e critico additivo.
- [x] Eseguire test mirati `equipment-effects`, `equipment-stats`, `battle-stats`, `shield`, `guaranteed-crit`. Aggiornare il vecchio test che confrontava con stats legacy: il contratto diventa carta corrente senza bonus.
- [x] Registrare esito e memoria; commit insieme al collegamento UI Task2, perché solo questo rende il fix fruibile.

## Task 2: dettaglio e combattimento collegati

**Files:** `components/CardDetail.tsx`, `components/Battle.tsx`, `tests/card-access.test.ts`; harness browser temporaneo fuori dal prodotto.
**Interfaces:** consuma `playerBattleStats` e `GameSnapshot.equipmentOwnership`; `Fight` mantiene `PlayerBattleStats` ricevuto al primo mount via stato locale.

- [x] Aggiungere test sul componente reale: dettaglio posseduto con arma/armatura/accessorio mostra statistiche effettive, HP effettivi distinti dalla vita base, probabilità critica; dopo rimozione tornano i valori base. Eseguire prima del collegamento e osservare il fallimento.
- [x] Collegare entrambi i componenti al calcolo comune. Passare `critChance` sia ad attacco base sia a Furia; difesa e cura usano le statistiche effettive. Congelare il combattente per mount di Fight.
- [x] Barre visive limitate a0–100%, numeri effettivi non troncati; mostrare il critico e la vita base senza rifacimento grafico.
- [x] Test mirati e typecheck; browser con componenti veri e store in memoria: equipaggia/rimuovi, danno e HP, modifiche durante scontro, nuovo scontro e riferimenti non validi. Nessun salvataggio reale.
- [x] Aggiornare memoria Gameplay e piano; commit unico `fix: applica equipaggiamento a carta e combattimento`.

## Task 3: taratura verificabile di rarità, oggetti e nemici

**Files:** `lib/game/stats.ts`, `lib/rarity.ts`, `lib/data/equipment.ts`, `lib/data/enemies.ts`, eventuale override statico in `pickEnemy`; `scripts/balance-report.ts`, `tests/balance.test.ts`, test legacy/card/enemy/equipment pertinenti.
**Interfaces:** il generatore canonico usa un budget totale crescente per rarità, con offset deterministici redistribuiti fra quattro statistiche. `genStatsLegacy` mantiene i vecchi intervalli e risultati. Il simulatore usa `playerBattleStats`, `calcDamage`, `resolveShieldedHit`, `resolveTrap`, `resolvePlayerAction` e `SKILLS` reali.

- [x] Preparare simulatore isolato delle azioni con RNG inizializzato, iniziativa, cooldown, rotazione skill, cura/Scudo/Trappola/Rapidità/critico e pozioni opzionali. Politica dichiarata: abilità utile quando pronta, cura solo se recupera almeno il danno nemico normale; altrimenti attacco base. Due skill casuali scelte senza sostituzione per carte senza assegnazione fissa.
- [x] Conservare i risultati prima del bilanciamento, già con bonus funzionanti. Usare set fissi per zona e set massimo; risultati per singola carta: vittorie, azioni, HP residui. Riportare limiti del modello e confronto col componente.
- [x] Scrivere e osservare fallire test su budget crescenti senza squilibri estremi nella stessa rarità, profili diversi, boss più impegnativo dei normali di zona, segrete non immuni ai normali Torre, set massimo limitato e bonus maggiori per rarità nello stesso slot.
- [x] Provare candidati nel simulatore prima di modificare il prodotto. Direzione iniziale: punti medi30/38/46/54/62/70/78/86 e permutazioni di offset−6/−2/+2/+6; budget totale rispettivo120/152/184/216/248/280/312/344. Conservare il generatore legacy separatamente.
- [x] Ridurre i bonus offensivi/critici e ordinare il valore degli oggetti per rarità e slot; mantenere Sudario HP+60. Tarare valori nemici per zona; Matteo può avere statistiche diverse fra boss Foresta e normale Città, fissate dai dati e mai adattate al giocatore. Non cambiare la formula del danno se bastano i dati.
- [x] Presentare tabella candidata e risultati prima di applicarla; applicare la scelta con migliori risultati per carta. Obiettivi di riferimento:80–95% normali,60–75% boss; eccezioni esplicite per set/carte superiori. Non ridurre artificialmente le vittorie delle rarità migliori nelle zone iniziali.
- [x] Eseguire regressioni e simulazioni finali. Aggiornare le vecchie asserzioni che bloccavano i valori intenzionalmente sostituiti, mantenendo controlli su identità, premi e generatore legacy.
- [x] Aggiornare memoria/rapporto valori e commit `balance: progressione rarita equipaggiamenti e nemici`.

## Task 4: verifica finale e revisione

**Files:** piano, rapporto `docs/superpowers/reviews/2026-10-26-equipaggiamento-bilanciamento-esito.md`, memoria Gameplay, indice PROGRESS e sola riga roadmap pertinente.
**Interfaces:** comportamento finale dei Task1–3, nessun altro sistema modificato.

- [x] Eseguire una volta suite completa, typecheck e build sul risultato finale; conservare log con conteggi ed errori. Verificare diff e blocco Vercel.
- [x] Browser finale con fixture: dettaglio e scontro coerenti, nessun overflow, azioni e massimo HP invariati da aggiornamenti dello store, statistiche nuove al retry. Confrontare almeno un esito con simulatore.
- [x] Revisione finale indipendente prevista dalla skill executing-plans; correggere problemi importanti con regressioni RED/GREEN. Nessuna delega dell'implementazione.
- [x] Registrare valori e risultati per carta, limiti di simulazione, salvataggi non toccati. Conservare il lavoro nel ramo; nessun merge/push di altre chat, nessun deploy.

Self-review: firme compatibili fra Task1/2; Task3 cambia cataloghi, pertanto i test del fix devono usare fixture stabili per le somme e leggere i valori correnti per i casi di catalogo. Obiettivi di simulazione sono criteri di taratura da confrontare, non numeri da fabbricare. Autorizzazione utente all'esecuzione già ricevuta.

## Esito di esecuzione

Concluso2026-10-26: fix9db1943, taratura con offset finali−3/−1/+1/+3 invece dei candidati±6,269 test/typecheck/build PASS, QA319px e3,15milioni di duelli. Rapporto e limiti: `../reviews/2026-10-26-equipaggiamento-bilanciamento-esito.md`. Cura/abilità, salvataggi ed economia invariati; pozioni non consumabili nel Battle attuale, quindi non simulate. Eccezioni per singola carta esplicite; set leggendario consigliato alle epiche per il boss Torre. Revisione indipendente senza difetti meccanici. Integrazione e unico push GitHub secondo Metodo§9; nessun Vercel.
