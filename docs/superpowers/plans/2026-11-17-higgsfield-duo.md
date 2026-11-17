# Ripresa Ugo e Cesarini — Seedance 2.5 e Godot

Richiesta vigente: continuare il secondo personaggio/duo Ugo e Cesarini con i master e le generazioni dell'account Higgsfield; usare esclusivamente le illimitate gratuite (confermato il 17 novembre), mostrare i risultati e proseguire il frontend Godot.

## Vincoli e criteri di accettazione

- Riutilizzare i master illustrati esistenti: Ugo `5e3a98d1-7d1e-4bd8-b55d-cbe6aaafdd24`, Cesarini `7e2aa973-b062-49b3-b0c5-90c3f46f0475`.
- Seedance `seedance_2_5`, 720p, 4 secondi, senza audio, `use_unlim:true`; nessun ripiego sui crediti.
- Corpi separati, alpha trasparente, scala e appoggio fissi per azione; otto azioni ciascuno: idle, attack, hit, defeat, domain, run, success, failure.
- Le clip nuove completano solo le lacune di Ugo; le clip valide di Cesarini si riusano. Richieste respinte 429 da risottomettere una alla volta soltanto dopo conferma dell'esito del job accettato.
- I nuovi asset illustrati restano distinti dagli asset pixel precedenti. Nessuna variazione a passive, danni, RNG, premi o salvataggi.
- Anteprima Godot con entrambi i corpi e azioni verificabili; nessun deploy o merge prima della revisione visiva dell'utente.

## File e passi

- [x] Recuperare ID, prompt, riferimenti e risultati in `art/higgsfield-duo/provenance.json`.
- [x] Scaricare e ispezionare i due master in `art/higgsfield-duo/sources/`.
- [x] Completare le sei azioni mancanti di Ugo:3job completati,con quattro risposte in una sorgente12s per ridurre le code.
- [x] Estrarre e registrare24pose per azione:16azioni,384posizioni,374immagini distinte con guardie comuni intenzionali; nessun vuoto/taglio.
- [x] Aggiungere manifest e atlanti in `godot/assets/illustrated-duo/`, senza sostituire il vecchio set accettato.
- [x] Aggiungere una scena di revisione in `godot/review/` con azioni, pausa, velocità,FX distinti e disposizione adattiva.
- [x] Verificare import/script e comportamento nel motore; salvare anteprima e aggiornare PROGRESS.

## Registro

- Checkout iniziale interno pulito, main `10ce708`; lavoro su `work/higgsfield-duo-2026-11-17`.
- Nessun progetto media Higgsfield disponibile; preferenza `auto_create_project:false`, generazione senza cartella.
- Primo batch: un job accettato (hit Ugo `15f4d552-b1f8-424f-9ee6-bd7e7fec31c2`), cinque rifiuti espliciti 429. Nessun retry del job accettato.
- Predisposti Godot4.7.2 ufficiale e Pillow/NumPy/FFmpeg soltanto in `.tools/` locale. Revisione automatica ha rifiutato invio dello script al sandbox remoto: nessun codice del progetto trasferito; estrazione eseguita localmente.
- Saldo verificato10→10crediti; tutte le3generazioni nuove completate e mostrate nella galleria esatta. Nessun fallback a crediti.
- Correzione vincolante utente: Ugo e Cesarini è UNA CARTA con due alleati. Scena aggiornata contro Matteo esistente; attacchi alternati,passiva e sconfitta condivise. Precedente disposizione contrapposta errata,superata e rimossa dalle anteprime finali.
- Review: corretti cache dipendente dall'idle,stride legato alla distanza/direzione effettiva e ritorno di entrambi alla guardia dopo la passiva (regressione RED→GREEN). Nessuna regola o renderer di produzione modificato.
