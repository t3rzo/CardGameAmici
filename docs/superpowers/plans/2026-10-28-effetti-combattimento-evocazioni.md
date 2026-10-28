# Effetti sonori combattimento ed evocazioni — Implementation Plan

**Goal:** sostituire i beep attivi di combattimento con effetti originali coerenti con il ki approvato e aggiungere suoni distinti alle evocazioni ×1/×10.
**Architecture:** controller Web Audio per scena con campioni locali precaricati, nessuna API/credenziale nel browser. Riproduzione solo se pronta e sbloccata, nessuna coda tardiva; stop/dispose su cambio scena. Durate dei suoni subordinate ai timer esistenti, senza cambiare regole, premi, costi o probabilità.
**Tech Stack:** TypeScript/React/Web Audio, ElevenLabs CLI per generazione offline, codec macOS per montaggio.

- [x] Controller `lib/scene-audio.ts` e catalogo `lib/game-sounds.ts`: test prima del codice per cache/preload, unlock, nessun avvio tardivo, mute/volume, sostituzione e cleanup, errori opzionali.
- [x] Collegare `Battle.tsx`: attacco, risposta nemica, abilità, vittoria e sconfitta separati; evitare il vecchio beep di level-up sovrapposto alla vittoria. Riutilizzare i controlli audio esistenti per tutto il combattimento, anche per gli altri personaggi. Il ki approvato resta invariato.
- [x] Collegare `Risonanza.tsx`: sbloccare durante il gesto, suonare soltanto dopo una risposta positiva di summon; carica ×1/×10 diversa, stop su skip/reveal/chiusura/smontaggio. Con movimento ridotto nessuna carica che continua sopra i risultati. Controllo mute discreto nel banner.
- [x] Generare nove campioni originali, durate brevi (colpi0,5s, abilità0,7s, vittoria2,2s, sconfitta1,8s, evocazioni1,45s, singola carta0,65s e riepilogo1,2s); livelli uniformati e fade, zero clipping, anteprima ascoltabile.
- [x] Estensione richiesta durante il lavoro: effetto su ogni carta dopo il caricamento dell’immagine e sul riepilogo completo ×10, una volta per apparizione. Canzone della carta attenuata dolcemente nei primi650ms, poi volume precedente; niente effetti ripetuti per rerender della vetrina.
- [x] Test mirati e typecheck; QA browser con store solo in memoria: colpi/esiti, ×1/×10, skip/mute, nessuna evocazione in più da audio o doppio clic. Diff controllato e note aggiornate; commit locale, nessun rilascio aggiuntivo automatico.
