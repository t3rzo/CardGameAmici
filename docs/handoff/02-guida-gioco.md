# 02 · Guida al gioco

## Avvio

```sh
npm ci
npm run dev
```

Apri `http://localhost:3000`. La home reindirizza a `/hub`. Al primo avvio il
gioco crea un salvataggio nuovo e assegna **100 Fragment** di benvenuto, scritti
nello stesso salvataggio del flag `welcomeBonusGranted`: il bonus non è
duplicabile ricaricando la pagina.

Se il browser non permette l'accesso a `localStorage`, il gioco apre una
**sessione temporanea**: i progressi precedenti non vengono caricati e quelli
nuovi non vengono salvati. L'avviso resta visibile. Il gacha è rifiutato.

## Le cinque schermate

| Percorso | Nome | Cosa fa |
|---|---|---|
| `/hub` | Hub / Il tuo mondo | Vetrina, accesso rapido a evocazioni, galleria, collezione, combattimento |
| `/summon` | Evocazioni / Camera delle risonanze | Gacha x1 e x10, probabilità, saldo |
| `/gallery` | Galleria | Catalogo completo delle 25 carte, ricerca e filtri |
| `/collection` | Collezione / La tua compagnia | Carte possedute, punti, equipaggiamento, backup |
| `/battle` | Combatti | Scelta carta/zona e combattimento |

`/` reindirizza a `/hub`; `/gacha` reindirizza a `/summon` per compatibilità con
i vecchi link.

## Hub

La schermata mostra:

- saldo **Fragment** in alto a destra;
- livello del giocatore nel badge tondo;
- vetrina rotante dei personaggi mitici, con pausa/riprendi;
- pulsante **Entra nelle evocazioni**;
- collegamento **Esplora tutti i personaggi**;
- riquadro **La Foresta ti aspetta** che porta al combattimento;
- anteprima **La tua compagnia** con carte possedute su 25.

Dall'header si aprono i pannelli **Task giornalieri** e **Collezione rapida**.
La navigazione laterale porta a Hub, Galleria, Evoca, Combatti e Collezione.

## Evocazioni

La schermata è la **Camera delle risonanze**. Mostra il saldo e due pulsanti:

- **Evoca ×1** — costa **50 Fragment**;
- **Evoca ×10** — costa **500 Fragment**.

Sotto i pulsanti c'è **Probabilità e garanzie**, con le percentuali per rarità e
la regola dell'ultima carta del x10. Il pulsante audio silenzia o riattiva gli
effetti delle evocazioni.

Dopo l'evocazione parte la sequenza di rivelazione. Se il saldo non basta, il
pulsante è disabilitato e il messaggio spiega quanti Fragment mancano. Se il
salvataggio non è disponibile, l'evocazione è rifiutata.

**Duplicati:** una carta già posseduta non viene aggiunta di nuovo e non produce
Fragment, XP o altre compensazioni. Il contatore delle task giornaliere conta
comunque la pescata e la carta ottenuta. È un limite noto, non un bug nascosto.

## Galleria

Titolo: **Ogni Amico ha una storia.** La galleria mostra tutte le carte, anche
quelle non possedute. Si può:

- cercare per nome;
- filtrare per rarità;
- aprire una carta con `/gallery?author=<nome>`;
- vedere se è **Nella collezione** o **Da incontrare**.

La scheda carta mostra:

- ritratto, rarità, descrizione;
- statistiche effettive con equipaggiamento;
- punti totali;
- audio della carta, se presente;
- pulsante **Combatti con …**;
- tre slot: **Arma**, **Armatura**, **Accessorio**;
- assegnazioni attive e **Rimuovi assegnazione**;
- contatore della compagnia per rarità.

## Collezione

Titolo: **La tua compagnia.** Mostra solo le carte possedute, i punti complessivi
e il livello della carta. Ogni carta apre la stessa scheda della galleria. In
fondo alla pagina c'è **Gestisci il salvataggio**, cioè la sezione backup e
importazione (`/collection#save-tools`).

La collezione non mostra carte non possedute e non permette di combattere con
una carta assente. Le carte rimosse dal catalogo restano nel salvataggio ma non
vengono mostrate.

## Combattimento

### Scelta

Si arriva da:

- **Combatti** nella navigazione;
- **La Foresta ti aspetta** nel Hub;
- **Combatti con …** nella scheda carta;
- una carta della collezione rapida.

L'URL è `/battle?card=<nome>&zone=<id>`. Se manca la carta, la pagina chiede di
sceglierne una; se la zona è bloccata, mostra il livello richiesto.

Dentro la schermata si può cambiare zona dal menu **Cambia zona**. Le zone non
ancora sbloccate sono disabilitate.

### Turno

1. Il combattimento parte dopo 800 ms.
2. Se la velocità del giocatore è maggiore o uguale a quella del nemico, parte
   il giocatore; altrimenti parte il nemico.
3. Nel proprio turno si sceglie **Attacca**. Le passive si attivano da sole.
4. Dopo l'azione, se il nemico è vivo, risponde.
5. Si alterna finché uno dei due arriva a 0 HP.
6. **Tenta la fuga** ha il 60% di riuscita. Se fallisce, il nemico risponde.
   La fuga riuscita porta a `/gacha` → `/summon` e non dà ricompense.

Il pulsante **Attacca** è l'unico comando offensivo. Nelle carte passive-only
non compare il pulsante abilità. La barra laterale mostra iniziativa, danni
stimati della risposta nemica e stato della rapidità.

### Prova

La zona **Combattimento di prova** è sempre accessibile. L'avversario ha
**100.000 HP**, non dà premi, non toglie XP e non avanza le task giornaliere.
Si può terminare con **Termina la prova** e ricominciare con un'altra carta.
Serve a provare le passive a bassa vita e le trasformazioni senza rischi.

### Risultato

- **Vittoria!** o **Boss sconfitto!** con XP, Fragment, eventuale pozione e
  eventuale equipaggiamento.
- **Sconfitto.** con perdita del 10% degli XP correnti (mai del livello).
- **Prova conclusa** senza premi né penalità.
- **Nuovo incontro** rilancia la stessa carta e zona.
- **Gestisci equipaggiamento** apre la scheda della carta.

## Task giornalieri

Il pannello si apre dall'icona a forma di fulmine nell'header. Il giorno civile
è calcolato su **Europe/Rome**. I task sono quattro:

| Task | Obiettivo | Premio |
|---|---|---:|
| Vinci 1 battaglia | 1 vittoria | 50 Fragment |
| Vinci 3 battaglie | 3 vittorie, dopo il primo | 120 Fragment |
| Tira 3 volte dal Gacha | 3 evocazioni (x10 vale 10) | 80 Fragment |
| Raccogli 5 carte | 5 carte, anche duplicate | 100 Fragment |

I progressi si fermano alle soglie. Il premio si riscuote manualmente e viene
registrato per quel giorno. I flag preesistenti sono trattati come già riscossi.
La prova non conta.

## Salvataggio e backup

In fondo alla collezione:

- **Scarica backup** — scarica l'ultimo salvataggio realmente scritto;
- **Importa un backup JSON (massimo 1 MB)** — controlla il riepilogo e conferma;
- **Importa e sostituisci il salvataggio** — conserva prima una copia locale;
- **Scarica copia precedente** — recupera l'ultima copia anche dopo un refresh.

I dettagli completi sono in [07 · Salvataggi](07-salvataggi.md).

## Mobile

Il layout è responsive. Il combattimento è pensato per il telefono in
**landscape**; la schermata mostra i due combattenti e i comandi sotto. I test
desktop e gli screenshot non sostituiscono una prova su iPhone/Android fisici:
la certificazione su dispositivo reale è ancora aperta.

## Accessibilità e preferenze

- I testi interattivi hanno etichette `aria-label` o testo visibile.
- Le animazioni rispettano `prefers-reduced-motion` nelle parti che lo
  supportano; l'arena Godot ha opzioni di movimento ridotto e velocità doppia.
- L'audio del combattimento si può silenziare e il volume si regola con uno
  slider.
- Il contrasto e la leggibilità sono verificati a mano, non con un audit
  automatico completo.

## Errori comuni

| Sintomo | Causa probabile | Rimedio |
|---|---|---|
| "Salvataggio locale non accessibile" | Storage negato o cookie bloccati | Ricaricare, controllare le impostazioni del browser |
| "Il salvataggio è cambiato in un'altra scheda" | Due schede sulla stessa origine | Ricaricare la scheda bloccata |
| Evocazione disabilitata | Fragment insufficienti o salvataggio non scrivibile | Controllare saldo e avviso |
| Zona disabilitata | Livello troppo basso | Salire di livello o usare la prova |
| Carta non disponibile | Carta non posseduta o non nel catalogo | Evocare o scegliere un'altra carta |
| Immagine mancante | File non presente in `public/images` | Controllare `npm run handoff:data` |
