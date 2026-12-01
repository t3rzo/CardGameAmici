# 01 · Prodotto

## In una frase

Un gacha a turni tra amici: evochi carte-personaggio, componi la compagnia,
equipaggi gli Amici e affronti zone sempre più difficili, dove ogni carta ha
un'identità combattiva fatta di passive automatiche e spettacolo.

## A chi parla

- **Giocatore:** il gruppo di amici, rappresentato nelle carte. Il tono è
  affettuoso, ironico e pieno di riferimenti condivisi.
- **Sviluppatore:** una persona sola, t3rzo, che cura codice, asset, test e
  pubblicazione.
- **Artista:** la stessa persona, con una pipeline mista tra illustrazioni,
  animazioni generate/rifinite a mano e pixel art storica.

Non è un prodotto commerciale, non ha account, non ha server e non ha una
community pubblica. È un progetto personale con una direzione tecnica seria.

## Pilastri

1. **Identità delle carte.** Ogni carta è una persona o un duo riconoscibile,
   con nome, ritratto, descrizione, rarità e passive proprie. Le identità non si
   rinominano per comodità tecnica.
2. **Passive, non mosse.** La varietà nasce da regole automatiche che cambiano
   il ritmo del combattimento, non da menu di abilità. Il giocatore sceglie
   quando attaccare, quando curarsi con le passive e quando rischiare.
3. **Spettacolo comprensibile.** Trasformazioni, domini, slot, monete e finisher
   devono essere leggibili: il giocatore deve capire perché ha vinto o perso.
4. **Progressi locali e recuperabili.** Il salvataggio vive nel browser, ma ha
   backup, import validato e copia di recupero. Nessun progresso è sacrificabile.
5. **Cura dell'archivio.** Il pixel art storico non è spazzatura: è la prova di
   come il cast è nato. Si conserva, anche se non è più lo stile attivo.

## Il loop di gioco

```text
Hub
  → Evocazioni (gacha x1 / x10)
  → Galleria (scopri il catalogo)
  → Collezione (possiedi, equipaggia)
  → Combatti (scegli carta e zona)
  → Ricompense (XP, Fragment, pozioni, equipaggiamento)
  → Task giornalieri (riscuoti Fragment)
  → torna al Hub
```

Il loop è volutamente breve: una partita dura pochi minuti, il progresso è
permanente nel salvataggio e le sessioni possono essere interrotte senza perdere
nulla (tranne i progressi non ancora scritti, gestiti dall'interfaccia).

## Cosa è già implementato

| Sistema | Stato |
|---|---|
| Catalogo carte | 25 carte, tutte con passive |
| Gacha | x1 (50 Fragment) e x10 (500 Fragment) |
| Collezione | possesso, punti, dettaglio, equipaggiamento |
| Equipaggiamento | 17 oggetti, 3 slot, copie limitate |
| Combattimento | turni, normale + passive, fuga, prova |
| Mondi | 5 zone + combattimento di prova |
| Nemici | 8 nemici, inclusi boss di zona |
| Mappe | 11 mappe (normale + boss per 5 zone, più prova) |
| Task giornalieri | 4 task, reset Europe/Rome |
| Salvataggi | schema v1, migrazione legacy, backup, import, recupero |
| Arena Godot | 4 carte × 2 nemici × 2 zone |
| Mobile | layout responsive; combattimento pensato per landscape |

## Cosa non è implementato

- PvP, classificata, multiplayer, scambi, aste e compravendita.
- Cloud save, account, login, sincronizzazione tra dispositivi.
- Uso delle pozioni in combattimento (vengono raccolte ma non consumate).
- Passive dei nemici.
- Arena Godot per tutte le carte, tutti i nemici e tutte le zone.
- Certificazione su dispositivi fisici (iPhone/Android reali).
- CI automatica e deploy automatico.

Queste voci sono future o limiti accettati, non funzionalità nascoste. Vedi
[12 · Roadmap](12-roadmap.md) e [Problemi noti](KNOWN-ISSUES.md).

## Principi di design

- **Una carta, un combattente.** Anche i duo sono una sola carta e un solo
  combattente in battaglia; il duo è rappresentato da due corpi solo nella
  presentazione dell'arena, non da due barre vita.
- **Nessuna probabilità nascosta.** Le passive dichiarano soglie, percentuali,
  colpi e limiti. Se una regola non è spiegata, è un difetto.
- **Il salvataggio non si tocca per comodità.** I cambi di schema richiedono
  migrazione, backup e recupero.
- **La presentazione non decide l'esito.** L'arena Godot riceve snapshot e
  riproduce cue; danni, RNG e ricompense restano nel resolver React.
- **Meglio un limite dichiarato che una feature finta.** Il dossier elenca ciò
  che manca.

## Direzione futura

La direzione confermata comprende multiplayer, compravendita di carte con aste e
offerte, scambi tra giocatori, duelli PvP 1v1 a turni e successiva classificata.
Sono obiettivi, non specifiche approvate: non inventare regole, economia o
architettura senza una decisione esplicita. Vedi [12 · Roadmap](12-roadmap.md).

## Cosa rende il progetto riconoscibile

- I nomi e le descrizioni delle carte sono scritti come li scriverebbe il gruppo,
  non come un catalogo aziendale.
- Le passive hanno nomi narrativi ("Leggera Brezza Amichevole", "Compiti da
  svolgere", "Rimpatriata", "Sindrome del giocatore sfrenato").
- L'arena mescola illustrazione, pixel art storica e animazione generata, con
  una direzione visiva coerente e non generica.
- I riferimenti a Dragon Ball, Jujutsu Kaisen, Elden Ring, Tekken, Cyberpunk e
  alla cultura del gruppo sono omaggi, non copie. Vedi [NOTICE.md](../../NOTICE.md).
