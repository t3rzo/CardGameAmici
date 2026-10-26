# Gacha motion, loading and home — Implementation Plan

**Goal:** applicare il prompt approvato dall'utente, priorità animazioni, caricamento reale e ingresso sulla home.
**Architecture:** Next.js App Router + React/CSS esistenti, identità Risonanza preservata. Evocazione già salvata prima della presentazione; nessun cambiamento a store, valuta, catalogo o probabilità.
**Spec:** prompt completo nel turno precedente e richiesta esplicita di applicarlo.
**Constraints:** checkout separato, branch work/gacha-motion-home; nessuna nuova dipendenza, nessun deploy Vercel, revisione visiva dell'utente prima del merge. Esecuzione diretta richiesta, nessun subagente.

- [x] Ingresso: / → /hub; catalogo /gallery, aggiornare collegamenti; PresentationGate nasconde la vecchia schermata e reindirizza alla home soltanto al montaggio iniziale. Navigazione client e Indietro restano liberi.
- [x] Caricamento: GameLoading riusabile per apertura salvataggio, cambio iniziale e caricamento route; gestione errore/riprova senza percentuali o attesa minima. GameProvider cambia soltanto il markup della vista di attesa.
- [x] Animazioni: dialog di evocazione con sigillo e anelli, richiesta reale → carica finita → risultati; skip e Escape arrivano alle carte già salvate. Reveal per carta con animazione finita, immagine pronta prima dell'apertura, fallback per asset mancante, riepilogo x10. Timer e focus puliti, lock contro clic ripetuti mantenuto.
- [x] Performance/accessibilità: CSS bounded transform/opacity, niente nuove librerie/canvas; effetti continui sospesi offscreen e tab nascosta; reduced motion. Verificare desktop/mobile, focus/skip/Escape, reload dalla galleria, x1/x10 in fixture locale senza toccare salvataggi reali.
- [x] Verifica: test gacha/store baseline (37/37 PASS); test pertinenti + typecheck/build finali, detector Impeccable, diff; aggiornare nota locale di interfaccia, conservare patch reviewabile senza merge/deploy.

## Review focus
Navigazione avanti/indietro dopo bootstrap; richieste ripetute; immagine lenta o rotta; chiusura/skip durante sequenza; viewport stretto e reduced motion.
