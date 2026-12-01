# Checklist

Da usare come primo giro di verifica e prima di ogni pubblicazione. Le caselle
non sono decorative: se un controllo non è stato eseguito, va scritto il motivo.

## Primo giorno

- [ ] Leggere [README](README.md), [01 · Prodotto](01-prodotto.md) e
      [12 · Roadmap](12-roadmap.md).
- [ ] Leggere `AGENTS.md`, `PROGRESS.md` e `ROADMAP.md` nella root.
- [ ] Installare Node 24 e verificare `node -v`.
- [ ] Eseguire `npm ci`.
- [ ] Eseguire `npm run typecheck`.
- [ ] Eseguire `npm test` e verificare **0 fallimenti**.
- [ ] Eseguire `npm run check:public` e `npm run check:runtime`.
- [ ] Aprire `npm run dev` su `http://localhost:3000/hub`.
- [ ] Aprire la console: nessun errore rosso bloccante.
- [ ] Controllare che il proprio salvataggio personale non sia stato usato
      per le prove.
- [ ] Esportare un salvataggio di prova e reimportarlo.
- [ ] Leggere [Problemi noti](KNOWN-ISSUES.md) prima di segnalare un bug.

## Salvataggio: regole d'oro

- [ ] Non cancellare chiavi legacy finché la migrazione non è verificata.
- [ ] Non cambiare schema e combattimento nello stesso commit.
- [ ] Non usare `localStorage` da componenti o resolver: passare dallo store.
- [ ] Prima di un'importazione, verificare che la copia `beforeImport` esista.
- [ ] Dopo un errore di scrittura, non fingere che il progresso sia salvato.
- [ ] Provare sempre: export → import → recovery → rollback.

## Sviluppo

- [ ] Un lotto di 1–4 interventi correlati.
- [ ] Un commit per correzione verificata.
- [ ] Nessuna modifica opportunistica fuori ambito.
- [ ] Nomi di file, funzioni e test verificati nel repository.
- [ ] Nessuna dipendenza aggiunta senza necessità dimostrata.
- [ ] Nessuna nuova generazione di asset senza scelta e autorizzazione.
- [ ] Terminologia “salvataggio”, non “partita”, nelle nuove stringhe.

## Prima del commit

- [ ] `git diff` letto per intero.
- [ ] Nessun file di salvataggio, export o asset personale nel diff.
- [ ] `npm run typecheck` pulito.
- [ ] Test mirati eseguiti; suite completa se il rischio lo richiede.
- [ ] `npm run check:public` pulito se sono cambiati asset o `public/`.
- [ ] `npm run check:runtime` pulito se è cambiato l'arena.
- [ ] `PROGRESS.md` aggiornato.
- [ ] `ROADMAP.md` aggiornato se cambia l'ordine dei lavori.
- [ ] Messaggio di commit descrittivo, in italiano, con prefisso coerente.

## Prima della build di release

- [ ] `git status` pulito o modifiche intenzionali.
- [ ] `npm ci` da lockfile.
- [ ] `npm run typecheck`.
- [ ] `npm test` con 0 fallimenti.
- [ ] `npm run check:public`.
- [ ] `npm run check:runtime`.
- [ ] `npm run build`.
- [ ] `vercel.json` ha ancora `git.deploymentEnabled: false`.
- [ ] Nessuna modifica a dominio, team o accessi Vercel.
- [ ] Runtime Arena attivo unico e manifest coerente.
- [ ] `public/` entro il budget.

## Prova manuale desktop

Viewport 1440×1000 e 1280×720.

- [ ] `/hub`: vetrina, rotazione, accessi rapidi.
- [ ] `/summon`: x1, x10, saldo, duplicati.
- [ ] `/gallery`: catalogo, ricerca, scheda carta.
- [ ] `/collection`: compagnia, equipaggiamento, backup.
- [ ] `/battle`: scelta carta/zona, attacco, risposta, vittoria, sconfitta.
- [ ] Task giornalieri: apertura, progresso, riscossione.
- [ ] Arena Godot: matchup supportato, attacco, trasformazione, dominio.
- [ ] Fallback React con runtime spento o matchup non supportato.
- [ ] Console senza errori rossi bloccanti.
- [ ] Nessun overflow orizzontale.

## Prova manuale mobile

Viewport 390×844 e 844×390, poi se possibile un dispositivo reale.

- [ ] Hub leggibile e navigabile.
- [ ] Menu e pulsanti raggiungibili con il pollice.
- [ ] Scheda carta senza testo tagliato.
- [ ] Battaglia React in portrait.
- [ ] Arena in landscape senza overflow.
- [ ] Audio: mute, volume, ripresa dopo gesto.
- [ ] Rotazione e ritorno alla stessa schermata.
- [ ] `prefers-reduced-motion` rispettato almeno sugli effetti principali.

## Salvataggio e recupero

- [ ] Nuovo salvataggio: bonus di benvenuto una sola volta.
- [ ] Evocazione: costo e carte scritti in una sola operazione.
- [ ] Export: il testo è JSON valido e conserva i campi sconosciuti.
- [ ] Import: file valido sostituisce; file rotto rifiutato senza scritture.
- [ ] Import: copia precedente e puntatore di recovery presenti.
- [ ] Recovery: ripristino dalla copia e nuova verifica.
- [ ] Conflitto tra schede: nessuna sovrascrittura.
- [ ] Storage negato: sessione temporanea, nessun crash.
- [ ] Versione futura: sola lettura, dati intatti.
- [ ] Prova: nessun premio, nessuna XP, nessuna task.

## Pubblicazione GitHub

- [ ] Branch `work/<lotto>` con codice, test e memoria.
- [ ] Merge `--no-ff` su `main`.
- [ ] Test, typecheck e build rieseguiti sul merge.
- [ ] Un solo push del lotto verificato.
- [ ] SHA remoto verificato.
- [ ] Stato GitHub verificato.
- [ ] Nessun force push, nessun rewrite.
- [ ] Nessun secondo push di sole note.

## Pubblicazione Vercel (solo se autorizzata)

- [ ] Autorizzazione esplicita ricevuta.
- [ ] Commit su `main` corrisponde a quello testato.
- [ ] Deploy manuale eseguito.
- [ ] Stato `READY` e alias di produzione verificati.
- [ ] Route principali HTTP 200.
- [ ] Almeno un'immagine, un MP3 e il runtime Arena verificati sul dominio.
- [ ] `git.deploymentEnabled` ancora `false`.
- [ ] SHA, deployment ID e alias registrati.
- [ ] Nessuna dichiarazione di “sito aggiornato” prima della verifica.

## Dossier e media

- [ ] `npm run handoff:data` eseguito se cambiano carte, passive o oggetti.
- [ ] `03-carte.md` e `data/game-data.json` coerenti.
- [ ] Screenshot catturati con un salvataggio sintetico.
- [ ] Nessun dato personale o salvataggio reale nelle immagini.
- [ ] GIF brevi, compressa, senza audio.
- [ ] `index.html` apre offline e i link relativi funzionano.
- [ ] Crediti e licenza presenti.
- [ ] Data di aggiornamento corretta.

## Dopo la pubblicazione

- [ ] Registrare esito e data in `PROGRESS.md`.
- [ ] Aggiornare `ROADMAP.md` se cambia la priorità.
- [ ] Conservare il rapporto locale degli esiti.
- [ ] Non fare un secondo push di sole note.
- [ ] Verificare che i problemi noti non siano peggiorati.
- [ ] Se qualcosa è rimasto locale, scriverlo esplicitamente.
