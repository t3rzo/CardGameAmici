# Michele Castaldo — integrazione sulla base pubblicata

Checkout isolato dal lavoro di sviluppo precedente, basato sul commit di produzione `e1a12ef522fc6ff53d321f45c190ebb5f2635e33`. La carta esisteva già: il sito usava la vecchia resa. Il pacchetto locale collega al combattimento reale i nuovi atlanti Seedance 2.5 già approvati, i due ritratti e l'audio del Risveglio. Nessuna generazione aggiuntiva.

- Il profilo Michele carica il bundle originale senza sostituire quelli di Ugo, Cesarini, Mario o Matteo. La carta mantiene lo stesso ID; le zone e gli avversari abilitati all'arena 2D restano Foresta/Città e Mario/Matteo.
- Si vedono azioni normali, Il Terzo con anelli di pressione, Fondatore al contatto del colpo letale, Risveglio illustrato e attacco potenziato a distanza. La forma potenziata riusa il corpo originale con un materiale dedicato. Danni, soglie, bonus, turni, requisiti di possesso e salvataggi restano invariati.
- Nuovo pacchetto Godot Web `a4a06c584e27d79b`: nove file verificati, PCK da 57.167.024 byte. I 12 atlanti, due ritratti e audio corrispondono per SHA256 agli asset esistenti. 523 test Node, build Next con controllo tipi, 10 suite Godot e due runner dedicati superati.
- [Prova browser](../art/michele-castaldo/higgsfield/web-review/report.json): attacco reale, Il Terzo, Fondatore a 1 HP, Risveglio a 64 HP e attacco potenziato. Screenshot desktop e mobile 390×844, zero eccezioni e zero scritture al salvataggio.

Nessun commit, push o deploy eseguito. Il pacchetto costituisce il lotto locale di Michele per il rilascio del cast; Git deployment automatico disattivato.
