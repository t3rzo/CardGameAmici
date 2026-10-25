# B6 — Trappola: effetto approvato e verificato

Verificato il 2026-10-25, base main `b188768`, branch `work/audit-b6-trappola`. L’utente ha approvato esplicitamente regola, sconfitta simultanea, fix/verifiche e merge/push solo GitHub. Vercel mantiene `git.deploymentEnabled: false`; codice/test/memoria insieme, merge --no-ff e unico push. Esiti SHA/stati remoti nella risposta, nessun secondo push documentale.

## Difetto prima del fix e risultato

`lib/data/skills.ts` definisce `reflect: 0.5`, ricarica4 e il testo «Riflette 50% danni subiti al prossimo attacco nemico». Prima del fix, `Battle.useSkill` ignorava `reflect`: consumava l’azione e avviava ricarica/rotazione senza effetto. `enemyTurn` applicava il danno al giocatore tramite `resolveShieldedHit`, senza riflesso o vittoria dalla risposta nemica; la preview segnalava correttamente l’effetto inattivo.

Ora una carica nella ref di Battle riflette il 50% del danno finale di una sola risposta nemica; helper puro `lib/game/trap.ts` calcola HP, riflesso, consumo ed esito, con precedenza alla sconfitta. Salvataggi, statistiche del catalogo e altri effetti invariati.

## Regola approvata e applicata

1. Attivare Trappola consuma un’azione, senza danno immediato, e arma una sola carica sulla prossima risposta nemica, inclusa quella subito dopo l’attivazione. Se Rapidità concede ancora un’azione, la carica attende la risposta dopo la seconda.
2. Il giocatore subisce l’intero colpo normalmente. Il danno da riflettere è `floor(dannoFinaleDelColpo × 0.5)`, dopo difesa, Scudo, critico nemico, arrotondamento e minimo della formula esistente. Base sul danno del colpo, senza limitarlo agli HP residui: un colpo100 su10HP riflette50, ma il giocatore viene comunque sconfitto.
3. Esempi: colpo21 → riflesso10; colpo minimo3 → riflesso1. Nessun minimo aggiuntivo di3 per il riflesso, nessuna seconda applicazione della difesa nemica o di Furia, nessun nuovo tiro critico o catena di riflessi. Colpo Critico garantito del giocatore resta carico per il suo attacco.
4. La carica viene consumata su quella sola risposta, anche al danno minimo. Scudo viene consumato una sola volta come oggi. Il riflesso viene applicato prima di decidere l’esito: giocatore vivo e nemico a zero → vittoria; giocatore a zero, anche con nemico a zero → sconfitta. Nessun pareggio o nuova categoria di premio. Una sola conclusione e assegnazione di ricompense/perdita XP.
5. Ricarica4 e decrementi condivisi preesistenti invariati: attivazione4 → risposta3; rotazione solo dopo l’uso dell’abilità. Trappola non aggiunge azioni e il riflesso non conta come attacco base ai fini della ricarica.
6. Fuga fallita provoca la risposta nemica e può quindi attivare il riflesso. Fuga riuscita, fine dello scontro e nuovo scontro annullano la carica. Stato temporaneo senza accumulo, persistenza o modifiche al catalogo. Se il nemico muore prima di attaccare, nessun riflesso aggiuntivo.

## Implementazione e accettazione

`Battle` arma e consuma la carica, collega il danno già calcolato al nuovo helper e programma una sola conclusione. Vittoria da riflesso blocca il turno come la sconfitta; le guardie esistenti di HP/turno e `finish` sono conservate. Il messaggio transitorio controlla prima gli HP del giocatore, per rispettare la priorità della sconfitta anche quando entrambi sono a zero. Popup/log e indicatore temporaneo esplicitano il riflesso; preview attiva e commento skills aggiornati. Formula del danno, Scudo, cooldown condivisi e valori delle abilità invariati; nessuna dipendenza, migrazione, economia o equipaggiamento aggiunto.

## Verifiche eseguite

- Due controlli preview falliscono prima del fix (`pending` anziché effetto attivo). Test mirati `node --import tsx --test tests/trap.test.ts tests/combat-presentation.test.ts tests/shield.test.ts tests/player-actions.test.ts tests/battle.test.ts`: 31/31 superati. Coperti arrotondamento/minimo, consumo singolo, assenza carica, Scudo/critico senza nuovo tiro casuale, riflesso oltre gli HP residui e priorità degli esiti.
- `npm test`: 220/220, una volta sul codice finale. `npm run typecheck` e `npm run build`: superati, una volta. Dev fermato prima della build e ripristinato su3103; warning Next sul lockfile esterno preesistente. Controllo diff/whitespace prima del commit.
- Browser sul componente reale, store in memoria con provider completo di `snapshot`, fixture/audio/navigazione fuori repository. Michele e Cesarini reale ATK90/HP450/DEF96/VEL97; nemico QA ATK79/HP10000/DEF8/VEL1, RNG0,99 per i casi normali. Nessun salvataggio reale o prova produzione.

| Caso browser | Esito osservato |
|---|---|
| Rotazione reale Rapidità→Trappola, ricariche normali | Dopo Rapidità e tre attacchi, HP387/nemico9745; attivazione Trappola senza danno, carica visibile e ricarica4 |
| Prima risposta con Trappola | Colpo21 e riflesso10; HP366/nemico9735, carica assente, ricarica3 |
| Risposta seguente | Dopo attacco85, HP345/nemico9650; danno nemico21 senza ulteriore riflesso |
| Danno minimo QA ATK1 | Colpo3 e riflesso1, HP447/nemico9999 |
| Critico nemico RNG0,05 | Colpo32 e riflesso16, HP418/nemico9984 |
| Scudo prima di Trappola | Colpi4, secondo colpo riflette2; HP442/nemico9998 e Scudo scaduto dopo due risposte |
| Colpo Critico del giocatore | Dopo riflesso10, carica critica ancora presente; successivo attacco127 la consuma, senza altro riflesso |
| Trappola nella prima azione Rapidità | Carica ancora presente, 1 azione residua e nessun danno al nemico; dopo attacco85, una risposta21/riflesso10 (HP408/nemico9905) |
| Fuga fallita con carica armata | Annullata l’azione residua, risposta21 e riflesso10; carica consumata e turno normale |
| Fuga riuscita con carica armata | Carica annullata, nessuna risposta/riflesso ulteriore; navigazione della fixture confermata |
| Vittoria da riflesso, doppio clic di attivazione | QA nemico HP1, giocatore450→429, nemico0; premio unico35XP/16 Fragment, XP250→285 e saldo320→336 stabili |
| Entrambi a zero | QA ATK10000/HP1: colpo9942/riflesso4971 (nessun limite agli HP residui), nessun premio; su fixture iniziale XP250→225, Fragment320 invariati, un solo aggiornamento. Messaggio transitorio “Scontro in risoluzione” prima della sconfitta |
| Riprova e reset della carica pendente | Nuovo scontro senza carica, HP450; nessun vecchio timer/danno/riflesso dopo il remount |
| Integrità | Bonus/azioni/fuga senza esito: zero scritture, JSON identico. Solo premi/perdita XP modificano lo store QA; nessun dato reale usato |

Per raggiungere le interazioni, alcune fixture modificano soltanto fuori repo ordine delle abilità o cooldown di Scudo/Critico/Rapidità a0; Trappola resta4 e il catalogo reale non cambia. Traccia DOM in `/private/tmp/b6-trap-browser-proof.json`, fixture/script/log in `/private/tmp/b6-trap*` e `/private/tmp/b6-trappola*`. Screenshot `trappola-qa.png` nell’area visualizzazioni della chat: carica armata con ricarica4 e zero scritture.

B6 concluso: tutte e sei le abilità hanno un effetto. Restano B4/B9/B10/B11 nel registro funzionale. Prossimo task singolo B10/equipaggiamento: verificare e proporre i bonus prima di implementare; pozioni, economia e sblocchi separati. Solo GitHub, nessun deploy o preview Vercel.
