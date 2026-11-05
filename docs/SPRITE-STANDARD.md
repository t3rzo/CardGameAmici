# Standard sprite del combattimento

Standard base richiesto dall'utente il2026-11-05 dopo l'approvazione del duo Ugo/Cesarini; applicato a Matteo Iazzetta. I prossimi personaggi useranno questo riferimento, senza richiedere nuovi sistemi di gioco.

- Un master riconoscibile dalla foto, approvato prima delle animazioni. Stile pixel coerente con i master del duo; proporzioni adulte e silhouette specifica. Nemici rivolti a sinistra,alleati a destra.
-24frame per azione: idle,attacco,gesto skill/difesa,reazione,sconfitta. Il dominio è previsto soltanto per personaggi che lo possiedono già nelle regole. Avere24frame non garantisce da solo la fluidità.
- Corpo in guardia128px,canvas200×180,appoggio100,170. Una sola scala per tutte le azioni: la sconfitta piega il corpo senza ridimensionarlo. Registrazione fissa,nessun adattamento al bounding box di ogni frame. Varianti di taglia richiedono una scelta esplicita.
- Idle ciclico,altre azioni one-shot; preparazione,colpo e recupero leggibili. Guardia condivisa ai confini di attacco/skill/hit,sconfitta mantenuta. Le carte duo hanno corpi e animazioni separati.
- Alpha binaria,palette stabile tra azioni,sampling nearest nel gioco. Una palette può estendere quella del cast per abiti nuovi conservandone i colori esistenti.
- Percorso attuale: generazioni raster reali con host image_gen,quindi strumenti generate2dsprite e finitura pixel; niente PixelLab né video/API esterne a pagamento. Prompt,master,sorgenti,provenienza e QA restano nel progetto. Modello/costo non esposti si registrano come null.
- Accettazione: controllo visivo a dimensione di gioco,mani/piedi/occhiali,silhouette e scala,contatto/ritorno,loop,tagli e alpha su sfondo chiaro/scuro. Riportare gli avvisi quantitativi; i numeri non approvano la qualità artistica. Verificare il renderer e il pacchetto con dati sintetici.
- L'art non governa danni,RNG,timer o premi. Gli eventi del gioco restano la fonte dei tempi; niente modifiche al salvataggio per provare gli sprite.

Riferimenti: [duo](../art/ugo-cesarini/frames24/README.md),[Matteo](../art/matteo-iazzetta/README.md).

Ordine richiesto dopo Matteo: mappa,poi nemici iniziando da Michele Castaldo. Nessuna estensione automatica dell'ambito corrente.
