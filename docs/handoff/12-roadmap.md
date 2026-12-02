# 12 · Roadmap

## Direzione vigente

Il gioco è un **gacha singleplayer a turni** con:

- attacco normale come unica azione offensiva;
- passive automatiche come fonte di varietà, strategia e spettacolo;
- nessun menu di mosse speciali, nessuna Guardia/Finta, nessun controllo in
  tempo reale;
- un solo salvataggio locale per browser, senza account o server;
- arena Godot opzionale per i matchup supportati, con fallback React.

Questa direzione è stata confermata il 14 novembre 2026 e sostituisce le
proposte precedenti su combo, counter e skill selezionabili.

## Fatto

### Gioco e contenuti

- [x] Porting completo da PHP a Next.js/TypeScript.
- [x] Schema salvataggio v1, migrazione legacy, backup, import e recupero.
- [x] 25 carte, 25 ritratti, 54 passive, 17 oggetti, 5 zone, 8 nemici,
      4 task giornalieri.
- [x] Roster passive 25/25: ogni carta ha passive esplicite, senza loadout
      casuale.
- [x] Cinque kit storici preservati: Michele, Michele e Bruno, Stepan e
      Cesarini, Antonio, Ugo e Cesarini.
- [x] Gacha x1/x10 con garanzia, Fragment, duplicati e task.
- [x] Equipaggiamento con copie, slot, bonus e critico.
- [x] Boss, pool per zona, prova da 100.000 HP e sconfitta senza farming
      obbligatorio.
- [x] Interfaccia Risonanza desktop e mobile.
- [x] Arena Godot per 4 carte × 2 nemici × 6 zone (`foresta`, `città`, `torre`, `lungomare`, `trono`, `prova`), con protocollo versionato.
- [x] Cast illustrato del duo Ugo/Cesarini integrato; Michele, Mario e Matteo
      hanno materiale e set in stati diversi.
- [x] Pixel art storica preservata in `art/`.
- [x] Licenza proprietaria, crediti e notice di non affiliazione.

### Qualità e pubblicazione

- [x] 525 test Node, typecheck e build verificati.
- [x] 11 suite Godot e 1.043 vettori storici.
- [x] Runtime Arena con manifest e hash SHA-256.
- [x] Budget `public/` e controllo build orfane.
- [x] Deploy Git disattivato; pubblicazione manuale autorizzata caso per caso.
- [x] Pulizia delle 19 build Arena orfane e archiviazione della provenienza.

## Aperto

### 1. Completare il cast illustrato

Stato al 1 dicembre 2026:

| Personaggio | Stato |
|---|---|
| Ugo e Cesarini | integrato nell'arena, due corpi, una carta |
| Michele Castaldo | set completo precedente; clip illustrate recuperate da valutare |
| Mario Postongino | master approvato, azioni collegate localmente |
| Matteo Iazzetta | set precedente nel renderer; nuove azioni da rifinire |
| Antonio e Bruno | master pronti per la revisione |
| Marco e Stepan | richieste rifiutate dal provider, non reinviate |

Regole:

- non dichiarare completo il cast dalle sole passive o dai master statici;
- ogni nuovo set richiede revisione visiva umana;
- il duo resta **una carta**, con HP, turno e sconfitta condivisi;
- non ereditare automaticamente le passive dei componenti del duo;
- non generare nuove animazioni finché l'utente non sceglie personaggio e
  passiva e autorizza esplicitamente **Seedance 2.5 a 480p**.

### 2. Ampliare l'arena

Oggi `supportsGodotBattle` copre:

- carte: Ugo e Cesarini, Michele Castaldo, Antonio Marino, Michele e Bruno;
- nemici: Matteo Iazzetta, Mario Postongino;
- zone: Foresta, Città, Torre, Lungomare, Trono, Prova (6/6).

Le altre combinazioni usano la vista React. Un ampliamento richiede:

1. set sprite e animazioni dedicati;
2. cue e tempi verificati;
3. test di riferimento React/Godot;
4. runtime rigenerato e verificato;
5. prova su desktop e mobile.

Non basta aggiungere un nome all'elenco: senza asset e QA il matchup non è
supportato.

### 3. Audio delle carte

15 carte su 25 hanno un MP3; 10 non ce l'hanno. L'audio è opzionale e il
pulsante compare solo se il file esiste. Aggiungerlo è un lotto a sé, con:

- file compresso e nome uguale alla carta;
- verifica del player e del fallback;
- aggiornamento di `game-data.json`;
- nessun impatto sul salvataggio.

### 4. Qualità

- [x] CI GitHub Actions che esegue typecheck, test, controlli, build e smoke
      test E2E su push e pull request. Prima esecuzione verde su `work/ci-verify`.
- [x] Smoke test end-to-end con Playwright: hub, evocazione, backup e mobile.
- [ ] Copertura E2E di battaglia, import non valido e altri browser.
- [ ] Prova su iPhone e Android fisici.
- [ ] Audit di accessibilità con axe o equivalente.
- [ ] Misura di FPS, memoria e battery drain.
- [ ] Cobertura del codice.
- [ ] Espansione dei test Godot senza dipendere da un binario locale.

### 5. Bilanciamento

I test di bilanciamento sono simulazioni **PvE**. Non dimostrano un roster PvP
bilanciato. Prima di un PvP servono:

- regole simmetriche e decisioni esplicite;
- revisione delle passive che dipendono dal turno o dalla zona;
- test umani, non solo simulazioni;
- una modalità separata dal salvataggio singleplayer.

## Futuro, non implementato

Queste voci sono obiettivi dichiarati, non funzionalità presenti. Non
implementarle senza una richiesta esplicita e una specifica approvata.

- **PvP 1v1 a turni** con squadre simmetriche.
- **Modalità classificata** successiva al PvP.
- **Multiplayer online** con stanze e sincronizzazione.
- **Scambi tra giocatori.**
- **Compravendita di carte con aste e offerte.**
- **Nuove carte, nemici e zone** oltre il catalogo attuale.
- **Nuovi set illustrati** per tutto il cast.
- **Migrazione a un salvataggio server-side**, se mai necessaria.

Queste funzionalità cambierebbero schema, economia e regole: richiedono
specifica, migrazione, test e autorizzazione prima di qualsiasi codice.

## Decisioni aperte

| Decisione | Stato |
|---|---|
| Nome legale del titolare in `LICENSE` | provvisorio: `t3rzo` |
| Prossimo personaggio da animare | da scegliere |
| Passiva da animare per prima | da scegliere |
| Autorizzazione Seedance 2.5 480p | non concessa |
| Ampliamento arena | non pianificato |
| PvP/ranked | direzione futura, nessuna regola |
| Deploy Vercel | manuale, caso per caso |
| CI | GitHub Actions su push/PR con 4 smoke test E2E; il ramo `work` si attende prima del merge |

## Come aggiornare questa roadmap

1. Una voce completata passa da “Aperto” a “Fatto” solo con criteri verificati.
2. Una voce futura non diventa “Aperto” senza una richiesta dell'utente.
3. Non mescolare obiettivi di prodotto e dettagli implementativi nello stesso
   punto.
4. Se una decisione cambia, aggiornare anche `PROGRESS.md`, `ROADMAP.md` e
   `AGENTS.md`.
