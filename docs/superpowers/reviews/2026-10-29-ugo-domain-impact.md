# Ugo — ingresso dominio e dado leggibile

Richiesta del 2026-10-29 implementata nel ramo locale `work/ugo-domain-impact`, base main5438d66. Nessun merge, push o deploy di questa rifinitura.

## Risultato

- Intro2500ms con il segmento dei soli segni delle mani indicato dall’utente, rallentato da0,95s a2,5s. MP4 locale H264Main/yuv420p/30fps, muto, con faststart; poster fornito dall’utente come fallback e in movimento ridotto. Provenienza in `public/video/ugo-domain-reference.json`.
- Titolo Anton locale OFL: solo DOMAIN ed EXPANSION affiancati, bianchi e grandi; ingressi600/1250ms, sottotitolo piccolo1550ms. Layout misurato al resize per stare nel90% della larghezza. Nessuna vecchia scritta decorativa nell’intro; arena del dominio successiva conservata.
- SFX originale ElevenLabs1,1s riprodotto ai due ingressi; picco decodificato/4x−1,499dBFS, niente clipping. Duck musica−12dB per evidenziare l’impatto, master/mute preservati. La seconda entrata sfuma la coda della prima.
- Dado1600ms: fase iniziale invariata, posa leggibile fino1450ms, fade150ms. Non blocca gli attacchi ordinari; nuovo tiro sostituisce il precedente. Mostra ULTIMO TIRO quando il turno è già avanzato. Prima dell’intro si legge il dado completo: pausa speciale1600+2500=4100ms, senza avanzare turni/azioni/ricariche.
- Video creato una sola volta, nessun play per frame, stop fuori scena e cleanup al dismount. Nascondere la pagina congela video, Canvas, clock e Web Audio; ripresa sullo stesso punto. Nessuna modifica alle regole o ai salvataggi.

## Verifiche

- RED/GREEN:3 regressioni sui tempi e sulla sostituzione del dado;3 sull’impatto audio, priorità e secondo duck.54 test mirati PASS.
- `node --import tsx --test --test-concurrency=4 tests/*.test.ts`:434/434 PASS.
- `npm run typecheck -- --incremental false`, `npm run build`, `git diff --check`:PASS.
- Unico detector Impeccable sui3file visivi: nessun rilievo; analisi regex, non misura il Canvas. Valutazione visiva manuale separata.
- Browser in-app reale con Battle/store in memoria a1280 e320px: segni animati, titolo completo e sottotitolo leggibili, nessun overflow. Due voci1,1s avviate a2,208s/2,859s dal primo input (dado1600ms + ingressi); video in pausa fuori scena.
- Pagina nascosta durante il gesto: video fermo esattamente a0,1089s anche dopo attesa, turno1 eHP70/nemico5000 invariati, AudioContext sospeso. Ripresa: video in play, clock/audio attivi e titolo completato.
- Movimento ridotto: video in pausa a0s, poster statico, Canvas segnalato reduced. Mute: nessun nuovo SFX/impatti; il loop musicale può restare avviato sul master a0, coperto anche dalle prove mixer. Zero scritture nel salvataggio della fixture.
- Screenshot: `/private/tmp/ugo-domain-impact-desktop-complete.png`, `/private/tmp/ugo-domain-impact-mobile.png`, `/private/tmp/ugo-die-readable-mobile.png` (quest’ultimo catturato in viewport desktop). Anteprima solo memoria3139.

## Limiti

Safari/iPhone fisico e ascolto su altoparlanti del dispositivo non verificati. La precedente segnalazione generale SFX Safari resta separata. Nessuna promessa di FPS misurati. Resta la revisione visiva/audio dell’utente prima dell’integrazione.
