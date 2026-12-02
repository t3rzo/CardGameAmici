# Bug rilevati e stato delle verifiche

Aggiornato il **2026-12-02**, allineato allo stato di `main` (`dda981e`, deploy `dpl_EvVSH5wNqrP9UkGfGJ6Q2xTdU6S2` READY su `gachamico.vercel.app`). Salvataggi invariati.

## Quadro attuale e priorità

Resta **1 problema funzionale confermato** (`B4` carte gratuite). `B1`, `B5`, `B6`, `B7`, `B8`, `B9`, `B10`, `B11`, `B13`, `B15`, `B16` e `B17` sono risolti o superati. `B14` (10 MP3 mancanti) è gestito senza fetch 404.

| Priorità | ID | Impatto attuale | Prossima azione |
|---|---|---|---|
| Alta, decisione necessaria | B4 | Carte gratuite ancora da decidere; possesso equipaggiamento corretto | Concordare separatamente le aggiunte libere delle carte |
| Bassa (contenuti) | B14 | 10 carte senza MP3; nessun 404 grazie a `hasCardSound` | Registrare gli MP3 mancanti quando disponibili |

**Ordine pratico:** B9 corretto e verificato; merge/push GitHub autorizzati dall’utente il 2026-10-25, Vercel disabilitato. Prossimo singolo punto B10: identità/ripetibilità dei boss prima delle altre regole. B4/economia, pozioni e B11 restano separati.

**Verifiche Scudo:** 9 test mirati, suite 206/206, typecheck/build/diff superati. Browser con Battle reale, store in memoria e nemico QA deterministico: HP470→445→420→377 (danni25/25/43); difesa95→123,5→95 e stato2→1→assente. Ricarica4 iniziale con decrementi preesistenti, ripartenza senza buff e zero scritture verificati. Dati del nemico QA solo nella fixture fuori repository. Dettagli in [B6-SCUDO.md](B6-SCUDO.md); nessuna prova della produzione. Gli ID rimandano al report storico [AUDIT-BUG.md](AUDIT-BUG.md).

## 1. Problemi attuali confermati

### B4 — Possesso equipaggiamento corretto; carte gratuite separate

- Corretto il2026-10-26: quantità e possesso validati anche tramite updateSave, selettore limitato al posseduto, vecchi riferimenti conservati e rimozioni esplicite.
- Prove:96 test mirati, suite238/typecheck/build e browser; docs/superpowers/reviews/2026-10-26-b4-possesso-esito.md.
- Resta aperta la scelta CardDetail/addCards che aggiunge carte gratis. Non modificata; bonus e ritrovamenti restano lotti separati.

### B9 — ✓ Accesso alle zone vincolato al livello (2026-10-25)

- **Causa corretta:** il contenitore apriva qualsiasi ID senza usare la policy di availableZones; ora resolveBattleZone applica le soglie1/5/8 prima di pickEnemy/Fight, con attesa ready e option disabilitate.
- **Comportamento verificato:** URL diretto/città codificata, confini4/5 e7/8, ritorno con carta preservata, fallback canonici, cleanup del timer su accesso revocato e nessun riavvio per livello ancora consentito. Blocco/ritorno non scrivono il salvataggio.
- **Prove:** tre test RED prima del fix; 15 test mirati, suite223/223, typecheck/build, QA1–10 sul Battle reale e store in memoria. Fixture provider/router sostituiti: non E2E Next. Piano e riepilogo in [B9](superpowers/plans/2026-10-25-b9-accesso-zone.md). Merge --no-ff e unico push GitHub successivamente autorizzati dall’utente il 2026-10-25; nessun deploy/preview, Vercel disabilitato.

### B10 — ✓ Equipaggiamento e pozioni integrati nello scontro

- **Stato:** Risolto. I bonus equipaggiamento (`equipmentBonuses`) sono integrati in `playerBattleStats` (`lib/game/battle.ts`). Le pozioni sono utilizzabili in battaglia tramite `GameStore.usePotion()` e `applyPotionHeal` (`+35% HP` fino a `maxHp`) in `Battle.tsx` / `BattleCommands.tsx`.

### B11 — ✓ Task giornalieri operativi

- **Stato:** Risolto (2026-10-26). `lib/game/store.ts` (`advanceDailyTasks`, `claimDailyTask`, `refreshDailyTasks`) aggiorna e riscuote i 4 task giornalieri con reset Europe/Rome.

## 2. Rischi residui e punti da verificare

| ID | Stato attuale e verifica necessaria |
|---|---|
| B1 | Protezione UI a HP zero già presente. Nel lotto Rapidità, handler protetti anche da HP/turno e `finish` protetto da `over`, necessari alla doppia azione. |
| B8 | ✓ **Risolto:** curva XP ammorbidita in `lib/game/battle.ts` (`xpToReach(level) = level * 100`). |
| B14 | **Contenuti:** 25 carte, 10 senza MP3 corrispondente (Antonio Marino, Antonio e Bruno, Marco e Stepan, Marco e Bruno, Marco Manna, Michele Castaldo, Michele e Antonio, Michele e Bruno, Michele e Ugo, Stepan e Cesarini). `hasCardSound` in `lib/assets.ts` evita fetch 404 e mostra stato pulito in UI. |
| B16 | ✓ **Risolto:** `resolveVictory` in `lib/game/battle.ts` usa `while (xp >= xpToReach(level + 1))` per supportare passaggi di livello multipli in una sola vittoria. |

## 3. Segnalazioni già corrette o superate

| ID | Stato |
|---|---|
| B6 ✓ | Tutte le sei abilità hanno un effetto. Trappola approvata: una risposta riflette50% del danno finale per difetto, senza ridurre il colpo; consumo/reset e sconfitta simultanea verificati. Ricarica4 e altri effetti preservati; 31 test mirati, suite220, typecheck/build/browser, salvataggi intatti. [Prove Trappola](B6-TRAPPOLA.md), [Scudo](B6-SCUDO.md), [Colpo Critico](B6-COLPO-CRITICO.md), [Rapidità](B6-RAPIDITA.md). |
| B13 ✓ | Battle risolve la carta canonica Michele Castaldo per nome assente/vuoto/inesistente: nome e statistiche condividono lo stesso oggetto. Browser prima/dopo e carta valida alternativa verificati; 201 test, typecheck/build. Fallback numerico generico del motore preservato, nessuna modifica a salvataggi/possesso o catalogo. La vecchia nota sul tema non è stata ricontrollata in questo lotto. |
| B7 ✓ | Pool Torre corretto in `zones.ts`: Bruno il Pinguino e Umberto il Dio. Dati nemici e selettore invariati; test su tutti i riferimenti e selezione deterministica prima/dopo. 201 test, typecheck/build superati; nessun deploy. |
| B15 ✓ | Già superato nel codice Gallery: autore inesistente mostra un avviso esplicito con il nome richiesto e il comando per tornare al catalogo; nessun intervento necessario. Verifica statica, non nuova prova browser. |
| B5 ✓ | Stato posseduto non interattivo; aggiunta con `addCards`, senza rimozione/reset. Browser prima/dopo su store in memoria: livello 7/123 XP e JSON intatti, zero scritture; aggiunta singola preservata. 200 test, typecheck/build. API legacy `toggleCard` mantenuta senza chiamate UI attive; progressi già cancellati non ricostruiti. [Prove e limiti](B5-COLLEZIONE.md). |
| A1 | Nome dell’MP3 di Il Trio Tarallo corretto, commit `9cf787d`; test dell’asset incluso nella suite attuale. Prova online storica registrata in PROGRESS.md. |
| A2 | Ripresa di AudioContext corretta, commit `bb8af5f`; test dedicati inclusi nella suite. |
| A6 ✓ | Pausa/ripresa dalla posizione, annullamento avvio e mute locale accessibile nel dettaglio, applicato anche prima del play Netrunner. Errori/autoplay/cleanup preservati; 199 test, typecheck/build e browser. [Prove e limiti](A6-CONTROLLI-AUDIO.md). |
| A5 ✓ | Ricognizione del dettaglio completata: GIF lazy, foto senza hue-rotate. Corretto il caso concreto della pioggia con movimento ridotto (80→0 timer/nodi), effetto normale preservato. Ritardi MP3 non dimostrati; 194 test, typecheck/build e browser. [Misure e limiti](A5-PRESTAZIONI.md). |
| R2 ✓ | Effetti delle rarità e risultato verticale corretti nel lotto `6ba3ee3`, approvato per il rilascio. Con audio alla scoperta: 191 test, typecheck/build e prove UI. [Prove e limiti](RISONANZA-RARITA.md). |
| R1/A4 ✓ | Canzone della carta mostrata, singolo media a volume 0,7, fallback manuale e cleanup su transizione/riepilogo/uscita; pause tardivo conserva gli errori. Browser reale e tre regressioni nuove, 191 test complessivi. [Dettagli](A4-EVOCAZIONI-AUDIO.md). |
| A3 ✓ | Recupero manuale dal rifiuto autoplay implementato nella scheda carta. 8 test dedicati, 188 complessivi, typecheck/build e prova nel browser reale; errori file e tentativi tardivi gestiti. Limiti in A3-AUDIO.md. |
| B2 | Sovrascritture tra schede protette con lock e controllo dei conflitti; test attuali su lock, conflitti e accesso negato. La segnalazione storica non descrive più il comportamento previsto. |
| B3 | Evocazione e addebito persistiti insieme nel salvataggio; carta conservata anche senza confermare il risultato visivo. Coperto dai test e dalle verifiche locali Risonanza registrate. |
| B12 | L’HUD fittizio 100/100 del vecchio Shell non è usato nelle viste Risonanza; l’arena mostra HP effettivi. |
| B17 | Pannelli Risonanza in dialoghi nativi, renderizzati quando aperti; prove precedenti su Tab, Escape e ritorno del focus. Il vecchio pannello semplicemente spostato fuori schermo non è quello delle viste attive. |

## 4. Ordine di lavoro e limiti

Il 2026-10-24 l’utente ha autorizzato la correzione progressiva dei bug del registro, **un bug per volta**, con verifiche e memoria aggiornata. A3 è il primo intervento concluso in questo percorso. Il lotto visivo R2 è stato approvato insieme al ripristino dell’audio R1/A4 e alla pubblicazione; controlli completi superati. A5 verificato con la correzione concreta del movimento ridotto; nessun nesso media/ritardo MP3 dimostrato. A6 corretto con pausa/ripresa e mute nel dettaglio. B5 corretto eliminando l’azione distruttiva dal dettaglio, senza cambiare salvataggi o regole. B1 ricontrollato su richiesta di sola verifica: protezione del doppio clic già presente, nessun codice cambiato. B7 corretto allineando soltanto i riferimenti della Torre. B13 corretto risolvendo la carta canonica. Scudo implementato con durata e turni verificati. Colpo Critico corretto e verificato; merge/push autorizzati dall’utente il 2026-10-25. Rapidità approvata dall’utente e implementata; revisione rapida B5/B7/B13/Scudo/Critico coerente, 51 test pertinenti. Trappola approvata dall’utente e implementata, compresa la sconfitta simultanea: B6 concluso. Prossimo task singolo: **B10, equipaggiamento**, prima verificare e proporre i bonus. Non applicare alla cieca il report storico; il flusso evocazioni attivo usa il nuovo controller, non il vecchio helper.

Le guardie di B1 nei punti coinvolti sono state rafforzate con Rapidità; altri percorsi non sono stati riesaminati in modo completo. Le scelte su carte gratuite, sblocchi, bonus e bilanciamento vanno concordate; la richiesta di risolvere i bug non definisce da sola nuove regole di gioco.

Le riproduzioni che eliminano carte o assegnano premi vanno eseguite su una sessione QA con copia recuperabile. Nessun salvataggio dell’utente o della produzione è stato modificato per compilare questo registro. Il warning della build sul lockfile esterno è un limite dell’ambiente locale, non una prova di un bug del sito.
