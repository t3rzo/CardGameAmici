# Boss, ricompense e drop leggibili — specifica approvata

Data: 2026-10-26. Metodo: Superpowers brainstorming. Stato: **approvata, con implementazione esplicitamente autorizzata**. Risposta dell'utente: «Approvo i valori e la specifica, prepara il piano di implementazione con Superpowers. e IMPLEMENTA».

## Richiesta e risultato atteso

L'utente segnala che non si riconosce il boss, non si comprende quando appare, la vittoria non rende evidenti premi migliori e gli equipaggiamenti ottenuti sono poco comprensibili. Ha confermato: «Sì, voglio anche un bonus garantito di XP e Fragment quando sconfiggo il boss. Proponimi i valori e prepara la specifica con tutte le correzioni».

Successo: riconoscere subito il boss, conoscere la sua frequenza, ricevere un bonus certo di XP e Fragment e leggere nel risultato tutti i premi effettivamente ottenuti, con probabilità degli equipaggiamenti coerenti con zona e ruolo.

## Base verificata e perimetro

- Riferimento applicativo letto: `origin/main` locale `fc84cf1d671b2fa2ded70c15a62ab35d9216fbbe`; nel turno di diagnosi `lib/game/battle.ts` è stato controllato anche tramite il connettore GitHub su main. Il checkout Desktop è indietro di 28 commit e contiene modifiche/documenti altrui: non usarne le vecchie note come stato applicativo aggiornato.
- Su questa base gli incontri boss al 5% esistono; mancano etichetta e riepilogo specifici. `resolveVictory` usa ancora il 12% globale e seleziona da tutto il catalogo. Pozioni e oggetti sono nel registro dello scontro, ma non nell'oggetto `Outcome` del riepilogo.
- La presente specifica estende quella del 2026-10-25 sugli incontri; non cambia frequenza, identità, statistiche dei nemici, sblocchi o ripetibilità.
- L'applicazione in combattimento dei bonus degli equipaggiamenti è un lotto separato: `Battle` usa ancora `playerBattleStats(card)` senza equipaggiamento. Qui si chiariscono acquisizione, contenuto e gestione del drop, senza promettere effetti già attivi.
- Il sito pubblico non è stato verificato dal vivo in questa analisi. Nessun salvataggio reale usato per prove.

## Approcci considerati

1. **Consigliato, proposto dall'agente:** bonus fisso per zona, aggiunto ai premi correnti; etichetta boss, informazioni contestuali e riepilogo completo; applicazione delle percentuali oggetti già concordate. Rende visibile una parte garantita e permette di superare anche il miglior nemico normale della zona.
2. Moltiplicatore x2 sui premi correnti: regola breve, ma nella Torre il minimo Fragment di Stepan non supererebbe il massimo di Umberto. Il bonus resterebbe meno facile da distinguere dal premio di base.
3. Soltanto messaggi e riepilogo: intervento minore, ma non soddisfa la richiesta esplicita di bonus garantito né applica le percentuali oggetti concordate.

L'utente ha successivamente approvato valori, approccio consigliato e documento, autorizzando anche piano ed esecuzione diretta. Le indicazioni «proposta» sotto conservano l'origine delle scelte; sono incluse nell'approvazione complessiva.

## 1. Quando appare il boss e come riconoscerlo

| Zona | Boss | Nemici normali |
|---|---|---|
| Foresta di Marzabot | Matteo Iazzetta | Mario Postongino |
| Città di Napoli | Cesarini Shadow | Matteo Iazzetta |
| Torre del Cazzeggio | Stepan il Guerriero | Bruno il Pinguino, Umberto il Dio |

- Ogni nuovo incontro valido ha probabilità indipendente del 5% di essere boss, senza contatori, attese o limite di ripetizioni. Non è garantito un boss ogni 20 scontri.
- Mostrare vicino alla zona: «Boss della zona: [nome] · 5% a ogni nuovo incontro». In un dettaglio apribile: «Ogni incontro è indipendente: il boss può apparire subito, più volte di seguito oppure dopo molti scontri».
- Quando è selezionato il boss, mostrare subito «È apparso il boss della zona!» e un'etichetta persistente «BOSS · Lv. [livello]» sulla carta avversaria. Una cornice distinta accompagna il testo senza affidarsi soltanto al colore. Nessun passaggio obbligatorio aggiuntivo prima di poter agire.
- Matteo è boss soltanto in Foresta. Classificazione e premi usano sempre la coppia zona/nemico effettivi dello scontro; un nemico di ripiego non riceve il ruolo boss se la configurazione non è valida.
- Aggiornamenti del salvataggio e ri-render non cambiano l'avversario o il suo ruolo durante lo scontro.
- Nel riepilogo usare «Nuovo incontro» per l'azione oggi chiamata «Riprova»: genera un nuovo avversario con la stessa distribuzione, senza promettere una rivincita contro lo stesso boss.

## 2. XP e Fragment: proposta di bonus garantito

Si conservano il calcolo attuale della ricompensa di base e il moltiplicatore della zona. **Dopo quel calcolo** aggiungere una sola volta i bonus fissi seguenti, solo per una vittoria contro il boss riconosciuto della zona. I bonus non sono moltiplicati ulteriormente.

| Zona | Bonus XP certo | Bonus Fragment certo | XP totali boss | Fragment totali boss |
|---|---:|---:|---:|---:|
| Foresta | +25 | +10 | 60 | 18–26 |
| Città | +60 | +20 | 142 | 38–54 |
| Torre | +180 | +60 | 400 | 96–131 |

I totali derivano esattamente dalla formula attuale, incluso il suo arrotondamento dopo il moltiplicatore: `floor((rng * (ffMax - ffMin + 1) + ffMin) * moltiplicatore)`. Con RNG nell'intervallo [0, 1), i massimi normali sono Foresta 20 XP/12 Fragment, Città 52 XP/25 Fragment, Torre 320 XP/91 Fragment. Pertanto anche il minimo boss supera entrambi i massimi normali. Non correggere incidentalmente la distribuzione o l'arrotondamento dei premi normali in questo lotto.

Motivazione: bonus crescente con la zona, riconoscibile e garantito anche con un'estrazione Fragment sfavorevole. La frequenza boss resta al 5%; la ricompensa non diventa un premio ripetibile a comando. Sono valori iniziali proposti, verificati aritmeticamente e non ancora validati da prove di bilanciamento.

Prima di agire contro il boss, mostrare «Vittoria: bonus garantito +[XP] XP e +[Fragment] Fragment». Nel risultato separare base, bonus boss e totale per ciascuna valuta, senza sommare nuovamente il bonus al totale visualizzato.

Nessun bonus o drop su fuga, sconfitta, smontaggio del componente o perdita di accesso alla carta/zona. Non assegnare di nuovo ricompense per ri-render, riapertura del risultato o doppio clic. La perdita XP da sconfitta e la progressione di livello corrente restano invariate.

## 3. Equipaggiamenti: percentuali già concordate e selezione proposta

| Zona | Oggetto dopo vittoria normale | Oggetto dopo vittoria boss | Rarità, soltanto se esce un oggetto |
|---|---:|---:|---|
| Foresta | 12% | 30% | comune 60%, non-comune 25%, raro 15% |
| Città | 18% | 45% | epico 70%, leggendario 30% |
| Torre | 25% | 60% | mitico 90%, segreto 10% |

- Al massimo un equipaggiamento per vittoria. Il boss aumenta la probabilità del ritrovamento, senza renderlo garantito né cambiare i pesi di rarità della zona.
- Prima estrazione del ritrovamento, poi della rarità, infine dell'oggetto fra quelli di quella rarità. **Proposta da approvare con questa specifica:** selezione uniforme entro la rarità, usando il catalogo esistente senza nuovi oggetti.
- Mostrare probabilità del ritrovamento e rarità disponibili in un dettaglio «Ricompense della zona», distinguendo chiaramente i pesi condizionati dalle probabilità complessive. Esempio Torre: segreto 2,5% dopo una vittoria normale, 6% dopo una vittoria boss; il 10% vale soltanto fra gli oggetti ritrovati.
- Ogni drop aggiunge una copia all'inventario; un duplicato aumenta le copie disponibili, senza conversioni, sostituzioni, auto-equipaggiamento o cambio delle assegnazioni esistenti. Conservare le regole di possesso già implementate.
- Se una rarità configurata non ha oggetti, gestire esplicitamente l'incoerenza senza pescare oggetti di altre rarità/zone o accreditare oggetti inesistenti. I pesi della tabella devono avere un catalogo non vuoto prima del rilascio.
- Pozioni: conservare il 30% attuale, indipendente dal ritrovamento dell'equipaggiamento. Pozione ed equipaggiamento possono uscire insieme; nessuna nuova garanzia pozioni per i boss.

## 4. Risultato e comprensione del drop

- Titolo «Boss sconfitto!» per vittoria boss, «Vittoria!» per normale. Mostrare nome dell'avversario e zona.
- XP e Fragment: dettaglio base/bonus/totale e avanzamento di livello se avvenuto. Il risultato contiene i valori di quello scontro e non li ricalcola con nuova casualità.
- Pozione ottenuta: «Pozione ×1 aggiunta all'inventario»; nessuna pozione: «Nessuna pozione ottenuta».
- Drop ottenuto: riquadro con icona, nome completo, rarità in testo, tipo (arma/armatura/accessorio), descrizione e modificatori con nomi estesi e segno, inclusi i malus. Esempio: «Attacco +15 · Velocità −2».
- Scrivere «1 copia aggiunta all'inventario. Puoi assegnarla a una carta posseduta». Offrire «Gestisci equipaggiamento» verso il dettaglio esistente della carta usata, verificandone la rotta reale nell'implementazione; nessun equipaggiamento automatico né scrittura al semplice click del collegamento.
- I modificatori sono descritti come proprietà dell'oggetto. Finché il lotto applicazione bonus non sarà implementato, indicare nel dettaglio «I bonus degli equipaggiamenti non sono ancora applicati in combattimento», incluso il critico. Non presentarli come aumenti già attivi del combattente.
- Nessun oggetto: «Nessun equipaggiamento ottenuto · probabilità in questo scontro [12/18/25/30/45/60]%». Non mostrare icone o nomi di oggetti non assegnati.
- Una sconfitta non espone il riepilogo di premi da vittoria. Il registro resta disponibile ma non è l'unico posto dove leggere i ritrovamenti.
- Mobile: contenuto senza overflow orizzontale a 320/375/390 px, dialogo scorrevole in altezza e pulsanti sempre raggiungibili, bersagli almeno 44 px, testo leggibile e focus gestito. L'annuncio boss usa uno stato accessibile senza essere ripetuto a ogni render.

## 5. Dati, confini e file necessari per il piano successivo

Configurazione centralizzata per probabilità, bonus e rarità; interfaccia e calcolo devono leggere gli stessi dati. Ruolo boss e dettaglio del risultato sono stato temporaneo dello scontro: nessun nuovo formato di salvataggio o persistenza del nemico.

File applicativi da valutare: `lib/data/zones.ts`, `lib/game/battle.ts`, `components/Battle.tsx` e il foglio di stile già responsabile dell'arena, da individuare nel piano. Fonti di sola lettura: `lib/data/enemies.ts`, `lib/data/equipment.ts`, `lib/game/equipment.ts`, `components/EquipModal.tsx`, `components/CardDetail.tsx`. Test esistenti pertinenti: `tests/battle.test.ts`; nomi degli eventuali nuovi test si decidono nel piano dopo verifica del repository aggiornato.

Conservare dati, copie, assegnazioni, chiavi legacy e oggetti preesistenti. Nessuna pulizia, migrazione, dipendenza, modifica ai costi gacha, giornaliere, abilità, statistiche nemiche o applicazione dei bonus equipaggiati. Nessun deploy o modifica della configurazione Vercel; automatici Git disabilitati. Implementazione e pubblicazione richiedono i successivi passaggi autorizzati.

## 6. Criteri di accettazione del futuro intervento

1. Estrazione boss: RNG 0 e appena sotto 0,05 selezionano boss; 0,05 e appena sotto 1 selezionano normali. Restano validi pool, ripetibilità, sblocchi e stabilità durante ri-render.
2. Matteo Foresta mostra ruolo/bonus boss; lo stesso Matteo in Città resta normale e non riceve bonus boss. Configurazioni ignote non ricevono privilegi boss.
3. Per ogni zona e valori RNG estremi, XP e Fragment corrispondono ai totali della tabella, con bonus esatto una volta sola. Premi normali invariati; il minimo boss supera i massimi normali documentati.
4. Con prove deterministiche verificare soglie di ritrovamento, soglie cumulative delle rarità, scelta uniforme all'interno della rarità e nessun drop fuori fascia. Verificare assenza oggetto e possibile pozione+oggetto insieme.
5. Boss vinto: etichetta iniziale e persistente, titolo finale, base/bonus/totali, pozione ed eventuale oggetto tutti coerenti con gli accrediti. Normale, sconfitta e fuga mostrano stati coerenti.
6. Duplicato: inventario da N a N+1 copie, assegnazioni conservate. Doppio clic, ri-render e navigazione non ripetono l'accredito dello stesso incontro; accesso revocato annulla premi tardivi.
7. Una sola checklist browser per lotto con boss e normale forzati tramite fixture/store in memoria: anche mobile, nomi lunghi, tutti i drop e assenza drop, dialogo lungo, focus e navigazione all'equipaggiamento. Non forzare casualità nel sito pubblico e non alterare i salvataggi reali.
8. Test mirati e typecheck proporzionati; prima del merge una sola verifica completa degli script disponibili, build e diff finale. Se si modifica logica di valuta, provare anche che un'alterazione deliberata del bonus faccia fallire i test, senza mantenerla nel codice finale.

Questi sono criteri futuri, non verifiche del prodotto già eseguite. La verifica attuale è solo documentale e aritmetica. Dopo approvazione: skill writing-plans, piano breve sequenziale su base aggiornata e isolata; nessun subagente automatico.
