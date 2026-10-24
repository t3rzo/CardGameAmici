# Risonanza — galleria e dettaglio (2026-10-24)

Lotto locale su `work/risonanza-gallery-detail`, basato su `b7f1649`. Revisione visiva richiesta prima di merge e deploy. Nessun push: non avviare preview remote né cambiare la configurazione Vercel senza autorizzazione.

## Design e integrazione
- Galleria `/`: catalogo fotografico dei 25 Amici, ricerca per nome con Invio, filtro rarità, risultati vuoti e stato di possesso reale. URL `/?author=…` e ricerca dei nomi mantenuti.
- Dettaglio: fotografia e storia affiancate su desktop, ordine verticale su mobile; nome come titolo principale, valori originali, statistiche, azioni e contatori di rarità. GIF in “Il suo mondo”; con movimento ridotto la GIF è nascosta con una spiegazione.
- Sei token e font Risonanza riutilizzati, griglia 2–5 colonne, navigazione dedicata con link nativi, focus visibile e dialogo equipaggiamento nativo con Escape e ripristino del focus. Nessuna dipendenza aggiunta.
- File: `components/Gallery.tsx`, `CardDetail.tsx`, `EquipModal.tsx`, nuovi `redesign/CatalogFrame.tsx` e `catalog.css`; Gate include `/`. Glyph e RollingNumber esistenti spostati senza cambiarne il rendering nel modulo dedicato `redesign/RisonanzaUI.tsx`, riutilizzato anche da hub/evocazioni.
- Regole preservate: confronto testuale con HEAD riuscito sul blocco di stato derivato, effetti/audio, `fight()` ed `equip()`; callback `toggleCard` conservata. Nessun cambiamento a provider, `lib/`, chiavi o copie di recupero. Gli avvisi restano visibili; strumenti di backup raggiungibili dal footer tramite Collezione.

## Verifiche e limiti
- `npm run typecheck` e `git diff --check`: riusciti. `node --import tsx --test tests/assets.test.ts`: 1/1 passato (audio A1); non è una nuova suite di test della galleria.
- Browser desktop: ricerca/Invio, suggerimenti da tastiera, filtro segreto (2 risultati), combinazione senza risultati e reset, autore inesistente, URL diretti, ritorno al catalogo, avviso di combattimento per carta non posseduta, GIF e fase cyber con audio in riproduzione. Accesso ai tre strumenti di backup verificato senza usarli.
- Equipaggiamento: apertura, focus iniziale sul comando Chiudi, Escape e ritorno al pulsante dello slot; nessun oggetto selezionato. Nessuna aggiunta/rimozione di carte durante il collaudo; saldo della sessione di prova invariato.
- Controllo visivo in iframe a 390 px per galleria e 320 px per dettaglio. Non equivale a prova su dispositivi fisici. Le regole CSS per movimento ridotto sono state controllate, senza una prova manuale della preferenza di sistema.
- Nella scheda di collaudo nuova nessun errore runtime acquisito. Una scheda rimasta aperta dalla versione precedente ha mostrato `Glyph` non definito: reload risolutivo; primitive poi isolate in RisonanzaUI per eliminare la dipendenza dai nuovi export del modulo hub già caricato. Dopo la separazione verificati hub→galleria→dettaglio→galleria nella scheda dell’utente, con saldo conservato. Durante il primo controllo sono emersi warning Next.js sulla priorità LCP: impostate le priorità delle prime immagini del catalogo e del ritratto di dettaglio; nessuna misura Lighthouse o Web Vitals eseguita.
- Build completa e suite generale rinviate al passaggio prima del merge. Non provate le operazioni che modificano collezione/equipaggiamento; logica e criticità del dominio già esistenti restano fuori dal restyling.

Prossimo passo: revisione visiva dell'utente, poi pubblicazione autorizzata; successivo lotto proposto collezione e strumenti di salvataggio, senza iniziarlo automaticamente.
