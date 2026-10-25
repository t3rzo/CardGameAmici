# B6 — Rapidità: verifica ed effetto approvato

Verificato il 2026-10-25, branch `work/audit-b6-rapidita`, base main `34cdde0`. L’utente ha approvato la gestione proposta e chiesto un controllo rapido dei fix recenti prima di proseguire. Implementazione e pubblicazione seguono il metodo vigente: solo GitHub, Vercel globalmente disabilitato, codice/test/memoria insieme, un commit per fix e merge --no-ff. SHA/stati remoti nella risposta, nessun secondo push documentale.

## Revisione rapida dei fix precedenti

B5: stato posseduto non distruttivo e aggiunta ripetuta senza scritture; B7: pool Torre allineato ai nemici canonici; B13: carta risolta prima di nome/statistiche; Scudo: difesa ×1,3 sulle due risposte nemiche, consumo dopo il danno; Colpo Critico: carica sul prossimo attacco, formula ×1,5 unica, consumo anche con Furia e reset. I punti ricontrollati sono coerenti con le regole documentate. 51 test pertinenti preesistenti superati (`battle`, `combat-presentation`, `shield`, `store`, `battle-stats`). Nessun audit completo, nuova prova produzione o nuova verifica dei controller audio.

Il limite già noto nelle guardie interne di Battle è rilevante per la doppia azione: gli handler ora usano anche HP/turno validi e `finish` ignora ulteriori chiamate a scontro concluso. Non è una certificazione di ogni percorso legacy.

## Difetto e regola applicata

`doubleAttack: true` era ignorato da `useSkill`, che registrava l’uso e chiamava il normale passaggio al nemico. Ora una fase pendente prepara due azioni soltanto al successivo ingresso nel turno del giocatore.

1. Attivazione senza danno → risposta nemica → due azioni manuali del giocatore → una risposta nemica. Attacco o abilità disponibile consumano un’azione; la seconda si abilita dopo 350ms di feedback della prima, senza attacco automatico o timer nemico intermedio.
2. Ricarica5 e decrementi preesistenti: -1 per attacco base e risposta nemica, nessun decremento aggiuntivo per abilità. Con due attacchi: 5→4→3→2→1. Rotazione solo all’uso delle abilità. Con i dati normali, nel turno doppio la ricarica condivisa lascia disponibili i due attacchi base.
3. Tentare la fuga rinuncia al residuo: successo conclude lo scontro, fallimento fa rispondere il nemico. Il bonus non viene rinviato.
4. Vittoria al primo colpo: nessuna seconda azione o risposta, ricompense una sola volta. Sconfitta prima del turno doppio: bonus annullato. Comandi bloccati durante feedback ed esito, anche nei gestori interni.
5. Colpo Critico vale per un solo attacco; Scudo si consuma per risposta nemica. Nessuna modifica a formule, altri effetti o valori del catalogo. Fase/contatore temporanei nella ref, azzerati alla fuga, all’esito e al nuovo scontro; nessuna persistenza.

Helper puro `lib/game/player-actions.ts` decide prosecuzione/vittoria/rinuncia; `Battle` gestisce apertura dei turni, timer e guardie. Preview e indicatore mostrano il bonus; Trappola resta esplicitamente inattiva. Nessuna dipendenza, schema o equipaggiamento aggiunto.

## Verifiche automatiche

- Nuovo test preview fallisce prima del fix: `pending` invece di `rapidity`. Dopo il fix: `node --import tsx --test tests/player-actions.test.ts tests/combat-presentation.test.ts tests/shield.test.ts tests/battle.test.ts`, 25/25. Tre test nuovi sulle transizioni e una nuova preview; normali turni, vittoria con HP zero/negativi e fuga con entrambe le quantità residue coperti.
- `npm test`: 214/214, una sola esecuzione della suite sul codice finale. `npm run typecheck` e `npm run build`: superati, una volta. Dev fermato prima della build e ripristinato su 3103; warning Next sul lockfile esterno preesistente.
- Diff e controllo whitespace eseguiti prima del commit; codice estraneo al lotto e file utente esclusi.

## Browser sul componente reale, store in memoria

Fixture fuori repository, Michele e Cesarini ATK90/HP450/DEF96/VEL97; nemico QA ATK1/HP10000/DEF8/VEL1, RNG0,99 (0,1 per fuga fallita). Statistiche reali del catalogo intatte. Audio e navigazione neutralizzati; provider della fixture completo di `snapshot`, come quello reale, per verificare i premi.

| Caso | Esito osservato |
|---|---|
| Attivazione e prima risposta | HP450→447, nemico10000 invariato; indicatore pendente→2 azioni, ricarica5→4 |
| Due clic ravvicinati sulla prima azione | Un solo danno85, HP nemico9915; comandi disabilitati durante feedback, 1 azione residua e ricarica3; nessuna risposta nemica |
| Seconda azione e risposta | Altri85, nemico9830; bonus assente, ricarica2→1, HP giocatore444 dopo una sola risposta |
| Turno seguente | Un attacco85 seguito subito da risposta, HP441; nessuna doppia azione residua |
| Fuga fallita con due azioni residue | Bonus rimosso, nessun danno al nemico, risposta nemica e turno successivo normale |
| Fuga riuscita dalla seconda azione | Bonus rimosso, nessuna risposta ulteriore; navigazione della fixture confermata |
| Vittoria al primo colpo e doppio clic | Nemico QA HP1→0, nessuna seconda azione/risposta; premio unico35XP/16 Fragment, saldo320→336 e XP250→285 stabili alle letture successive |
| Riprova | HP450 ripristinati, Rapidità iniziale pronta, nessun bonus |
| Sconfitta prima del bonus | Nemico QA ATK10000, HP giocatore0, bonus rimosso, nessuna azione; perdita XP una sola volta nello store in memoria |
| Iniziativa del nemico | QA VEL1000: risposta iniziale normale e due azioni soltanto dopo attivazione e successiva risposta |
| Critico prima del turno doppio | Con rotazione/cooldown sintetici fuori repo, primo attacco127 critico e secondo85 normale, senza risposta intermedia |
| Scudo come prima azione | Con rotazione/cooldown sintetici fuori repo, Scudo2 risposte e 1 azione residua; secondo attacco non consuma Scudo, poi1→assente alle due risposte |
| Reset del bonus pendente | Remount prima del timer nemico: HP450, nessun bonus/vecchia risposta, turno normale |
| Integrità | Bonus, azioni e fuga: zero scritture e JSON identico. Solo premi/perdita XP modificano lo store QA; nessun salvataggio reale usato |

I casi Critico/Scudo usano cooldown0 solo nella fixture per rendere raggiungibili le interazioni; catalogo reale e cooldown condivisi invariati. Prima di completare le prove degli esiti sono stati corretti due difetti della fixture (lettura anticipata del nemico QA e metodo `snapshot` mancante), senza modifiche al provider reale. Fixture/script/log in `/private/tmp/b6-rapidit*`; screenshot `rapidita-qa.png` nell’area visualizzazioni della chat. Nessuna prova in produzione.

B6 resta aperto soltanto per Trappola. Prossimo task singolo: verificarne/concordarne danno effettivo riflesso, arrotondamento ed esiti simultanei prima di implementare. Equipaggiamento ed economia separati.
