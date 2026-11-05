# Appoggio dei combattenti — 2026-11-05

Risultato atteso: piedi sul pavimento visibile in prototipo e combattimento integrato, anche su arena panoramica; salvataggi, autorità delle regole e premi invariati.

Causa: TextureRect KEEP_ASPECT_COVERED ritagliava al centro la pavimentazione; posizione dei fighter fissata all’82/84% della scena e indipendente dal ritaglio. Il test osserva la coordinata nello sfondo sotto i piedi, non solo il numero impostato nel layout: sul codice precedente arrivava al59/70% dell’immagine nelle viste larghe (muri/acqua).

Correzione: `arena.gd` con proiezione uniforme dello sfondo, fuoco sul terreno all’87% dell’asset e stessa quota restituita ai due renderer. Nessuna modifica agli sprite o alle regole. Test RED→GREEN su1280×720,844×390,704×238,316×240, entrambe le scene. Tutte le suite Godot PASS (1043vettori), `node --import tsx --test tests/*.test.ts`468/468, `npm run typecheck`, `npm run build`, controllo9file del runtime6aaa21f3e749b761 e diff PASS. `npm test` incontra EPERM sulla pipe tsx in sandbox; lo stesso runner Node con import tsx completa i468test.

QA: browser copia sintetica3193, nessun salvataggio pubblico importato. Arena reale702×238: pavimento presente, piedi allineati, posa/attacco e riapertura della stessa visuale verificati; prototipo esportato su3181 ispezionato. Log warning/error vuoto. Il viewport IAB ha mantenuto altezza827: il formato panoramico è stato verificato imponendo238px al solo frame della fixture locale, non dichiarato come telefono fisico. Screenshot `godot-ground-fixed-20261105.png` nella cartella visualizzazioni della chat. Telefoni fisici ancora pendenti.

La richiesta utente autorizza l’aggiornamento manuale del progetto Vercel esistente e supera il precedente divieto per questo lotto; deploy Git automatici restano false. La migrazione completa del gioco non è conclusa con questo bugfix. La precedente release1ce2347 era READY su dpl_Fv3ohJ7DTxuS6jpLPmb6j2cE2JSH, route principali200 e9asset byte-identici; questo lotto ne aggiorna il runtime.

Nuova decisione dell’utente: le carte duo avranno entrambi i personaggi. Sostituisce il fighter unico nei documenti storici; sprite e animazioni individuali sono il prossimo lotto, senza aggiungere adesso figure duplicate o nuova logica di combattimento.
