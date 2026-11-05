# Matteo Iazzetta — standard del duo approvato

Risultato: Matteo riconoscibile dalla foto esistente, rivolto a sinistra, cinque azioni da24frame nel renderer Godot, con un'unica scala e un unico appoggio. Nessuna nuova regola o dominio nemico.

- Master: volto rotondo, corporatura robusta, occhiali rettangolari, attaccatura arretrata e camicia a quadri scura/crema con sottili linee rosse. Secondo riferimento: stile del master Cesarini approvato.
- Finitura pixel, corpo a riposo128px, canvas200×180, root100,170; atlante1200×3600. Antialias assente nell'output, palette condivisa fra le cinque azioni.
- Idle: respiro contenuto, piedi fermi, ciclo24frame/2s. Attacco: preparazione0–7, pugno8–14, recupero15–23. Skill: guardia protettiva, gesto visivo generico senza introdurre abilità. Hit: breve rinculo, recupero alla guardia. Defeat: cedimento sulle ginocchia e posa finale mantenuta.
- Quattro azioni sono one-shot; idle è il solo loop. Attacco/skill/hit iniziano e finiscono nella guardia canonica. Movimento del corpo separato dalla traslazione gestita dal renderer.
- Percorso richiesto: host image_gen, fogli raster da24pose, elaborazione generate2dsprite/video2dsprite finish, nessun video né API esterna a pagamento. Modello e costo non esposti: null.
- File interessati: art/matteo-iazzetta; atlas e manifest Godot; packaging mirato; test di presentazione; esclusione atlas precedente dall'export; pacchetto web generato; note PROGRESS/ROADMAP e standard sprite.
- Accettazione: identità e orientamento;120frame non vuoti e senza tagli; alpha binaria; scala/root costanti; raccordi e ciclo ispezionati a dimensione di gioco; suite Godot e packaging; prova browser con dati sintetici. Gli avvisi numerici saranno riportati senza equipararli all'approvazione artistica.

Ordine successivo richiesto: mappa, poi gli altri nemici a partire da Michele Castaldo. Nessuna produzione di quel lotto in questa fase.
