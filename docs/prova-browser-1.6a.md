# Prova nel browser del task 1.6a

Il gioco ora legge e scrive solo la chiave `cardGame`. Le 5 chiavi della versione precedente (`gachaCurrency`, `welcomeBonus`, `cardGameSave`, `cardGameCollection`, `equippedItems`) non vengono più scritte né cancellate: restano come copia di sicurezza. Se qualcosa va storto, tornare al commit precedente basta a ritrovare tutto com'era.

Apri la console del browser: in Safari **Sviluppo → Mostra console web** (se il menu Sviluppo non c'è: Safari → Impostazioni → Avanzate → "Mostra funzionalità per sviluppatori web").

## A. Prova con i tuoi dati veri (la più importante)

Fallo nel browser e sul sito dove hai già giocato, **prima** di aggiornare il sito.

1. Salva una fotografia delle chiavi vecchie. Incolla nella console:
   ```js
   const vecchie = () => JSON.stringify(Object.entries(localStorage).filter(([k]) => k !== 'cardGame' && !k.startsWith('cardGame.backup')).sort());
   sessionStorage.setItem('prima', vecchie());
   console.log(Object.keys(localStorage));
   ```
   Annota anche a mano: Fragment (💎), livello (LVL), quante carte hai e le pozioni.
2. Aggiorna il sito (push del commit, attendi che Vercel finisca) e **ricarica la pagina nella stessa scheda** (non chiuderla, altrimenti `sessionStorage` si perde).
3. Controlla:
   - in basso compare per qualche secondo "✓ Dati della versione precedente importati";
   - 💎, LVL e carte coincidono con quelli annotati;
   - nella console:
     ```js
     vecchie() === sessionStorage.getItem('prima')   // deve stampare true: le chiavi vecchie sono identiche
     JSON.parse(localStorage.getItem('cardGame'))     // deve mostrare i tuoi dati nel formato nuovo
     ```
4. Gioca un poco (un'evocazione, un combattimento). Poi ripeti `vecchie() === sessionStorage.getItem('prima')`: deve restare `true`, mentre `cardGame` cambia.
5. Ricarica più volte: nessun nuovo avviso e nessun raddoppio di Fragment o carte.

## B. Prova con dati finti (finestra privata)

Apri una **finestra privata**, vai sul sito e incolla. Non farlo nella finestra normale: `clear()` cancellerebbe i dati veri.

```js
localStorage.clear();
const P = {nome:'Pugnale da Cucina',slot:'weapon',rarity:'comune',desc:'x',icon:'🔪',attacco:5,velocità:2};
const M = {nome:'Maglia di Lana',slot:'armor',rarity:'comune',desc:'x',icon:'🧥',vita:10,difesa:3};
localStorage.setItem('gachaCurrency','320');
localStorage.setItem('welcomeBonus','true');
localStorage.setItem('cardGameSave',JSON.stringify({level:4,xp:250,equipped:{'Michele Castaldo':{weapon:P,armor:M}}}));
localStorage.setItem('cardGameCollection',JSON.stringify({'Michele Castaldo':{rarity:'comune',collectedAt:1000,stats:{},stats_rpg:{},level:3,xp:40,equipped:{}},'Marco Manna':{rarity:'raro',collectedAt:2000,stats:{forza:50}}}));
localStorage.setItem('equippedItems',JSON.stringify({potions:2,inventory:[P,P,'Anello del Ritardo']}));
location.reload();
```

Dopo il ricaricamento devi vedere: 💎 **320**, **LVL 4**, l'avviso "Dati della versione precedente importati", nel pannello 📚 due carte (Michele Castaldo **[3]**, Marco Manna **[1]**), e nella scheda di Michele Castaldo gli slot Arma e Armatura con "Pugnale da Cucina" e "Maglia di Lana".

Per ripetere la migrazione da capo: `localStorage.removeItem('cardGame'); location.reload();`

## C. Solo nella finestra privata: i due casi di errore

1. **Salvataggio illeggibile.** `localStorage.setItem('cardGame','{rotto'); location.reload();`
   Atteso: avviso "Il salvataggio era illeggibile…", si riparte da 0 Fragment, e nella console
   `Object.keys(localStorage).filter(k => k.startsWith('cardGame.backup'))` mostra una copia con il testo originale.
2. **Versione non riconosciuta.** `localStorage.setItem('cardGame', JSON.stringify({version:2})); location.reload();`
   Atteso: avviso rosso fisso "I progressi non vengono salvati" sotto la barra delle schede; il gioco si può usare, ma dopo un ricaricamento `cardGame` è ancora `{"version":2}`.

Per tornare alla normalità: `localStorage.clear(); location.reload();`

Non eseguire i punti C sul browser con i dati veri: sovrascriverebbero `cardGame`.

## Cosa mi serve in risposta
Per A: i valori prima e dopo (💎, LVL, carte) e il risultato di `vecchie() === sessionStorage.getItem('prima')`. Per B e C: se ciò che hai visto coincide con quanto atteso, altrimenti cosa compare al suo posto.
