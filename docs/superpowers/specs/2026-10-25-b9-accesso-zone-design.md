# B9 — Accesso alle zone: specifica approvata

Data: 2026-10-25. Stato: **SPECIFICA APPROVATA dall'utente il 2026-10-25**; piano operativo successivamente approvato ed eseguito localmente; verifiche nel [piano](../plans/2026-10-25-b9-accesso-zone.md). Merge/push solo GitHub successivamente autorizzati dall’utente, Vercel disabilitato.
Baseline applicativa: `ec47d10`. Contesto e prove: [quadro verificato](../reviews/2026-10-25-bugfix-readiness.md).

## Risultato atteso

Il livello del giocatore determina se può iniziare uno scontro nella zona richiesta, usando le soglie già presenti e mostrate. Il blocco vale sia per la selezione UI sia per un indirizzo diretto, senza modificare il salvataggio.

È un singolo lotto preparatorio a B10: impedisce di aggirare la progressione dei futuri ritrovamenti per zona. L'utente ha approvato l'applicazione della regola di accesso già dichiarata nel testo; nella fase iniziale aveva richiesto soltanto la scrittura del piano; successivamente ne ha autorizzato l’esecuzione locale.

## Prima e dopo

Prima: al livello1 il Battle reale avvia la Torre e permette di agire; tutte le option sono abilitate. availableZones filtra correttamente i livelli, ma solo nextZone lo usa.

Dopo: la Torre richiede livello8 anche se richiesta tramite URL; il giocatore vede il livello necessario e può tornare alla Foresta. La Città richiede5. Nessuno scontro, timer di attacco o premio viene avviato per una zona bloccata.

## Approcci considerati

- **Consigliato:** bloccare prima della scelta del nemico e del mount di Fight, con messaggio esplicito; disabilitare anche le option sopra livello. Protegge entrambi i punti d'ingresso e rende visibile il motivo del blocco.
- Solo disabilitare la select: insufficiente, l'URL diretto resterebbe utilizzabile.
- Sostituire silenziosamente una zona bloccata con la Foresta: evita lo scontro vietato, ma nasconde il motivo e cambia la zona richiesta senza spiegazione.

L'utente ha approvato questa specifica e il primo approccio il 2026-10-25. Le alternative restano documentate come ragioni della scelta, non come opzioni ancora da scegliere.

## Regole esatte approvate

1. Fonte del livello: livello del giocatore esposto da `useGame().save.level`, non livello della carta o del nemico. Attendere `ready` prima di decidere/avviare uno scontro; durante il caricamento non mostrare un falso blocco basato sul livello iniziale di riserva.
2. Accesso inclusivo `livelloGiocatore >= zona.livelloMin`: Foresta di Marzabot1, Città di Napoli5, Torre del Cazzeggio8. Riutilizzare ZONES, senza duplicare o cambiare le soglie.
3. Risolvere nomi/ID come oggi: zona assente o sconosciuta → Foresta; carta assente o sconosciuta → combattente canonico già esistente. L'ID Città resta `città`, anche se arriva codificato nell'URL. Nessuna nuova normalizzazione o regola di possesso della carta.
4. Se la zona è bloccata: nessuna chiamata a pickEnemy, nessun mount di Fight, nessuna azione di combattimento attiva, premio o scrittura causata dal blocco. Mostrare «Zona bloccata», «Questa zona richiede il livello N. Il tuo livello è L.» e un link «Torna alla Foresta» che preserva la carta già risolta. N e L sono i valori reali, non nuovi parametri di bilanciamento.
5. Negli scontri consentiti, la select continua a mostrare tutte le zone e il requisito esistente, ma le option sopra livello sono disabilitate. Un URL diretto deve comunque essere verificato: non affidarsi alla sola UI.
6. Il controllo deve reagire a un cambiamento reale di livello/zona o a un nuovo salvataggio caricato: se l'accesso non è più consentito, smontare lo scontro e usare il cleanup dei timer già esistente. Non correggere il livello nel salvataggio e non inventare una procedura nuova d'importazione.
7. Nessun nuovo schema o migrazione: salvataggi, chiavi legacy, copie recuperabili, inventario, equipaggiamento, valuta e XP restano invariati. L'assenza di scritture si misura dopo il caricamento della fixture, distinguendola dal normale bootstrap del provider.

## Ambito e file strettamente necessari

- `components/Battle.tsx`: controllo nel contenitore Battle prima della scelta nemico e di Fight; messaggio di blocco; option disabilitate nel selettore esistente. Nessun restyling o nuovo lotto visivo Risonanza.
- `lib/game/battle.ts`: riuso della regola di accesso/risoluzione in una funzione pura testabile, se serve; nome e firma esatti saranno fissati nel piano dopo l'approvazione. Non cambiare playerBattleStats o formule del danno/premi.
- `tests/battle.test.ts`: regressioni pure di accesso e soglie; `tests/battle-stats.test.ts` come regressione del fallback. Eventuali file test nuovi devono essere identificati come proposti nel piano, non presunti esistenti.
- `PROGRESS.md`, `ROADMAP.md`, `docs/BUG-RILEVATI.md` e riga B9 di `docs/AUDIT-BUG.md`: stato e prove del solo lotto, preservando le modifiche documentali già presenti.
- `app/battle/page.tsx` è un chiamante verificato, non un file da modificare salvo causa dimostrata: inoltra già card/zone a Battle.

## Criteri di accettazione osservabili

| Caso | Risultato richiesto |
|---|---|
| Livello1, Foresta | Scontro normale; formula/statistiche/nemici invariati |
| Livello1, Città o Torre via URL | Messaggio e requisiti corretti, nessun Fight, pickEnemy o premio |
| Città, livelli4 e5 | Bloccata a4, consentita esattamente a5 |
| Torre, livelli7 e8 | Bloccata a7, consentita esattamente a8 |
| Livello8, tutte le zone | Accessibili |
| Zona assente o inesistente | Foresta, come prima |
| URL con `zone=citt%C3%A0` | Stessa decisione della Città selezionata normalmente |
| Provider non pronto, poi salvataggio livello8 | Attesa iniziale, poi accesso consentito; nessun avvio prematuro o falso blocco persistente |
| Select a livello1/5/8 | Rispettivamente Foresta / Foresta+Città / tutte; requisiti visibili |
| Scontro attivo, poi accesso divenuto invalido | Blocco, cleanup dei vecchi timer, nessun attacco o premio tardivo |
| Ritorno alla Foresta dal blocco | Stessa carta canonica, zona Foresta e URL coerente |
| Blocco e ritorno, fixture già caricata | Valuta/XP/inventario/equipaggiamento/JSON del salvataggio invariati |

## Verifiche definite nella specifica (esiti nel piano)

- Test di regressione con input e risultati della tabella, rossi prima della correzione e verdi dopo. Contratti/test esatti e comandi selettivi saranno nel piano operativo.
- Comando mirato disponibile: `node --import tsx --test tests/battle.test.ts tests/battle-stats.test.ts`; typecheck con `npm run typecheck`.
- Una passata browser QA su Battle con store in memoria: URL, selettore, caricamento, confini4/5 e7/8, ritorno e nessuna scrittura/premio dal blocco. Non usare salvataggi reali.
- Prima del merge autorizzato: una volta `npm test`, `npm run typecheck`, `npm run build`, riusando risultati sul codice finale; dev fermato prima della build e ripristinato dopo. Controllare il diff.

## Compatibilità, esclusioni e punto di arresto

Nessuna cancellazione o conversione dei dati. Fuori ambito: B4/carte e possesso degli oggetti, nuove percentuali, boss, duplicati, formule HP/critico, pozioni, giornaliere e abilità B6. Un nuovo problema dimostrato nei salvataggi impone di fermarsi e rivedere il lotto, non di includere una migrazione improvvisata.

Direzione B10, percentuali e questa specifica B9 risultano approvate. Identità/ripetibilità boss e altre decisioni restano nei lotti successivi; non bloccano B9. Il piano operativo è stato successivamente approvato ed eseguito localmente.

Esecuzione futura: diretta e sequenziale, `executing-plans`, `test-driven-development`, `verification-before-completion`; un commit per la correzione con memoria/test, annullabile tramite revert del solo commit. Pubblicazione futura solo se autorizzata: merge --no-ff, unico push GitHub e `git.deploymentEnabled: false` mantenuto. L’esecuzione approvata comprende il solo commit locale; nessun merge/push/deploy.

**Prossima azione:** merge/push solo GitHub di B9 autorizzati nel turno successivo; verificare SHA/stati remoti e preservare Vercel disabilitato. Esiti nel [piano operativo](../plans/2026-10-25-b9-accesso-zone.md); successivamente riprendere le decisioni B10, senza implementarle implicitamente.
