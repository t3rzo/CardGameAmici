# 03 · Le 25 carte

> Capitolo generato da `npm run handoff:data`. Non modificare a mano: aggiornare `lib/data/` e rigenerare.

Il catalogo contiene **25 carte** e **54 passive**.
Le statistiche non sono salvate: derivano in modo deterministico da nome e rarità (`lib/game/stats.ts`), quindi un cambio di bilanciamento si applica a tutti i salvataggi.
In battaglia gli HP sono `health × 5`; il critico base è del 10% e il danno è `max(3, floor((ATK − DEF × 0,6) × critico 1,5))`.

## Indice

| # | Carta | Rarità | ATK | HP | DEF | SPD | HP in battaglia | Passive | Ritratto | Audio |
|---:|---|---|---:|---:|---:|---:|---:|---:|---|---|
| 1 | Antonio e Bruno (VARIANT) | leggendario | 63 | 65 | 61 | 59 | 325 | 2 | sì | sì |
| 2 | Antonio e Cesarini | leggendario | 63 | 61 | 59 | 65 | 305 | 2 | sì | sì |
| 3 | Antonio Marino | non-comune | 39 | 41 | 35 | 37 | 205 | 2 | sì | no |
| 4 | Antonio e Bruno | raro | 43 | 49 | 47 | 45 | 245 | 2 | sì | no |
| 5 | Antonio e Stepan | mitico | 77 | 75 | 81 | 79 | 375 | 2 | sì | sì |
| 6 | Marco e Antonio | leggendario | 65 | 59 | 61 | 63 | 295 | 2 | sì | sì |
| 7 | Marco e Cesarini | epico | 57 | 51 | 53 | 55 | 255 | 2 | sì | sì |
| 8 | Marco e Stepan | raro | 45 | 49 | 47 | 43 | 245 | 2 | sì | no |
| 9 | Marco e Bruno | non-comune | 37 | 41 | 35 | 39 | 205 | 2 | sì | no |
| 10 | Marco Manna | raro | 45 | 49 | 47 | 43 | 245 | 2 | sì | no |
| 11 | Michele Castaldo | comune | 29 | 31 | 33 | 27 | 155 | 3 | sì | no |
| 12 | Michele e Antonio | non-comune | 35 | 39 | 41 | 37 | 195 | 2 | sì | no |
| 13 | Michele e Bruno | comune | 27 | 29 | 31 | 33 | 145 | 2 | sì | no |
| 14 | Michele e Marco | epico | 57 | 51 | 53 | 55 | 255 | 2 | sì | sì |
| 15 | Michele e Stepan | mitico | 75 | 79 | 81 | 77 | 395 | 2 | sì | sì |
| 16 | Michele e Ugo | raro | 43 | 47 | 45 | 49 | 235 | 2 | sì | no |
| 17 | Stepan Maksyimiv | epico | 51 | 55 | 57 | 53 | 275 | 2 | sì | sì |
| 18 | Ugo e Cesarini | mitico | 75 | 79 | 77 | 81 | 395 | 5 | sì | sì |
| 19 | Umberto Cesarini | mitico | 77 | 75 | 81 | 79 | 375 | 2 | sì | sì |
| 20 | Bruno Silvati | mitico | 79 | 81 | 77 | 75 | 405 | 2 | sì | sì |
| 21 | Il Trio Tarallo | segreto | 87 | 89 | 85 | 83 | 445 | 2 | sì | sì |
| 22 | Michele e Cesarini | segreto | 83 | 89 | 87 | 85 | 445 | 2 | sì | sì |
| 23 | Bruno e Stepan | esotico | 69 | 73 | 67 | 71 | 365 | 2 | sì | sì |
| 24 | Ugo Verola | leggendario | 63 | 65 | 61 | 59 | 325 | 2 | sì | sì |
| 25 | Stepan e Cesarini | comune | 31 | 33 | 27 | 29 | 165 | 2 | sì | no |

Ritratti presenti: **25/25**. Audio presenti: **15/25**.

## Schede

### 1. Antonio e Bruno (VARIANT)

**Rarità:** leggendario · **ATK** 63 · **HP** 65 · **DEF** 61 · **SPD** 59 · **HP in battaglia** 325

> (SPECIALE VARIANT) Un duo che emana una brezza incredibile!

Ritratto: `/images/Antonio%20e%20Bruno%20(VARIANT).png` · Audio: `/sounds/Antonio%20e%20Bruno%20(VARIANT).mp3`

#### Brezza prismatica

- **Tipo:** Automatica
- **Effetto:** Riduce del 30% i danni finali dell'attacco nemico.
- **Condizioni:** Sulla risposta nemica numero 2 e ogni 2 risposte successive.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Ritorno di corrente

- **Tipo:** Automatica
- **Effetto:** Recupera il 30% degli HP realmente sottratti, massimo 5% degli HP massimi.
- **Condizioni:** Ogni 2 attacchi normali eseguiti, dopo il danno, soltanto se entrambi i combattenti sono ancora vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 2. Antonio e Cesarini

**Rarità:** leggendario · **ATK** 63 · **HP** 61 · **DEF** 59 · **SPD** 65 · **HP in battaglia** 305

> Un duo generalmente di destra!

Ritratto: `/images/Antonio%20e%20Cesarini.png` · Audio: `/sounds/Antonio%20e%20Cesarini.mp3`

#### Intesa inflessibile

- **Tipo:** Automatica
- **Effetto:** Danni finali +35%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Fronte compatto

- **Tipo:** Automatica
- **Effetto:** Riduce del 20% i danni finali dell'attacco nemico.
- **Condizioni:** Sui primi 2 attacchi nemici ricevuti.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 3. Antonio Marino

**Rarità:** non-comune · **ATK** 39 · **HP** 41 · **DEF** 35 · **SPD** 37 · **HP in battaglia** 205

> ANDUNIU

Ritratto: `/images/Antonio%20Marino.png` · Audio: `/sounds/Antonio%20Marino.mp3` (assente)

#### Popolano di Casoria

- **Tipo:** Iniziale
- **Effetto:** Gli attacchi normali alternano ATK +15% e ATK +30%, applicati subito al colpo che li genera. Dopo il colpo al +30% il ciclo riparte dal +15%.
- **Condizioni:** Ogni attacco normale effettivamente eseguito avanza il ciclo. Il bonus aumenta l’ATK equipaggiato prima della difesa nemica e del critico.
- **Limiti:**
  - Cure, potenziamenti, danni riflessi e sanguinamento non avanzano né consumano il ciclo.
  - Con Rinforzi canini i bonus si sommano: ATK +45% sul primo attacco, +60% sul secondo. Decimali conservati; danno arrotondato come nel combattimento.
  - Il ciclo resta invariato durante attivazione e fine dei Rinforzi. Ogni nuovo scontro riparte dal +15%.


#### Rinforzi canini

- **Tipo:** Iniziale
- **Effetto:** Sotto il 40% degli HP massimi ottiene ATK +30% per due suoi turni e Rapidità nel primo. Il primo colpo diretto applica sanguinamento per tre turni nemici: ATK avversario −10% e perdita del 5% dei suoi HP massimi dopo ogni attacco, massimo 15 HP.
- **Condizioni:** Una sola volta per scontro, alla fine di un’azione che causa danno ad Antonio, dopo tutti i danni anche riflessi, soltanto se entrambi sono vivi. La soglia è strettamente sotto il 40%, equipaggiamento incluso. Il primo attacco normale durante i due turni applica sanguinamento una volta, senza rinnovi.
- **Limiti:**
  - Sequenza di 3 secondi con foto temporanea, aura rossa e suono canino: combattimento in pausa senza consumare azioni, turni o ricariche. Il cambio foto non recupera HP e non resuscita.
  - Rapidità concede due azioni nel prossimo turno, massimo due. I Rinforzi durano i due turni successivi di Antonio anche se curato, e terminano dopo l’ultima azione del secondo, prima della risposta nemica. Foto e ATK tornano normali.
  - Se Antonio non attacca durante i Rinforzi, la possibilità di applicare sanguinamento scade. Il sanguinamento già applicato continua anche dopo il ritorno alla forma normale.
  - Il sanguinamento dura tre turni del nemico: ATK −10% senza accumulo; danno HP per difetto anche a zero, senza difesa, critici o riflessi. Dopo il terzo danno l’ATK torna normale.
  - Ordine: attacco nemico, riflessi, sanguinamento, esito e poi eventuale attivazione. In caso di doppio KO è sconfitta. Vittoria, sconfitta e fuga cancellano gli effetti; nuovo scontro ripristina tutto.


### 4. Antonio e Bruno

**Rarità:** raro · **ATK** 43 · **HP** 49 · **DEF** 47 · **SPD** 45 · **HP in battaglia** 245

> Un duo che emana una brezza incredibile!

Ritratto: `/images/Antonio%20e%20Bruno.png` · Audio: `/sounds/Antonio%20e%20Bruno.mp3` (assente)

#### Secondo respiro

- **Tipo:** Automatica
- **Effetto:** Recupera il 18% degli HP massimi, una sola volta per scontro.
- **Condizioni:** Dopo un attacco nemico, se gli HP sono strettamente sotto il 45% del massimo e entrambi i combattenti sono vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Brezza di ritorno

- **Tipo:** Automatica
- **Effetto:** Recupera il 20% degli HP realmente sottratti, massimo 4% degli HP massimi.
- **Condizioni:** Ogni 2 attacchi normali eseguiti, dopo il danno, soltanto se entrambi i combattenti sono ancora vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 5. Antonio e Stepan

**Rarità:** mitico · **ATK** 77 · **HP** 75 · **DEF** 81 · **SPD** 79 · **HP in battaglia** 375

> Uniti da origini ucraine e rumene, Antonio e Stepan fondono forza e astuzia in un'alleanza indissolubile. Il loro legame è sigillato da una frase diventata leggenda — "Ita fasc comporta bini" — eco dell'amico Matteo Iazzetta. Insieme avanzano come un solo corpo per opporsi all'ascesa di Mario Postongino, trasformando la diversità in potere assoluto.

Ritratto: `/images/Antonio%20e%20Stepan.png` · Audio: `/sounds/Antonio%20e%20Stepan.mp3` · GIF: `/gif/matteo.gif`

#### Alleanza indissolubile

- **Tipo:** Automatica
- **Effetto:** ATK +8% per carica, massimo 3 cariche (+24%).
- **Condizioni:** Una carica dopo ogni 2 attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Ita fasc comporta bini

- **Tipo:** Automatica
- **Effetto:** Danni finali +35%.
- **Condizioni:** Ogni 4 attacchi normali eseguiti. Il primo bonus scatta sul colpo 4.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 6. Marco e Antonio

**Rarità:** leggendario · **ATK** 65 · **HP** 59 · **DEF** 61 · **SPD** 63 · **HP in battaglia** 295

> Un duo che ricorda Rocky e Apollo Creed!

Ritratto: `/images/Marco%20e%20Antonio.png` · Audio: `/sounds/Marco%20e%20Antonio.mp3`

#### Uno due

- **Tipo:** Automatica
- **Effetto:** Danni finali +25%.
- **Condizioni:** Ogni 2 attacchi normali eseguiti. Il primo bonus scatta sul colpo 2.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Ancora in piedi

- **Tipo:** Automatica
- **Effetto:** Recupera il 20% degli HP massimi, una sola volta per scontro.
- **Condizioni:** Dopo un attacco nemico, se gli HP sono strettamente sotto il 35% del massimo e entrambi i combattenti sono vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 7. Marco e Cesarini

**Rarità:** epico · **ATK** 57 · **HP** 51 · **DEF** 53 · **SPD** 55 · **HP in battaglia** 255

> Chi dei due sarà il killer...

Ritratto: `/images/Marco%20e%20Cesarini.png` · Audio: `/sounds/Marco%20e%20Cesarini.mp3`

#### Istinto del killer

- **Tipo:** Automatica
- **Effetto:** Danni finali +35%.
- **Condizioni:** Sugli attacchi normali quando il nemico è strettamente sotto il 35% degli HP massimi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Conto in sospeso

- **Tipo:** Automatica
- **Effetto:** Riflette il 25% degli HP realmente persi, massimo 5% degli HP massimi del difensore.
- **Condizioni:** Sulla risposta nemica numero 2 e ogni 2 risposte successive, dopo la protezione. Soltanto se sopravvive al colpo.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Il riflesso non può essere critico, generare altri riflessi o avanzare i contatori di attacco. Doppio KO: sconfitta.


### 8. Marco e Stepan

**Rarità:** raro · **ATK** 45 · **HP** 49 · **DEF** 47 · **SPD** 43 · **HP in battaglia** 245

> UNA FUSIONE!!!

Ritratto: `/images/Marco%20e%20Stepan.png` · Audio: `/sounds/Marco%20e%20Stepan.mp3` (assente)

#### Impatto di fusione

- **Tipo:** Automatica
- **Effetto:** Danni finali +30%.
- **Condizioni:** Sui primi 2 attacchi normali.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Sincronia crescente

- **Tipo:** Automatica
- **Effetto:** ATK +10% per carica, massimo 3 cariche (+30%).
- **Condizioni:** Una carica dopo ogni 3 attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 9. Marco e Bruno

**Rarità:** non-comune · **ATK** 37 · **HP** 41 · **DEF** 35 · **SPD** 39 · **HP in battaglia** 205

> Un abbinamento interessante...

Ritratto: `/images/Marco%20e%20Bruno.png` · Audio: `/sounds/Marco%20e%20Bruno.mp3` (assente)

#### Calma prima del colpo

- **Tipo:** Automatica
- **Effetto:** Riduce del 25% i danni finali dell'attacco nemico.
- **Condizioni:** Sui primi 2 attacchi nemici ricevuti.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Scatto inatteso

- **Tipo:** Automatica
- **Effetto:** Danni finali +40%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 10. Marco Manna

**Rarità:** raro · **ATK** 45 · **HP** 49 · **DEF** 47 · **SPD** 43 · **HP in battaglia** 245

> MURCIA

Ritratto: `/images/Marco%20Manna.png` · Audio: `/sounds/Marco%20Manna.mp3` (assente)

#### Ritmo Murcia

- **Tipo:** Automatica
- **Effetto:** Danni finali +25%.
- **Condizioni:** Ogni 2 attacchi normali eseguiti. Il primo bonus scatta sul colpo 2.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Passo laterale

- **Tipo:** Automatica
- **Effetto:** Riduce del 30% i danni finali dell'attacco nemico.
- **Condizioni:** Sulla risposta nemica numero 3 e ogni 3 risposte successive.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 11. Michele Castaldo

**Rarità:** comune · **ATK** 29 · **HP** 31 · **DEF** 33 · **SPD** 27 · **HP in battaglia** 155

> MIKE

Ritratto: `/images/michele-original.png` · Audio: `/sounds/Michele%20Castaldo.mp3` (assente)

#### Il Terzo

- **Tipo:** Iniziale
- **Effetto:** Ogni terzo attacco infligge il 33% di danni finali aggiuntivi. Il bonus si cumula con i colpi critici e attiva la sua animazione dedicata.
- **Condizioni:** Gli attacchi normali avanzano il contatore automaticamente. Ogni attacco diretto conta una volta: non serve selezionare una mossa speciale.
- **Limiti:**
  - Cure, potenziamenti e danni riflessi non avanzano il contatore. Il danno aggiuntivo è arrotondato per difetto.
  - Il conteggio riparte da zero a ogni scontro e dopo il colpo potenziato. La trasformazione conserva gli attacchi accumulati.


#### Fondatore

- **Tipo:** Iniziale
- **Effetto:** Michele sopravvive al primo colpo letale con 1 HP.
- **Condizioni:** Si attiva automaticamente quando un attacco nemico dovrebbe sconfiggerlo, anche durante il Risveglio.
- **Limiti:**
  - Una sola volta per scontro. La trasformazione non ripristina la carica.
  - Fondatore interviene prima della verifica della trasformazione. Se è già consumata, un altro colpo letale provoca la sconfitta.


#### Risveglio

- **Tipo:** Trasformazione
- **Effetto:** Recupera il 63% degli HP massimi e ottiene attacco +66% e difesa +33% fino alla fine dello scontro.
- **Condizioni:** Si trasforma automaticamente dopo un attacco subito, se gli HP sono strettamente sotto il 33% del massimo e sia Michele sia il nemico sono ancora vivi. Prima si risolvono Fondatore, il danno riflesso e l’esito dello scontro.
- **Limiti:**
  - Trasformazione e cura avvengono una sola volta per scontro. Il recupero si aggiunge agli HP rimasti, è arrotondato per difetto e non supera il massimo.
  - I bonus usano le statistiche di inizio scontro, equipaggiamento incluso. HP massimi, velocità e probabilità di critico non cambiano. Le statistiche conservano i decimali; il danno finale è arrotondato per difetto.
  - Il Terzo e Fondatore mantengono il proprio stato. I bonus della forma si applicano automaticamente agli attacchi e alla difesa.
  - L’animazione mette in pausa il combattimento per circa 5 secondi. Non consuma azioni, non concede turni extra e non fa avanzare le ricariche.


### 12. Michele e Antonio

**Rarità:** non-comune · **ATK** 35 · **HP** 39 · **DEF** 41 · **SPD** 37 · **HP in battaglia** 195

> Un duo che gasa!

Ritratto: `/images/Michele%20e%20Antonio.png` · Audio: `/sounds/Michele%20e%20Antonio.mp3` (assente)

#### Gas condiviso

- **Tipo:** Automatica
- **Effetto:** Danni finali +35%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Spalla amica

- **Tipo:** Automatica
- **Effetto:** Recupera il 20% degli HP massimi, una sola volta per scontro.
- **Condizioni:** Dopo un attacco nemico, se gli HP sono strettamente sotto il 40% del massimo e entrambi i combattenti sono vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 13. Michele e Bruno

**Rarità:** comune · **ATK** 27 · **HP** 29 · **DEF** 31 · **SPD** 33 · **HP in battaglia** 145

> Che duo di merda!

Ritratto: `/images/Michele%20e%20Bruno.png` · Audio: `/sounds/Michele%20e%20Bruno.mp3` (assente)

#### Leggera Brezza Amichevole

- **Tipo:** Iniziale
- **Effetto:** All’inizio del turno successivo recupera il 40% del danno subito, fino al 10% degli HP massimi.
- **Condizioni:** Contano gli HP realmente persi per attacchi normali nemici, dopo la difesa. Il recupero è automatico, prima di scegliere l’azione, e non consuma azioni.
- **Limiti:**
  - Cura pari al minore tra il 40% del danno e il 10% degli HP massimi, equipaggiamento incluso, arrotondata per difetto anche a 0 HP. Non supera gli HP massimi.
  - Esclusi danni riflessi, danni nel tempo e costi in HP. Si consuma una volta per turno, anche con azioni aggiuntive passive; non si conserva per i turni seguenti.
  - Non salva da un colpo letale e non resuscita. Fine dello scontro e fuga annullano il recupero in attesa.


#### Compiti da svolgere

- **Tipo:** Iniziale
- **Effetto:** Completati i compiti, ottiene attacco +20% e difesa +20% fino alla fine dello scontro.
- **Condizioni:** Esegui tre attacchi normali: ogni attacco valido completa un compito. Il terzo conclude automaticamente la preparazione.
- **Limiti:**
  - Tentativi bloccati, passive e fuga non avanzano i compiti. Una sola attivazione per scontro, senza accumulo; progressi e bonus ripartono da zero a ogni scontro.
  - Il bonus scatta dopo l’azione conclusiva, senza aumentarne retroattivamente il danno. La difesa aumenta già prima della risposta nemica.
  - Bonus sulle statistiche di inizio scontro, equipaggiamento incluso, senza arrotondamenti intermedi. HP massimi, velocità e probabilità di critico non cambiano.


### 14. Michele e Marco

**Rarità:** epico · **ATK** 57 · **HP** 51 · **DEF** 53 · **SPD** 55 · **HP in battaglia** 255

> Un duo di scoppiati farmer!

Ritratto: `/images/Michele%20e%20Marco.png` · Audio: `/sounds/Michele%20e%20Marco.mp3`

#### Farm coordinato

- **Tipo:** Automatica
- **Effetto:** ATK +8% per carica, massimo 3 cariche (+24%).
- **Condizioni:** Una carica dopo ogni 2 attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Raccolto condiviso

- **Tipo:** Automatica
- **Effetto:** Recupera il 30% degli HP realmente sottratti, massimo 5% degli HP massimi.
- **Condizioni:** Ogni 3 attacchi normali eseguiti, dopo il danno, soltanto se entrambi i combattenti sono ancora vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 15. Michele e Stepan

**Rarità:** mitico · **ATK** 75 · **HP** 79 · **DEF** 81 · **SPD** 77 · **HP in battaglia** 395

> Eredi della stirpe dei Cantini, custodi di una dimora a 11 m e 55 dove la realtà si piega. Con la loro Pasta e Piselli hanno il potere di abbattere le mura dell anima.

Ritratto: `/images/Michele%20e%20Stepan.png` · Audio: `/sounds/Michele%20e%20Stepan.mp3` · GIF: `/gif/casa11m55.gif`

#### Pasta e Piselli

- **Tipo:** Automatica
- **Effetto:** Danni finali +70%.
- **Condizioni:** Ogni 4 attacchi normali eseguiti. Il primo bonus scatta sul colpo 4.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Dimora dei Cantini

- **Tipo:** Automatica
- **Effetto:** Recupera il 25% degli HP massimi, una sola volta per scontro.
- **Condizioni:** Dopo un attacco nemico, se gli HP sono strettamente sotto il 40% del massimo e entrambi i combattenti sono vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 16. Michele e Ugo

**Rarità:** raro · **ATK** 43 · **HP** 47 · **DEF** 45 · **SPD** 49 · **HP in battaglia** 235

> Un duo che ancora litiga su brawlhalla!

Ritratto: `/images/Michele%20e%20Ugo.png` · Audio: `/sounds/Michele%20e%20Ugo.mp3` (assente)

#### Rivincita di Brawlhalla

- **Tipo:** Automatica
- **Effetto:** Danni finali +35%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Competizione amichevole

- **Tipo:** Automatica
- **Effetto:** Recupera il 20% degli HP realmente sottratti, massimo 4% degli HP massimi.
- **Condizioni:** Ogni 2 attacchi normali eseguiti, dopo il danno, soltanto se entrambi i combattenti sono ancora vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 17. Stepan Maksyimiv

**Rarità:** epico · **ATK** 51 · **HP** 55 · **DEF** 57 · **SPD** 53 · **HP in battaglia** 275

> STEEEEPAAAAN

Ritratto: `/images/Stepan%20Maksyimiv.png` · Audio: `/sounds/Stepan%20Maksyimiv.mp3`

#### Oltre il limite

- **Tipo:** Automatica
- **Effetto:** ATK +5% per carica, massimo 4 cariche (+20%).
- **Condizioni:** Una carica dopo ogni 1 attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Fiato sotto controllo

- **Tipo:** Automatica
- **Effetto:** Riduce del 30% i danni finali dell'attacco nemico.
- **Condizioni:** Sulla risposta nemica numero 3 e ogni 3 risposte successive.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 18. Ugo e Cesarini

**Rarità:** mitico · **ATK** 75 · **HP** 79 · **DEF** 77 · **SPD** 81 · **HP in battaglia** 395

> Hakari non ha mai imparato la tecnica maledetta inversa... JACKPOT!

Ritratto: `/images/Ugo%20e%20Cesarini.png` · Audio: `/sounds/Ugo%20e%20Cesarini.mp3` · GIF: `/gif/hakari.gif`

#### Fortuna

- **Tipo:** Statistica
- **Effetto:** Statistica unica cumulabile da 0% a 100%. Influenza la slot e, soltanto durante il jackpot, le probabilità del dado.
- **Condizioni:** Parte da 0% a ogni scontro. Non aumenta i critici e non modifica né la moneta né la verifica al 50% del dominio.
- **Limiti:**
  - Dado in jackpot: probabilità positiva 50% + metà della Fortuna; 100% con Fortuna 100%. Le tre facce positive restano equiprobabili. Si usa la Fortuna prima del lancio.
  - Slot: jackpot 1 + 0,49 × Fortuna %, coppia 27 + 0,23 × Fortuna %, nessuna corrispondenza 72 − 0,72 × Fortuna %. A Fortuna 100%: 50% coppia, 50% jackpot.


#### Volontà Ludopatica

- **Tipo:** Iniziale
- **Effetto:** Ogni colpo diretto valido aggiunge ATK +3% cumulabile senza limite e Fortuna +3%. Se critico: Fortuna +6% e cura del 5% degli HP massimi.
- **Condizioni:** Attacchi normali diretti. I guadagni arrivano dopo il colpo; l’ATK si calcola sul valore iniziale con equipaggiamento.
- **Limiti:**
  - Durante il jackpot: ogni colpo ATK +12% e Fortuna +6%; se critico, Fortuna +24% e cura del 10% degli HP massimi. Gli accumuli ottenuti restano fino a fine scontro.
  - Cure, potenziamenti, riflessi e danni nel tempo non attivano Volontà. Cure per difetto, senza superare il massimo, soltanto se entrambi sono vivi dopo tutti i danni.


#### Scommettitore nato

- **Tipo:** Iniziale
- **Effetto:** Prima del primo attacco del turno tira un dado. 1: ATK −10%, DEF −5%; 2: ATK +10%, DEF +5%, Fortuna +10%; 3: ATK −20%, DEF −15%; 4: ATK +20%, DEF +15%, Fortuna +15%; 5: ATK −40%, DEF −25%; 6: ATK +40%, DEF +25%, Fortuna +20%.
- **Condizioni:** Un solo lancio per turno, condiviso dalle azioni aggiuntive passive. Cure e potenziamenti non fanno tirare. Ogni faccia ha probabilità 1 su 6 fuori dal jackpot, anche nel dominio.
- **Limiti:**
  - Il dado moltiplica ATK e DEF già modificati da equipaggiamento e altri bonus. ATK/DEF scadono all’inizio del prossimo turno; Fortuna resta accumulata. Il 6 non garantisce un colpo critico.
  - Due positivi anche non consecutivi concedono una verifica al 50%: fallimento torna a 0/2; successo apre automaticamente il dominio prima dell’attacco. Non si carica durante dominio, jackpot o riposo; durante coppia sì.


#### Espansione del dominio: Sindrome del giocatore sfrenato

- **Tipo:** Automatica
- **Effetto:** All’apertura cura il 20% degli HP massimi, ATK +15%, DEF +20%. Dura il turno corrente e il successivo. Raddoppia i benefici positivi del dado, incluso quello che apre il dominio; probabilità e penalità restano invariate.
- **Condizioni:** Apertura automatica dopo la verifica riuscita al 50%. All’inizio del terzo turno termina il dominio e compare una slot a tre rulli 0–9, prima delle azioni e del dado.
- **Limiti:**
  - Slot senza corrispondenze: Fortuna −20% e ricarica subito da 0/2. Coppia in qualsiasi posizione: Fortuna +15%, cura 30%, ATK/DEF +20% per il turno della slot e quello successivo. Coppia e dominio possono sommarsi senza prolungare le scadenze.
  - Qualsiasi tris è jackpot: cura 80%, ATK +80%, DEF +40%, CRIT +10% additivo; REGEN immediata del 90% degli HP persi per danni nemici diretti, riflessi o nel tempo. Esclusi costi e autodanni; nessuna cura dopo danno letale.
  - Jackpot dura il turno della slot e il successivo. Volontà potenziata e dado influenzato dalla Fortuna. Poi un turno di riposo senza carica, quindi ripartenza da 0/2. Cure e variazioni di Fortuna della slot avvengono una sola volta.


#### Ultima puntata · Jolly Mitica

- **Tipo:** Iniziale
- **Effetto:** Moneta equilibrata 50% Testa / 50% Croce, indipendente dalla Fortuna. Testa: costo 40% degli HP massimi prima dei benefici; se sopravvivi, cura 80% e jackpot speciale per due turni. All’inizio del terzo tuo turno, se il nemico vive, HP a zero e sconfitta irrecuperabile.
- **Condizioni:** Automatica prima del primo attacco del turno: Fortuna ≥60%, almeno due dadi negativi, una slot senza corrispondenze, HP superiori al costo del 40% massimo e nemico nella finestra finale stimata di due colpi jackpot. La stima include ATK accumulato/equipaggiato e difesa nemica, con dado neutro e senza critici; non garantisce la vittoria. Attende fuori finestra o durante un jackpot già attivo. Una volta per scontro, senza pulsanti aggiuntivi.
- **Limiti:**
  - Testa sostituisce gli effetti temporanei e azzera la carica; conserva ATK e Fortuna accumulati. Si attiva solo se il costo è sopravvivibile; difesa e REGEN non riducono il costo.
  - Croce: Fortuna −40%, DEF −15% iniziale fino a fine scontro, carica a 0/2. Nessun danno HP; gli effetti attivi continuano. L’uso è consumato anche con Croce.
  - La moneta mette in pausa per 450 ms senza consumare azioni, turni o ricariche. due attacchi nello stesso turno valgono un turno. Doppio KO è sconfitta. Nuovo scontro ripristina tutto, anche dopo fuga.


### 19. Umberto Cesarini

**Rarità:** mitico · **ATK** 77 · **HP** 75 · **DEF** 81 · **SPD** 79 · **HP in battaglia** 375

> Un Dio del Conflitto generato da un soffio celeste, egli è il Tekken GOD...

Ritratto: `/images/Umberto%20Cesarini.png` · Audio: `/sounds/Umberto%20Cesarini.mp3` · GIF: `/gif/eldenring.gif`

#### Tekken God

- **Tipo:** Automatica
- **Effetto:** Danni finali +45%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Punizione divina

- **Tipo:** Automatica
- **Effetto:** Riflette il 30% degli HP realmente persi, massimo 6% degli HP massimi del difensore.
- **Condizioni:** Sulla risposta nemica numero 2 e ogni 2 risposte successive, dopo la protezione. Soltanto se sopravvive al colpo.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Il riflesso non può essere critico, generare altri riflessi o avanzare i contatori di attacco. Doppio KO: sconfitta.


### 20. Bruno Silvati

**Rarità:** mitico · **ATK** 79 · **HP** 81 · **DEF** 77 · **SPD** 75 · **HP in battaglia** 405

> Immobile come un antico custode, il Pinguino osserva il mondo con calma eterna. Si dice che gli sia morto il cazzo: non per debolezza, ma per scelta, avendo eletto l'indifferenza a via suprema. Un po' impallato solo in apparenza: in realtà è già avanti. Non corre, non attacca. Aspetta. E vince.

Ritratto: `/images/Bruno%20Silvati.png` · Audio: `/sounds/Bruno%20Silvati.mp3` · GIF: `/gif/bruno.gif`

#### Immobile

- **Tipo:** Automatica
- **Effetto:** Riduce del 35% i danni finali dell'attacco nemico.
- **Condizioni:** Sulla risposta nemica numero 2 e ogni 2 risposte successive.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Riposta

- **Tipo:** Automatica
- **Effetto:** Riflette il 50% degli HP realmente persi, massimo 8% degli HP massimi del difensore.
- **Condizioni:** Sulla risposta nemica numero 2 e ogni 2 risposte successive, dopo la protezione. Soltanto se sopravvive al colpo.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Il riflesso non può essere critico, generare altri riflessi o avanzare i contatori di attacco. Doppio KO: sconfitta.


### 21. Il Trio Tarallo

**Rarità:** segreto · **ATK** 87 · **HP** 89 · **DEF** 85 · **SPD** 83 · **HP in battaglia** 445

> L'Allineamento Astrale Proibito. Michele, Antonio e Marco si uniscono: la realtà stessa si incrina. Sono le tre colonne che sorreggono l'universo del Cazzeggio Supremo.

Ritratto: `/images/Il%20Trio%20Tarallo.png` · Audio: `/sounds/Il%20Trio%20Tarallo.mp3`

#### Allineamento astrale

- **Tipo:** Automatica
- **Effetto:** Danni finali +60%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Tre colonne

- **Tipo:** Automatica
- **Effetto:** Recupera il 30% degli HP massimi, una sola volta per scontro.
- **Condizioni:** Dopo un attacco nemico, se gli HP sono strettamente sotto il 35% del massimo e entrambi i combattenti sono vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 22. Michele e Cesarini

**Rarità:** segreto · **ATK** 83 · **HP** 89 · **DEF** 87 · **SPD** 85 · **HP in battaglia** 445

> SYSTEM OVERRIDE...// KERNEL PANIC // Hey V... siamo un glitch nella rete neurale di Night City. Non puoi cancellarci, il codice è nostro ora.

Ritratto: `/images/Michele%20e%20Cesarini.png` · Audio: `/sounds/Michele%20e%20Cesarini.mp3`

#### System Override

- **Tipo:** Automatica
- **Effetto:** Riduce del 50% i danni finali dell'attacco nemico.
- **Condizioni:** Sulla risposta nemica numero 3 e ogni 3 risposte successive.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Kernel Panic

- **Tipo:** Automatica
- **Effetto:** Danni finali +45%.
- **Condizioni:** Ogni 3 attacchi normali eseguiti. Il primo bonus scatta sul colpo 3.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 23. Bruno e Stepan

**Rarità:** esotico · **ATK** 69 · **HP** 73 · **DEF** 67 · **SPD** 71 · **HP in battaglia** 365

> Il Pinguino impallato e l'Ucraino senza cittadinanza uniscono le forze sotto il ferro e il sudore. Uno avanza con calma glaciale, l'altro spinge oltre ogni limite imposto al mondo. Insieme trasformano lo sforzo in progresso: non per vincere oggi, ma per arrivare più lontano di tutti.

Ritratto: `/images/Bruno%20e%20Stepan.png` · Audio: `/sounds/Bruno%20e%20Stepan.mp3`

#### Ferro e sudore

- **Tipo:** Automatica
- **Effetto:** ATK +10% per carica, massimo 3 cariche (+30%).
- **Condizioni:** Una carica dopo ogni 2 attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Un passo ancora

- **Tipo:** Automatica
- **Effetto:** Recupera il 20% degli HP massimi, una sola volta per scontro.
- **Condizioni:** Dopo un attacco nemico, se gli HP sono strettamente sotto il 35% del massimo e entrambi i combattenti sono vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 24. Ugo Verola

**Rarità:** leggendario · **ATK** 63 · **HP** 65 · **DEF** 61 · **SPD** 59 · **HP in battaglia** 325

> Il Farmer definitivo (Marzò). Mentre tu dormi, lui grinda; mentre tu mangi, lui scala le classifiche di Anime Eternal.

Ritratto: `/images/Ugo%20Verola.png` · Audio: `/sounds/Ugo%20Verola.mp3`

#### Grind infinito

- **Tipo:** Automatica
- **Effetto:** ATK +6% per carica, massimo 4 cariche (+24%).
- **Condizioni:** Una carica dopo ogni 1 attacchi normali eseguiti. Il bonus parte dal colpo successivo e usa l'ATK di inizio scontro, equipaggiamento incluso.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


#### Raccolto del farmer

- **Tipo:** Automatica
- **Effetto:** Recupera il 25% degli HP realmente sottratti, massimo 5% degli HP massimi.
- **Condizioni:** Ogni 3 attacchi normali eseguiti, dopo il danno, soltanto se entrambi i combattenti sono ancora vivi.
- **Limiti:**
  - Automatica: nessun pulsante o azione aggiuntiva. Contatori, cariche e cure usate ripartono a ogni scontro; nessuna eredità dalle carte singole.
  - Bonus percentuali arrotondati per difetto sui danni/recuperi finali. Cure limitate agli HP massimi: nessuna resurrezione. I bonus ATK conservano i decimali e si sommano, non modificano le statistiche base.
  - Solo attacchi normali validi avanzano i contatori; effetti passivi e tentativi bloccati non contano. Nessuna probabilità nascosta o requisito di rapidità.


### 25. Stepan e Cesarini

**Rarità:** comune · **ATK** 31 · **HP** 33 · **DEF** 27 · **SPD** 29 · **HP in battaglia** 165

> Io non li ho mai visti insieme...

Ritratto: `/images/Stepan%20e%20Cesarini.png` · Audio: `/sounds/Stepan%20e%20Cesarini.mp3` (assente)

#### Rimpatriata

- **Tipo:** Iniziale
- **Effetto:** Recupera il 30% degli HP massimi quando gli HP scendono strettamente sotto il 50%.
- **Condizioni:** Si verifica una sola volta alla fine di ogni azione che causa danno al duo, dopo tutti i danni: attacchi nemici, autodanno della confusione e danni riflessi. Si attiva solo se entrambi i combattenti sono ancora vivi.
- **Limiti:**
  - Una sola attivazione per scontro. Il recupero usa gli HP massimi di inizio scontro, equipaggiamento incluso, si arrotonda per difetto e non supera il massimo.
  - Esattamente al 50% non si attiva. Non cura fra due danni della stessa azione, non salva da danni letali e non resuscita. Vittoria e sconfitta hanno precedenza.
  - A ogni nuovo scontro torna disponibile. Nessun turno, azione o avanzamento delle ricariche aggiuntivo.


#### Combinazione inaspettata

- **Tipo:** Iniziale
- **Effetto:** I primi tre attacchi infliggono +50% di danni finali, ma il duo subisce il 15% degli HP effettivamente sottratti al nemico come autodanno da confusione.
- **Condizioni:** Contano i primi tre attacchi normali. Il +50% si applica dopo i critici. Prima si danneggia il nemico, poi si applica l’autodanno, anche sul colpo decisivo.
- **Limiti:**
  - Bonus e autodanno si arrotondano per difetto, anche a 0 HP. L’autodanno usa solo gli HP realmente sottratti: il danno oltre gli HP rimasti al nemico non conta.
  - La difesa non riduce l’autodanno. Non può essere critico, riflesso o generare attacchi aggiuntivi. Può attivare Rimpatriata soltanto alla fine dell’azione.
  - Cure, potenziamenti e danni riflessi non avanzano il contatore. Dopo il terzo attacco terminano sia bonus sia confusione; il quarto attacco è normale.
  - Il contatore riparte da 0/3 a ogni scontro. In caso di doppio KO è una sconfitta, prima di qualsiasi recupero.

