# Standard sprite del combattimento

**Mario Postongino è il riferimento per idle e attacchi.** Per ogni nuovo set, verificare alla scala dell'arena la variazione di peso e di guardia in idle, e la leggibilità di preparazione, appoggio, contatto e recupero in attacco. Dare a ogni personaggio un gesto riconoscibile. Bruno si distingue per le pause lunghe, i cambi di posa a scatto e gli arresti netti.

**Locomozione predefinita: Mario Postongino.** Un solo scatto breve con abbassamento, spinta, appoggio prima del contatto e ritorno in guardia, campionato dalla distanza effettiva. Il personaggio resta rivolto all'avversario al rientro. Niente loop di corsa usato come ripiego; una movenza diversa si abilita solo se richiesta dall'utente. Matteo conserva i propri scatti irregolari e la ritirata dedicata; Ugo e Cesarini mantengono due pose indipendenti. Le fasi d'impatto e i tempi del gioco non cambiano.

## Lotto illustrato Higgsfield — richiesta 2026-11-17

Ugo e Cesarini è **un'unica carta con due corpi alleati**, mai due avversari: un turno, HP e passive condivisi; attacchi normali alternati e attivazione/sconfitta con entrambi i corpi. Il renderer di produzione già segue questa struttura e non va separato in due carte.

Per la ripresa dei master illustrati presenti nell'account, l'utente ha richiesto esplicitamente Seedance2.5 e confermato le illimitate gratuite: modello `seedance_2_5`,720p,silenzioso,`use_unlim:true`,nessun ripiego sui crediti. Questa autorizzazione sostituisce il vecchio divieto di route video per questo lotto.

La variante conserva contorni illustrati morbidi:24pose/azione,canvas320×320,corpo256px,root160/300,alpha antialias e filtro linear. Una sola scala/root per corpo e tutte le azioni; stride estratto dalla finestra in movimento e guidato dalla distanza. Gli atlas pixel precedenti restano intatti. Dopo approvazione esplicita dell'utente il set è integrato localmente nel renderer principale:adattamento fisso0.5 al corpo logico128,contatti18/6,ingombri combinati per la disposizione mobile. Dettagli e limiti in [art/higgsfield-duo/README.md](../art/higgsfield-duo/README.md). Nessun deploy online implicito.

Standard base richiesto dall'utente il2026-11-05 dopo l'approvazione del duo Ugo/Cesarini; applicato a Matteo Iazzetta. I prossimi personaggi useranno questo riferimento, senza richiedere nuovi sistemi di gioco.

- Un master riconoscibile dalla foto, approvato prima delle animazioni. Stile pixel coerente con i master del duo; proporzioni adulte e silhouette specifica. Nemici rivolti a sinistra,alleati a destra.
-24frame per azione: idle,attacco,gesto skill/difesa,reazione,sconfitta. Il dominio è previsto soltanto per personaggi che lo possiedono già nelle regole. Avere24frame non garantisce da solo la fluidità.
- Corpo in guardia128px,canvas200×180,appoggio100,170. Una sola scala per tutte le azioni: la sconfitta piega il corpo senza ridimensionarlo. Registrazione fissa,nessun adattamento al bounding box di ogni frame. Varianti di taglia richiedono una scelta esplicita.
- Idle ciclico,altre azioni one-shot; preparazione,colpo e recupero leggibili. Guardia condivisa ai confini di attacco/skill/hit,sconfitta mantenuta. Le carte duo hanno corpi e animazioni separati.
- Alpha binaria,palette stabile tra azioni,sampling nearest nel gioco. Una palette può estendere quella del cast per abiti nuovi conservandone i colori esistenti.
- Percorso attuale: generazioni raster reali con host image_gen,quindi strumenti generate2dsprite e finitura pixel; niente PixelLab né video/API esterne a pagamento. Prompt,master,sorgenti,provenienza e QA restano nel progetto. Modello/costo non esposti si registrano come null.
- Accettazione: controllo visivo a dimensione di gioco,mani/piedi/occhiali,silhouette e scala,contatto/ritorno,loop,tagli e alpha su sfondo chiaro/scuro. Riportare gli avvisi quantitativi; i numeri non approvano la qualità artistica. Verificare il renderer e il pacchetto con dati sintetici.
- L'art non governa danni,RNG,timer o premi. Gli eventi del gioco restano la fonte dei tempi; niente modifiche al salvataggio per provare gli sprite.

## Passive e animazioni — richiesta permanente 2026-11-06

- Ogni passiva che si attiva deve avere una presentazione sprite riconoscibile e coerente con il suo effetto. Riutilizzare questa pipeline, i master e gli strumenti esistenti; generare soltanto l'azione/FX mancanti. Non rigenerare il set completo, né aggiungere adesso animazioni alle altre carte.
- Il resolver della regola è l'unica fonte dell'attivazione. Trasmettere nel cue del colpo un identificatore tipizzato e consentito (`passive`), dopo la risoluzione; non ricontare attacchi nel renderer, non dedurre l'evento da HP, timer o log. Un solo cue e una sola animazione per attivazione, anche per abilità offensive, pause, reinvio degli snapshot e colpi letali.
- Primo caso: Michele, «Il terzo» → `michele-il-terzo` → corpo `kamehameha` base/SS3 e raggio azzurro separato. I primi due attacchi restano normali; cure/difese non consumano il contatore. Il renderer valida carta, lato e tipo di azione; gli altri personaggi non ereditano questa animazione.
- Conservare24frame,canvas/root/scala e palette del personaggio; carica,rilascio e recupero alla guardia comune. Raggio/particelle su layer separati, allineati alle mani e allo stesso clock. Nessuna modifica automatica a percentuali, tempi delle regole, RNG, premi o salvataggi.
- Test minimo riutilizzabile: cicli1–6,abilità offensive/non offensive,forme,pause/duplicati,recupero ed esito finale; controllo visivo nel renderer a dimensione reale su desktop/mobile. Salvare prompt,provenienza,QA e anteprima; riportare WARN/FAIL e richiedere la revisione grafica prima del merge.

Mappa dei punti d'ingresso: `lib/game/michele-passives.ts` (esito), `components/Battle.tsx` (cue), `lib/godot-battle.ts` (snapshot), `godot/live/main.gd` (presentazione), `tools/godot/package_michele_passive.py` (nuovi asset). I percorsi futuri si cercano prima con Graphify e si verificano nel checkout corrente.

Riferimenti: [duo](../art/ugo-cesarini/frames24/README.md),[Matteo](../art/matteo-iazzetta/README.md).

Ordine richiesto dopo Matteo: mappa,poi nemici iniziando da Michele Castaldo. Nessuna estensione automatica dell'ambito corrente.

## Leggibilità dei tempi — correzione utente2026-11-06

- Il numero di frame non determina la durata: nel renderer reale attacco/skill durano almeno800ms,reazione almeno600ms; cinematiche già più lunghe mantengono i propri tempi. Cue sorgente intatti,tempi più leggibili nell’adattatore di presentazione. Le azioni successive attendono il gesto per non tagliarlo.
- Mario usa idle10fps e sconfitta16fps; il riepilogo della sua sconfitta attende1.5s dopo la risoluzione unica dei premi. Nessuna nuova percentuale,danno,ricarica o formato salvataggio. Questi tempi sono il riferimento per i prossimi sprite.
