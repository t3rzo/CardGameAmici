# Equipaggiamento e bilanciamento — esito verificato

2026-10-26. Proposta approvata esplicitamente dall'utente; esecuzione richiesta nello stesso messaggio.
Base `fc84cf1`; fix `9db1943`; bilanciamento e memoria nel commit successivo dello stesso ramo.

## Comportamento

- Gli oggetti assegnati e utilizzabili influiscono su carta e combattimento. Bonus dal catalogo corrente, non dalle copie storiche salvate.
- HP effettivi = vita base×5 + bonus HP: Sudario aggiunge60 HP. Critico =10% + bonus, limitato0–100%; applicato sia all'attacco base sia a Furia.
- Oggetti solo in inventario, riferimenti pending, copie insufficienti e slot errati non danno bonus. Nessuna cancellazione o migrazione.
- Il combattente resta fissato durante lo scontro; rimozioni o premi non ne cambiano HP/statistiche a metà. Retry e nuovo scontro rileggono il set.
- Budget complessivo fisso per rarità e profili deterministici. Dopo la prima prova con offset±6, usati offset−3/−1/+1/+3 per ridurre le differenze eccessive fra carte dello stesso livello di rarità. Il generatore storico conserva esattamente vecchi intervalli e valori.
- Formula del danno, abilità/cooldown, iniziativa, nomi/rarità, boss5%, accessi, evocazioni, ricompense, XP e Fragment invariati. Matteo ha valori statici diversi in Foresta e Città.

## Misure finali

3.150.000 duelli:25 carte,3 zone,nessun set/set di zona/set massimo,attacchi base e politica con abilità,3.000 repliche per combinazione.1.050 righe aggregate; zero timeout. RNG inizializzato e helper reali del gioco. La politica usa l'abilità pronta e cura solo se recupera almeno una risposta normale; non è un giocatore ottimale. Nessuna azione di consumo pozioni esiste nell'attuale Battle, quindi non è stata inventata nel simulatore.

| Gruppo di riferimento | Normali | Boss | Oggetti di riferimento |
|---|---:|---:|---|

| Foresta · comuni | 91.7% | 68.0% | senza oggetti sui normali; set comune sul boss |
| Città · rare | 90.2% | 68.1% | set raro |
| Torre · epiche/leggendarie | 89.2% | 73.0% | set epico |

Sono medie dei gruppi indicati, non probabilità garantite per qualsiasi carta. Le carte superiori restano più affidabili nelle zone precedenti.

### Eccezioni che contano

- Con set epico il boss Torre resta duro per le epiche:37,5–38,9%; le leggendarie arrivano97,7–99,8%. La media73% non rende equivalenti queste situazioni.
- Un set leggendario realmente disponibile (Ascia del Colosso,Tunica del Cyborg,Amuleto della Stella Morente) porta le tre epiche a70,1%/70,1%/76,8% su3.000 prove ciascuna con seed26102026. Il set massimo dà93,3%/93,3%/98,8%. Per le epiche il set epico è una partenza, il set leggendario è il riferimento consigliato per quel boss.
- Le segrete con set massimo vincono ancora100% contro i boss attuali: il Trio impiega4,66 azioni e finisce mediamente al92,1% HP grazie alla rigenerazione; Michele e Cesarini6,23 azioni e81,5% HP. Non si dichiara una sfida uniforme anche per il miglior equipaggiamento sulle rarità finali.
- I vecchi test verificavano soprattutto che i valori restassero identici al porting. Le nuove regressioni verificano bonus effettivi, budget di rarità, progressione degli oggetti e rischio degli scontri. Le asserzioni del generatore legacy e delle ricompense sono conservate.

## Risultati per singola carta nella zona di riferimento

Politica con abilità; normali mediati uniformemente all'interno della zona. Set di zona, salvo la prima colonna Forestale senza oggetti. Per epiche e superiori la zona di riferimento è Torre; questa tabella non aggiunge nuovi blocchi di accesso.

| Carta | Rarità | Zona | Normali % | Boss con set zona % | Boss senza oggetti % | Boss con set massimo % |
|---|---|---|---:|---:|---:|---:|
| Antonio e Bruno (VARIANT) | leggendario | torre | 100.0 | 99.8 | 9.3 | 100.0 |
| Antonio e Cesarini | leggendario | torre | 100.0 | 97.7 | 4.7 | 100.0 |
| Antonio Marino | non-comune | foresta | 100.0 | 100.0 | 100.0 | 100.0 |
| Antonio e Bruno | raro | città | 90.8 | 57.9 | 0.4 | 100.0 |
| Antonio e Stepan | mitico | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Marco e Antonio | leggendario | torre | 100.0 | 98.8 | 9.1 | 100.0 |
| Marco e Cesarini | epico | torre | 75.4 | 38.9 | 0.0 | 93.0 |
| Marco e Stepan | raro | città | 93.8 | 70.7 | 0.7 | 100.0 |
| Marco e Bruno | non-comune | foresta | 100.0 | 100.0 | 100.0 | 100.0 |
| Marco Manna | raro | città | 94.4 | 72.0 | 0.8 | 100.0 |
| Michele Castaldo | comune | foresta | 99.6 | 84.2 | 1.3 | 100.0 |
| Michele e Antonio | non-comune | foresta | 100.0 | 100.0 | 100.0 | 100.0 |
| Michele e Bruno | comune | foresta | 77.4 | 45.0 | 0.2 | 100.0 |
| Michele e Marco | epico | torre | 74.7 | 38.3 | 0.0 | 93.8 |
| Michele e Stepan | mitico | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Michele e Ugo | raro | città | 81.8 | 71.7 | 0.0 | 100.0 |
| Stepan Maksyimiv | epico | torre | 74.0 | 37.5 | 0.0 | 98.9 |
| Ugo e Cesarini | mitico | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Umberto Cesarini | mitico | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Bruno Silvati | mitico | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Il Trio Tarallo | segreto | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Michele e Cesarini | segreto | torre | 100.0 | 100.0 | 100.0 | 100.0 |
| Bruno e Stepan | esotico | torre | 100.0 | 100.0 | 86.7 | 100.0 |
| Ugo Verola | leggendario | torre | 100.0 | 99.8 | 10.4 | 100.0 |
| Stepan e Cesarini | comune | foresta | 98.1 | 74.8 | 6.3 | 100.0 |

## Verifiche

- Fix: regressioni inizialmente rosse su bonus/HP/critico/minimi e dettaglio, poi43/43 test mirati verdi. Bilanciamento:5/6 nuovi test inizialmente rossi, poi15/15 del gruppo finale verdi; compatibilità73/73.
- Risultato finale:269/269 test dell'intero progetto (`node --import tsx --test tests/*.test.ts`), typecheck (`npm run typecheck -- --incremental false`) e build (`npm run build`) PASS. Build Next segnala soltanto il warning preesistente sul lockfile esterno.
- Regressione aggiuntiva sulla Città: togliere deliberatamente l'override di Matteo fa fallire la soglia di difficoltà (vittorie100%); ripristinarlo riporta il test verde. Il risultato estratto non può mutare il catalogo condiviso. Soglia minima per singola carta contro boss Torre con set epico alzata al35%.
- Browser: componenti reali, router/provider adattati e store reale su una Map in memoria; immagini del repository, effetti audio disattivati nella fixture. Non un E2E del server Next o una prova su dispositivo fisico.
- Schermo stretto319px: nessun overflow orizzontale (contenuto319px), numeri non troncati; testo vita/critico a larghezza intera. Prova visiva nel turno: `/private/tmp/equipment-balance-statistiche.png`.
- Trio con set massimo finale:112ATK/505HP/100DEF/98SPD/28%crit; inventario svuotato nella sola fixture →87ATK/445HP/85DEF/83SPD/10%crit, mantenendo i riferimenti pending.
- Scontro finale contro Bruno con RNG.2: Furia208, attacchi critici139, risposte nemiche14. Rimuovere il set durante lo scontro non cambia i valori. Cura limitata al massimo505; vittoria con491/505 HP. Simulatore: stesso esito,4 azioni giocatore,7 azioni totali,491/505 HP. Retry riprende i valori senza equipaggiamento.
- Revisione indipendente: nessun difetto meccanico necessario da correggere. Evidenziata e documentata la differenza fra media di gruppo e singole carte; non certificati divertimento soggettivo o gioco ottimale.
- Nessun salvataggio reale letto/modificato. Nessuna dipendenza aggiunta. `vercel.json` conserva `git.deploymentEnabled:false`.

## Riproducibilità e integrazione

Rapporto completo rigenerabile con `node --import tsx scripts/balance-report.ts 3000`; nel turno i dati completi sono disponibili in `/private/tmp/balance-after.json`. I set sono dichiarati in `LOADOUTS`, le politiche in `simulateDuel`, i seed in `seededRng`/`matchup`.

Consolidamento e unico push GitHub autorizzati dalla sezione9 di `docs/METODO-DI-LAVORO.md`, con approvazione delle regole ricevuta dall'utente prima dell'implementazione. Stato remoto verificato prima dell'integrazione:mainfc84cf1. Il checkout Desktop e le note delle altre chat restano intatti; integrazione nel solo checkout isolato. Esito SHA/stati dopo il push nella risposta finale, senza secondo push documentale. Nessun deploy o preview Vercel.

Prossimo task singolo: prova di gioco della taratura, concentrata sulle epiche contro boss Torre e sulle segrete con set massimo; eventuali altri cambi alle abilità richiedono un lotto separato.
