# 06 · Economia e progressione

## Le valute

C'è una sola valuta: i **Fragment**.

| Fonte | Quantità |
|---|---:|
| Bonus di benvenuto (solo nuovo salvataggio) | 100 |
| Vittoria normale | `floor(random(ffMin..ffMax) × moltiplicatoreZona)` |
| Vittoria boss | plus bonus boss della zona (10–60) |
| Task giornalieri | 50 + 120 + 80 + 100 = **350 al giorno** |
| Altro | nessuna vendita, nessun acquisto, nessun convertitore |

L'unica spesa implementata è il gacha. L'equipaggiamento non si compra: si
ottiene come drop. Le pozioni non si comprano e non si usano.

## Gacha

| Evocazione | Costo | Garanzia |
|---|---:|---|
| **Evoca ×1** | 50 Fragment | Nessuna |
| **Evoca ×10** | 500 Fragment | L'ultima carta è di rarità **Raro o superiore**, scelta in modo uniforme tra le sei rarità ammesse |

Il x10 non ha sconto: 10 singole costano 500. La garanzia riguarda solo l'ultima
carta; le prime nove usano i pesi normali.

### Pesi e probabilità

I pesi sono relativi; il totale è **102,5**.

| Rarità | Peso | Probabilità | Carte nel catalogo | Probabilità per carta |
|---|---:|---:|---:|---:|
| comune | 50 | 48,780% | 3 | 16,260% |
| non-comune | 25 | 24,390% | 3 | 8,130% |
| raro | 12 | 11,707% | 4 | 2,927% |
| epico | 8 | 7,805% | 3 | 2,602% |
| leggendario | 4 | 3,902% | 4 | 0,976% |
| esotico | 2 | 1,951% | 1 | 1,951% |
| mitico | 1 | 0,976% | 5 | 0,195% |
| segreto | 0,5 | 0,488% | 2 | 0,244% |

Dentro una rarità le carte sono equiprobabili. Se una rarità non avesse carte,
`pickCard` scende alla rarità inferiore; oggi tutte le otto rarità hanno almeno
una carta.

### Garanzia del x10

L'ultima carta sceglie prima una rarità tra:

```text
raro, epico, leggendario, esotico, mitico, segreto
```

in modo **uniforme** (16,667% ciascuna), poi una carta di quella rarità in modo
uniforme. Non è una pesca pesata: un segreto è molto più probabile nell'ultima
carta del x10 che in una singola.

### Duplicati

Una carta già posseduta:

- non viene aggiunta alla collezione;
- non dà Fragment, XP, punti o copie;
- conta comunque nella task “Raccogli 5 carte” e nelle evocazioni.

Non esiste un sistema di duplicati, conversione o pity. È un limite noto.

## Equipaggiamento

17 oggetti, tre slot:

| Slot | Oggetti |
|---|---:|
| Arma | 6 |
| Armatura | 5 |
| Accessorio | 6 |

### Come si ottiene

Dopo una vittoria, con la probabilità della zona:

- Foresta: 12% normale, 30% boss;
- Città: 18% normale, 45% boss;
- Torre/Lungomare/Trono: 25% normale, 60% boss.

La rarità dell'oggetto è pesata per zona (vedi
[05 · Mondi e nemici](05-mondi-e-nemici.md)). Al massimo un oggetto per vittoria.
L'oggetto entra nell'inventario come **copia**; equipaggiarlo occupa una copia.
La stessa copia non può essere assegnata a due carte.

### Catalogo

| Oggetto | Slot | Rarità | Bonus | Crit |
|---|---|---|---|---:|
| Pugnale da Cucina | Arma | comune | ATK +4, SPD +2 | — |
| Fucile da Caccia | Arma | raro | ATK +8, SPD −2 | — |
| Macheta Termica | Arma | epico | ATK +10, SPD +3 | +4% |
| Ascia del Colosso | Arma | leggendario | ATK +14, DEF +5, SPD −3 | — |
| Kanabo Energetico | Arma | mitico | ATK +16, SPD +4 | +7% |
| Glitch Blade | Arma | segreto | ATK +18, SPD +6 | +10% |
| Maglia di Lana | Armatura | comune | HP +15, DEF +2 | — |
| Corazza da Combattimento | Armatura | raro | HP +30, DEF +4, SPD −1 | — |
| Piastre del Giudice | Armatura | epico | HP +40, DEF +6, SPD −2 | — |
| Tunica del Cyborg | Armatura | leggendario | HP +50, DEF +8, SPD +5 | — |
| Sudario del Vuoto | Armatura | mitico | HP +60, DEF +10, SPD +3 | — |
| Anello del Ritardo | Accessorio | comune | SPD +3 | — |
| Collana dei Cuori | Accessorio | non-comune | ATK +2, HP +10 | — |
| Occhiali da Soothsayer | Accessorio | raro | SPD +4 | +4% |
| Polsino di Ferro | Accessorio | epico | DEF +5, HP +25 | — |
| Amuleto della Stella Morente | Accessorio | leggendario | ATK +5, SPD +6 | +6% |
| CD-ROM dell'Arcobaleno | Accessorio | segreto | ATK +7, DEF +5, SPD +6 | +8% |

I bonus si sommano alle statistiche della carta prima del combattimento. Il
critico degli oggetti si somma al 10% base, fino a un massimo del 100%.

### Regole di assegnazione

- Si equipaggia solo una carta posseduta.
- Ogni slot accetta solo il tipo giusto.
- Serve una copia disponibile in inventario.
- Un'assegnazione non valida (carta mancante, oggetto sconosciuto, slot errato,
  copie insufficienti) viene marcata `pending` e non dà bonus.
- **Rimuovi assegnazione** libera la copia.
- Gli oggetti non più nel catalogo restano nel salvataggio ma non danno bonus.

## Pozioni

- Ottenute con il 30% di probabilità dopo una vittoria.
- Salvate in `inventory.potions`.
- **Non sono consumabili**: non c'è un pulsante in combattimento e nessun
  effetto. È un contenuto raccolto ma non ancora utilizzabile.
- Non curano, non curano la sconfitta e non modificano le task.

## XP e livelli

Il livello è del **giocatore**, non della carta. Le carte hanno `level` e `xp`
nel salvataggio, ma restano a 1 e 0: non crescono.

### Curva

```text
XP per raggiungere il livello L = L² × 100
```

Il fabbisogno viene sottratto una volta per vittoria: si sale di **un solo
livello per vittoria**. L'eccesso resta negli XP correnti.

| Passaggio | XP richiesti | Totale cumulativo |
|---|---:|---:|
| 1 → 2 | 400 | 400 |
| 2 → 3 | 900 | 1.300 |
| 3 → 4 | 1.600 | 2.900 |
| 4 → 5 | 2.500 | 5.400 |
| 5 → 6 | 3.600 | 9.000 |
| 6 → 7 | 4.900 | 13.900 |
| 7 → 8 | 6.400 | 20.300 |
| 8 → 9 | 8.100 | 28.400 |
| 9 → 10 | 10.000 | 38.400 |
| 10 → 11 | 12.100 | 50.500 |
| 11 → 12 | 14.400 | 64.900 |
| 12 → 13 | 16.900 | 81.800 |
| 13 → 14 | 19.600 | 101.400 |
| 14 → 15 | 22.500 | 123.900 |
| 15 → 16 | 25.600 | 149.500 |
| 16 → 17 | 28.900 | 178.400 |

La curva è ripida: la Foresta dà 20–60 XP per vittoria, quindi il livello 5
richiede molte battaglie. È il valore attuale del codice ed è coperto dai test;
prima di cambiarlo serve una decisione di bilanciamento, non una modifica
opportunistica.

### Sblocco zone

| Zona | Livello |
|---|---:|
| Foresta di Marzabot | 1 |
| Città di Napoli | 5 |
| Torre del Cazzeggio | 8 |
| Lungomare del Parthenopeo | 12 |
| Trono dell'Ammiraglio | 16 |
| Combattimento di prova | sempre |

### Sconfitta

Perdi il **10% degli XP correnti** (arrotondato per difetto). Il livello non
scende. La prova non toglie XP.

## Punti collezione

I punti di una carta sono `ATK + HP + DEF + SPD` dalle statistiche del catalogo,
senza equipaggiamento. La somma delle carte possedute è mostrata nella
collezione e nel pannello rapido. Non sono una valuta e non si spendono.

## Task giornalieri

| Task | Metrica | Target | Premio | Prerequisito |
|---|---|---:|---:|---|
| Vinci 1 battaglia | vittorie | 1 | 50 | — |
| Vinci 3 battaglie | vittorie | 3 | 120 | Vinci 1 battaglia |
| Tira 3 volte dal Gacha | evocazioni | 3 | 80 | — |
| Raccogli 5 carte | carte | 5 | 100 | — |

- Giorno civile: **Europe/Rome**.
- I contatori si saturano alle soglie.
- Il x10 conta 10 evocazioni e 10 carte.
- I duplicati contano come carte.
- Solo gli eventi riusciti vengono registrati.
- Il premio si riscuote manualmente; il flag è per giorno.
- La prova non avanza le vittorie.
- I flag preesistenti sono trattati conservativamente come già riscossi.

## Perché l'economia è chiusa

Non ci sono acquisti, vendite, aste, scambi o convertitori. I Fragment arrivano
solo da battaglie e task, e si spendono solo nel gacha. Questa scelta tiene il
salvataggio semplice e impedisce transazioni tra giocatori. Le aste e gli scambi
sono obiettivi futuri, non implementati: non aggiungere valute o prezzi senza una
decisione esplicita.
