# Integrazione del duo illustrato nel combattimento principale

Richiesta e approvazione dell'utente del 17 novembre: integrare il set appena mostrato e migliorare il frontend reale. Ugo e Cesarini resta UNA CARTA con due alleati: una statistica HP, turni e passive condivisi, colpi diversi alternati. Nessuna nuova generazione necessaria.

## Implementazione

- [x] Caricare il profilo illustrato in `godot/live/main.gd`, conservando il sistema di coordinate del renderer (corpo logico128, immagini scalate una volta a0.5). In `godot/battle/fighter.gd`, filtro per profilo e contatto specifico per corpo; companion e attacchi alternati restano un'unica entità.
- [x] Aggiungere FX d'impatto distinti sul clock del colpo e risposte condivise agli esiti autorevoli delle passive; nessun RNG o contatore di gameplay nel renderer.
- [x] Migliorare il blocco arena in `components/GodotBattleView.tsx` e `components/redesign/godot-battle.css`; testo esplicito una carta/due alleati e carico/errori leggibili; mantenere le due barre HP complessive già esistenti.
- [x] Esportare `Integrated Web`, aggiornare il pacchetto firmato `public/battle-2d`, verificarne gli hash. Nessun deploy remoto.
- [x] Verificare suite Godot e test host mirati, typecheck e build; prove browser desktop/mobile con salvataggio sintetico solo in memoria. Salvare prove e aggiornare memoria.

## Accettazione

Il componente Battle reale deve mostrare i nuovi corpi della stessa carta contro il nemico; prima Ugo poi Cesarini attaccano senza trascinare il compagno, stessa barra HP e nessuna modifica al resolver. Le pose di contatto coincidono con l'impatto a55% del cue esistente; dominio/sconfitta coinvolgono entrambi. Pause, duplicati, switch a Michele e rientro alla guardia non devono lasciare corpi o effetti bloccati.

## Registro

- Base del checkout `10ce708`, ramo locale `work/higgsfield-duo-2026-11-17`; preservato il lotto arte precedente non ancora committato.
- Asset approvati tramite richiesta di integrazione: `godot/assets/illustrated-duo/manifest.json`,16atlas. Nessun credito Higgsfield da consumare.
- I template Godot Web e le dipendenze Next non erano presenti in questo checkout; predisposizione locale in corso, senza cambiare le dipendenze dichiarate.
