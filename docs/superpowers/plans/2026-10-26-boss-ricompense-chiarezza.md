# Boss, ricompense e drop — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Esecuzione diretta, sequenziale; nessun subagente automatico per istruzioni AGENTS dell'utente.

**Goal:** identificare i boss e accreditare/mostrare correttamente bonus garantiti e ritrovamenti per zona, senza modificare i salvataggi preesistenti.

**Architecture:** configurazione ricompense nelle zone, helper puri per classificazione e selezione degli oggetti, estensione del risultato della vittoria. Battle e un componente di riepilogo leggono gli stessi valori calcolati; nessun nuovo formato persistente.

**Tech Stack:** TypeScript, React, Next.js 15, node:test, esbuild esistenti; browser con fixture/store in memoria, nessuna dipendenza aggiunta.

**Spec:** `docs/superpowers/specs/2026-10-26-boss-ricompense-chiarezza-design.md`, approvata insieme ai valori; l'utente ha anche richiesto esplicitamente «e IMPLEMENTA», superando l'ulteriore attesa sul piano.

## Global Constraints

- Base isolata `fc84cf1`, branch `work/boss-ricompense-chiarezza`; non cambiare checkout o documenti delle altre chat.
- Bonus dopo calcolo base: Foresta +25 XP/+10 Fragment; Città +60/+20; Torre +180/+60. Totali boss XP60/142/400, Fragment18–26/38–54/96–131.
- Boss indipendenti al5%, identità/pool invariati. Drop normale/boss12/30%,18/45%,25/60%; rarità60/25/15%,70/30%,90/10%, selezione uniforme entro rarità.
- Nessuna migrazione, pulizia, valuta gacha, nuova dipendenza o applicazione dei bonus equipaggiati. Pozioni30%, premi normali XP/Fragment e arrotondamenti invariati.
- UI italiana, usare «salvataggio»; 320/375/390px senza overflow, dialogo scorrevole e comandi almeno44px.
- Nessun deploy; Vercel Git disabilitato. Nessun merge/push senza revisione del lotto visivo.

## Review Focus

- Matteo normale in Città, configurazioni ignote o contraffatte: niente bonus boss; prove Task1.
- Soglie esatte RNG e catalogo di rarità vuoto: nessun oggetto fuori fascia; prove Task1.
- Doppio clic, ri-render e perdita possesso: una sola assegnazione, nessun premio tardivo; prove browser Task2 con store reale in memoria.
- Oggetto lungo, malus e critico non applicato: testo veritiero, dialogo e comandi raggiungibili; rendering/browser Task2.
- Errore di salvataggio: conservare gestione degli errori esistente e non introdurre scritture dal riepilogo o dalla navigazione; verifica Task2.

## Task 1: Ricompense e drop deterministici

**Files:** modificare `lib/data/zones.ts`, `lib/game/battle.ts`; creare `lib/game/battle-rewards.ts`, `tests/battle-rewards.test.ts`. Aggiornare solo `docs/PROGRESS-GAMEPLAY.md` per le note del lotto.

**Interfaces:**
- `Zone.rewards?`: bonus XP/Fragment boss, chance oggetti normale/boss e pesi rarità; `BOSS_CHANCE` esportata da zones.
- `encounterRewards(zone: Zone, enemy: Enemy): EncounterRewards`, con `isBoss`, `bossXpBonus`, `bossFfBonus`, `equipmentDropChance`, `rarities?`. Validazione rispetto alla zona e al boss canonici.
- `rollEquipmentDrop(rewards: EncounterRewards, rng: Rng, catalog?: readonly EquipmentItem[]): EquipmentItem | undefined`; niente fallback fra rarità.
- `resolveVictory(save, enemy, zoneOrMultiplier: Zone | number, rng?)`: conserva il vecchio caso numerico; per Battle riceve la zona. `VictoryResult` include baseXpGain/baseFfGain, bonus boss, isBoss, equipmentDropChance, potion/drop e totali/save esistenti.

- [x] Scrivere test prima del codice: totali min/max delle tre zone; Matteo Città senza bonus; normale invariato; zona ignota o boss alterato senza privilegi; XP a soglia livello includono bonus una sola volta.
- [x] Testare chance prima/sulla soglia12/30/18/45/25/60%, soglie rarità e scelta primo/ultimo oggetto; oggetto assente, pozione+oggetto, catalogo vuoto, copie/assegnazioni preservate tramite store reale.
- [x] Eseguire `node --import tsx --test tests/battle-rewards.test.ts`: atteso RED perché mancano bonus/filtri.
- [x] Implementare configurazione e helper; usare `BOSS_CHANCE` anche in pickEnemy; mantenere il calcolo base senza refactor della progressione.
- [x] Eseguire test mirati insieme a `tests/battle.test.ts`: atteso PASS; mutare temporaneamente +25 in +24 e verificare fallimento, poi ripristinare.
- [x] Aggiornare memoria e commit dei soli file Task1 con specifica/piano approvati. Nessun push.

## Task 2: Boss riconoscibile e risultato completo

**Files:** modificare `components/Battle.tsx`, `components/redesign/combat.css`; creare `components/BattleRewards.tsx`, `tests/battle-rewards-ui.test.ts`; aggiornare il piano e `docs/PROGRESS-GAMEPLAY.md` con risultati reali.

**Interfaces:** consuma Task1; `BattleRewards({result: VictoryResult, cardName: string, saving?: boolean, saveWarning?: string})` rende premio base/bonus/totale e drop già estratti, senza calcolare/accreditare nuovamente. `Outcome` conserva il risultato completo; identità avversario/zona arrivano dai props stabili dello scontro. Link gestione verso `/gallery?author=<nome codificato>`, rotta esistente verificata.

- [x] Test RED sul componente reale con renderToStaticMarkup: riepilogo boss distingue base/bonus/totali, drop lungo con rarità/tipo/malus, assenza drop con chance, pozione sì/no e link reale codificato. Estendere il test di UI solo per comportamento visibile, senza confronti del sorgente.
- [x] Integrare `resolveVictory(..., zone)` in finish; conservare guardia over, lifecycle e assegnazione esistenti; portare `r` intero nel risultato, senza nuove scritture.
- [x] UI: nome boss/frequenza, dettaglio indipendenza e ricompense zona; annuncio accessibile, etichetta/cornice boss e bonus prima dell'azione; titolo finale boss/normale, avversario/zona; azione «Nuovo incontro».
- [x] Riepilogo: base/bonus/totali, pozione, oggetto/assenza, proprietà estese con malus e avviso bonus non ancora applicati; nessun auto-equipaggiamento. CSS coerente con Risonanza, dialogo scorrevole e target44px.
- [x] Eseguire `node --import tsx --test tests/battle-rewards-ui.test.ts tests/battle-rewards.test.ts tests/battle.test.ts tests/card-access.test.ts` e typecheck: atteso PASS.
- [x] Browser locale con componenti reali, router/provider adattati e store reale in memoria: tre boss, normale Matteo Città, drop/assenza, pozione, sconfitta/fuga, doppio clic, ri-render, annullamento premio se accesso revocato, copia duplicata, gestione equipaggiamento. Nessuna route QA o dipendenza nel prodotto.
- [x] Controllare320/375/390px e desktop, dialogo lungo scorrevole, focus, comandi e assenza overflow; salvare screenshot/prove fuori dai file applicativi. Eseguire una volta detector Impeccable sui target cambiati.
- [x] Ultima verifica: `node --import tsx --test tests/*.test.ts`, `npm run typecheck`, `npm run build`, `git diff --check`; atteso PASS. Stop server dev prima della build, poi ripristino se necessario.
- [x] Revisione finale dell'autore in passata separata (AGENTS vieta subagenti automatici), memoria e secondo commit. Lasciare il ramo locale pronto per revisione utente, senza merge/push/deploy.

## Registro esecuzione

- Baseline iniziale:26/26 test battle/card-access PASS. Dipendenze riusate con collegamento locale, nessuna installazione.
- Piano auto-revisionato: Task2 consuma esattamente i campi di Task1; la conservazione del parametro numerico evita modifiche ai chiamanti/test legacy. Specifica coperta dalle due task e dalla checklist browser.
- Ruling Task2: quota di salvataggio simulata ha mostrato l'avviso sotto il dialogo; aggiunti due soli props di presentazione per mostrare il messaggio già esistente dentro il riepilogo. Nuovo test RED→GREEN; nessuna modifica allo store o alle sue regole di persistenza.
- Verifica finale dopo questa correzione:274/274 test, typecheck/build PASS; browser con stato esclusivamente in memoria e18 registrazioni di scenario/dimensioni. Autorevisione separata, nessun subagente automatico come richiesto da AGENTS; nessun merge/push/deploy.
