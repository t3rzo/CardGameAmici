# B4 — possesso equipaggiamento: specifica approvata

Data: 2026-10-25. Base cf53bc4; branch locale work/b4-possesso-proposta nel worktree Gameplay. Fase di sola analisi: nessuna implementazione, commit, merge, push o deploy. Documento completo approvato esplicitamente dall’utente: «Approvo la specifica B4: prepara il piano esecutivo». [Piano esecutivo](../plans/2026-10-25-b4-possesso-equipaggiamento.md) scritto dopo l’approvazione, da rivedere prima di eseguire.

## Intento e confini

Equipaggiare solo oggetti posseduti, dare utilità ai duplicati e conservare senza cancellazioni gli equipaggiamenti precedenti. Correggere il controllo di possesso prima del futuro lotto bonus, senza riscrivere salvataggi o trasformare B4 in un nuovo sistema di inventario.

Fuori ambito: aggiunta gratuita delle carte, acquisizione/percentuali di ritrovamento, vendita/fusione/potenziamento, valuta, boss, formule bonus/critico, pozioni e giornaliere. Nessuna nuova dipendenza o modifica al catalogo. B10/incontri resta concluso localmente nel commit cf53bc4.

## Decisioni esplicite dell'utente

1. Alla proposta «una copia posseduta per ogni assegnazione contemporanea, duplicati come copie aggiuntive» l'utente ha risposto **sì**.
2. Alla proposta «conservare i dati non coperti, segnalare da regolarizzare, nessuna copia gratuita né futuri bonus fino all'acquisizione delle copie o alla scelta delle assegnazioni, nessuna precedenza automatica» l'utente ha risposto **sì**.

Nessuna approvazione all'implementazione è dedotta da queste risposte.

## Approcci discussi e scelta

- **Copie contate, scelto:** due copie identiche consentono due assegnazioni contemporanee. I duplicati sono già rappresentati dall'elenco inventory.items, quindi non servono ID di istanza per gli oggetti attuali.
- **Sblocco condiviso, non scelto:** un solo ritrovamento autorizzerebbe tutte le carte. È più semplice, ma non dà utilità ai duplicati senza un'altra regola economica.

Per il preesistente è stata scelta la conservazione con regolarizzazione, anziché riconoscere automaticamente nuove copie. I dati non consentono di distinguere acquisizioni legittime da vecchie scelte libere: nessuna sanatoria o penalità automatica basata su provenienza presunta.

## Regole operative approvate con la specifica

Dettagli inizialmente proposti in base al formato esistente e successivamente inclusi nell’approvazione dell’intero documento:

- **Totale posseduto:** numero di occorrenze del nome canonico in inventory.items. Le copie equipaggiate restano comprese nel totale. Non deduplicare né sottrarre una voce quando si equipaggia.
- **Prenotazioni:** le assegnazioni contemporanee occupano copie. Rimuovere o sostituire un'assegnazione libera la sua prenotazione, senza aggiungere voci all'inventario. Anche la rimozione di un vecchio oggetto non posseduto non deve creare una copia.
- **Preesistente ambiguo:** per non scegliere implicitamente un vincitore, contare le assegnazioni salvate del medesimo nome quando si valuta la disponibilità. Segnalare anche riferimenti a carte non possedute/fuori catalogo: nessun rilascio automatico della prenotazione in base all'ordine del catalogo. La risoluzione deve permettere di rimuovere esplicitamente tali riferimenti.
- **Nuova assegnazione:** richiede carta posseduta e canonica, oggetto noto, slot corrispondente al catalogo e una copia disponibile. Ricavare identità e bonus dal catalogo, non fidarsi dei campi di un oggetto passato dalla UI.
- **Idempotenza:** confermare lo stesso nome nello stesso slot non occupa un'altra copia e non regolarizza un'assegnazione pendente. Le condizioni pendenti restano visibili; nessun falso successo.
- **Sostituzione:** validare prima il risultato complessivo e applicarlo in un'unica operazione, senza lasciare una rimozione parziale se la nuova assegnazione è rifiutata.
- **Guardia nel livello dati:** coprire ogni via che modifica gli slot, compreso l'attuale updateSave; un nuovo pulsante o una nuova API da soli non impediscono il bypass del percorso generico. Validare i cambi pertinenti, non bloccare un aggiornamento XP per un vecchio slot rimasto invariato.
- **Feedback minimo:** mostrare copie possedute/disponibili e assegnazioni da regolarizzare; offrire rimozione esplicita. Non limitarsi a nascondere le opzioni non disponibili: il livello dati deve rifiutare una richiesta non valida senza alterare salvataggio o inventario.

## Preesistente e casi concreti

| Caso | Regola proposta coerente con la scelta |
|---|---|
| Due Pugnali posseduti, due assegnazioni valide | Entrambe utilizzabili, zero copie libere |
| Un Pugnale posseduto, nessuna assegnazione | Una nuova assegnazione disponibile |
| Un Pugnale posseduto, due assegnazioni salvate | Entrambe segnalate come conflitto, nessuna precedenza implicita e nessun futuro bonus fino alla regolarizzazione; l'utente sceglie quale mantenere oppure acquisisce la seconda copia |
| Zero copie, un Pugnale già equipaggiato | Slot conservato come da regolarizzare; rimozione esplicita non aggiunge un Pugnale all'inventario |
| Oggetto sconosciuto o slot errato | Dato conservato, nessuna nuova assegnazione o bonus da quel riferimento; eventuale rimozione solo esplicita |
| Oggetto assegnato a carta non posseduta/fuori catalogo | Dato conservato e segnalato, non utilizzabile; risoluzione manuale accessibile anche per i riferimenti che il dettaglio della carta oggi nasconde |

Le segnalazioni possono essere derivate senza introdurre flag persistenti o una migrazione. Al caricamento non cancellare slot, non regalare copie e non riscrivere il salvataggio per normalizzarlo. In caso di futuro recupero di un catalogo/carta, rivalutare i vincoli senza creare copie né scegliere automaticamente quale assegnazione prevale.

## Criteri per approvare il futuro fix

- Quantità, slot e carta posseduta verificati nel livello dati e coerenti con la UI; anche la chiamata diretta non può creare un nuovo equipaggiamento senza disponibilità.
- Una copia non copre due nuove assegnazioni; due copie le coprono. Doppio clic/conferma ripetuta non prenota altre copie.
- Equipaggia, sostituisci e rimuovi non creano o perdono oggetti; operazioni rifiutate lasciano invariati inventario, valuta e altri progressi.
- Equipaggiamenti vecchi, duplicati, nomi sconosciuti, chiavi legacy e copie di recupero conservati. Nessun aggiornamento ordinario XP/ricompense rimuove dati pendenti.
- Rimozione manuale delle assegnazioni pendenti possibile senza richiedere che la carta torni posseduta o il nome torni nel catalogo.
- Nessuna applicazione dei bonus di combattimento in questo lotto: lo stato utilizzabile dovrà essere consumato dal futuro B10/bonus.

## File candidati e dipendenze

Letture/probabili modifiche future: lib/game/state.ts e store.ts per vincoli e operazione, components/GameProvider.tsx per l'esposizione se necessaria, components/EquipModal.tsx e sola area equipaggiamento di CardDetail.tsx per scelta/feedback. Test state/store, più regressioni pertinenti su save/migrate per la conservazione; schema/parser/migrazione non da cambiare automaticamente.

CardDetail è condiviso con il percorso audio: prima dell'implementazione verificare il lavoro dell'altra chat e coordinare quel file, senza toccarne gli handler audio. Restare nel worktree Gameplay e in un branch distinto; non modificare la memoria Interfaccia o pubblicarne i file.

## Prove attuali e prossimo passo

[Rapporto verificato](../reviews/2026-10-25-b4-possesso-verifica.md): sei casi con FakeStorage e 81 test di baseline passati. Nessuna prova browser B4, nessuna suite completa/typecheck/build eseguita per questa analisi; nessun fix implementato.

Specifica approvata e piano scritto con writing-plans. Rivedere ora il piano; implementazione solo su successiva richiesta. L’utente ha successivamente autorizzato GitHub e Vercel dopo l’implementazione B4 verificata; questa fase resta di sola pianificazione senza pubblicazione.
