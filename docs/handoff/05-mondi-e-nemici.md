# 05 · Mondi e nemici

## Le zone

| # | Zona | Livello | Moltiplicatore FF | Pool normale | Boss |
|---:|---|---:|---:|---|---|
| 1 | Foresta di Marzabot | 1 | 1,0× | Mario Postongino, Matteo Iazzetta | Matteo Iazzetta |
| 2 | Città di Napoli | 5 | 1,5× | Matteo Iazzetta, Cesarini Shadow | Cesarini Shadow |
| 3 | Torre del Cazzeggio | 8 | 2,0× | Bruno il Pinguino, Umberto il Dio | Stepan il Guerriero |
| 4 | Lungomare del Parthenopeo | 12 | 2,0× | Cesarini Shadow, Stepan il Guerriero | Stepan Il Parthenopeo |
| 5 | Trono dell'Ammiraglio | 16 | 2,0× | Bruno il Pinguino, Umberto il Dio | Pinguino (Posa Akainu) |
| — | Combattimento di prova | 1 | 0× | Avversario di prova | — |

Descrizioni:

- **Foresta di Marzabot** — “Una foresta luminosa dove i semi parlano e le carte
  crescono.”
- **Città di Napoli** — “Strade strette, caffè forti e mercenari senza
  scrupoli.”
- **Torre del Cazzeggio** — “La cima della torre custodisce i segreti più antichi
  del gruppo.”
- **Lungomare del Parthenopeo** — “Sul lungomare azzurro, veterani da 800–1.200
  HP difendono Stepan Il Parthenopeo: 2.500 HP e nessuna resa.”
- **Trono dell'Ammiraglio** — “Una sfida di resistenza: guardie da 1.800–2.400 HP
  e Pinguino (Posa Akainu), immobile sul suo trono con 5.000 HP.”
- **Combattimento di prova** — “Prova le tue carte contro un avversario da
  100.000 HP. Nessuna ricompensa, nessuna perdita di XP e nessun progresso nelle
  giornaliere.”

Le zone si sbloccano con il livello del giocatore. La prova è sempre accessibile
e non fa parte della progressione.

## Il boss

- Probabilità: **5%** a ogni nuovo incontro (`BOSS_CHANCE = 0.05`).
- Ogni incontro è indipendente: non esiste un pity o una garanzia dopo N scontri.
- Il boss è escluso dal pool dei nemici normali.
- Il boss usa statistiche proprie o l'override della zona.
- Vittoria sul boss: bonus XP e Fragment garantiti, più probabilità di
  equipaggiamento maggiorata.

## Nemici

Statistiche base (`ENEMIES`):

| Nemico | Lv | ATK | HP | DEF | SPD | XP | FF | Immagine |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Mario Postongino | 3 | 34 | 150 | 16 | 24 | 20 | 5–12 | `Mario Postongino.png` |
| Matteo Iazzetta | 5 | 44 | 160 | 12 | 30 | 35 | 8–16 | `Matteo Iazzetta.jpg` |
| Cesarini Shadow | 8 | 62 | 300 | 20 | 50 | 55 | 12–22 | `Cesarini Shadow.png` |
| Bruno il Pinguino | 10 | 74 | 400 | 32 | 48 | 80 | 15–28 | `Bruno Silvati.png` |
| Stepan il Guerriero | 12 | 83 | 420 | 20 | 52 | 110 | 18–35 | `Stepan Maksyimiv.png` |
| Umberto il Dio | 15 | 82 | 360 | 24 | 54 | 160 | 25–45 | `Umberto Cesarini.png` |
| Stepan Il Parthenopeo | 12 | 100 | 2500 | 45 | 82 | 110 | 18–35 | `Stepan Il Parthenopeo.png` |
| Pinguino (Posa Akainu) | 16 | 105 | 5000 | 55 | 88 | 110 | 18–35 | `Pinguino (Posa Akainu).png` |
| Avversario di prova | 1 | 80 | 100000 | 30 | 40 | 0 | 0 | — |

Nota: gli HP dei nemici sono già i punti vita effettivi, non moltiplicati per 5.
Il moltiplicatore `×5` vale solo per le carte giocatore.

## Override per zona

Alcuni nemici sono più forti nelle zone tarde:

| Zona | Nemico | ATK | HP | DEF | SPD |
|---|---|---:|---:|---:|---:|
| Città di Napoli | Matteo Iazzetta | 61 | 260 | 30 | 44 |
| Lungomare | Cesarini Shadow | 88 | 800 | 30 | 60 |
| Lungomare | Stepan il Guerriero | 94 | 1.200 | 38 | 66 |
| Trono | Bruno il Pinguino | 98 | 1.800 | 40 | 72 |
| Trono | Umberto il Dio | 103 | 2.400 | 48 | 78 |

Gli altri nemici usano le statistiche base. Il livello mostrato è almeno il
livello minimo della zona.

## Ricompense per zona

| Zona | Bonus XP boss | Bonus FF boss | Equip normale | Equip boss | Rarità equip |
|---|---:|---:|---:|---:|---|
| Foresta | +25 | +10 | 12% | 30% | comune 60, non-comune 25, raro 15 |
| Città | +60 | +20 | 18% | 45% | epico 70, leggendario 30 |
| Torre | +180 | +60 | 25% | 60% | mitico 90, segreto 10 |
| Lungomare | +180 | +60 | 25% | 60% | mitico 90, segreto 10 |
| Trono | +180 | +60 | 25% | 60% | mitico 90, segreto 10 |

Formula:

```text
XP  = floor(xpDrop × moltiplicatoreZona) + bonusXPBoss
FF  = floor(random(ffMin..ffMax) × moltiplicatoreZona) + bonusFFBoss
```

Esempi:

- Mario nella Foresta: 20 XP, 5–12 Fragment.
- Matteo boss nella Foresta: 35 + 25 = **60 XP**, 18–26 Fragment.
- Cesarini Shadow nella Città: `floor(55 × 1,5) = 82 XP`, 18–33 Fragment.
- Stepan Il Parthenopeo sul Lungomare: 110 XP, 36–70 Fragment, +180 XP e +60 FF
  di bonus boss.

La pozione ha il 30% di probabilità indipendentemente dalla zona. L'oggetto
equipaggiamento è al massimo uno per vittoria.

## Le 11 mappe

Le mappe sono in `public/images/battle-maps/` e sono referenziate da
`lib/data/battle-maps.json`, con SHA-256 e texture Godot.

| Zona | Normale | Boss |
|---|---|---|
| Foresta di Marzabot | `foresta-normal.png` | `foresta-boss.png` |
| Città di Napoli | `citta-normal.png` | `citta-boss.png` |
| Torre del Cazzeggio | `torre-normal.png` | `torre-boss.png` |
| Lungomare del Parthenopeo | `lungomare-normal.png` | `lungomare-boss.png` |
| Trono dell'Ammiraglio | `trono-normal.png` | `trono-boss.png` |
| Combattimento di prova | `prova-normal.png` | — |

Le mappe sono **presentazione**: il resolver decide `isBoss` e il resto; la mappa
non contiene HP, rarità o ricompense.

## Nemici e passive

I nemici **non hanno passive**. La loro unica azione è un attacco normale con la
formula del danno e il critico base. Le passive sono solo delle carte giocatore.

Questa è una scelta di stato, non una promessa eterna: il PRODUCT prevede che i
nemici possano avere passive in futuro, ma le regole non sono state definite e
non vanno inventate.

## Addestramento e prova

La zona di prova:

- è sempre sbloccata;
- usa un avversario con **100.000 HP**, ATK 80, DEF 30, SPD 40;
- non dà XP, Fragment, pozioni o equipaggiamento;
- non toglie XP in caso di sconfitta;
- non avanza le task giornaliere;
- permette di cambiare carta e terminare quando vuoi.

Serve per testare le passive a bassa vita, le trasformazioni e i tempi
dell'arena senza conseguenze sul salvataggio.

## Come aggiungere una zona

1. Aggiungere la zona in `lib/data/zones.ts` con id, nome, livello, pool, boss,
   moltiplicatore e rewards.
2. Aggiungere il boss in `lib/data/enemies.ts` se non esiste.
3. Aggiungere eventuali override in `ENEMY_ZONE_STATS`.
4. Aggiungere le mappe in `lib/data/battle-maps.json` e i PNG in
   `public/images/battle-maps/`.
5. Aggiungere il caso in `components/BattleScenery.tsx` se la scena ha un
   trattamento dedicato.
6. Aggiornare i test di zone, ricompense e mappe.
7. Rigenerare `npm run handoff:data` e aggiornare questo capitolo.

Non cambiare i ID delle zone esistenti: i salvataggi non li contengono, ma i
link, i test e le mappe sì.
