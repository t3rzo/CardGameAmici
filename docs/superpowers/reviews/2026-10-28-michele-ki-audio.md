# Michele — nuovo audio del ki

Richiesta: sostituire il carattere del precedente suono sintetico con una carica d’aura anime più corposa e un impatto alla rivelazione. Nessuna nuova regola di combattimento o modifica alla grafica.

## Realizzazione

- Effetti originali generati con la skill sound-effects / ElevenLabs `eleven_text_to_sound_v2`: carica 3s e impatto/aura 2s. Nessuna voce o musica richiesta nei prompt.
- Montaggio stereo 44,1kHz: crescita della carica, impatto a 3s (60% della scena esistente), coda elettrica e sfumatura finale; master 5s, picco -1dBFS, zero campioni saturati. AAC 116.449 byte; sorgenti e master conservati fuori repo per l’anteprima.
- `lib/transformation-audio.ts`: precarica/decodifica dal primo gesto del giocatore; riproduzione sincrona della traccia sul clock esistente. Se il file non è pronto o manca la rete, parte subito il fallback esistente. Un completamento tardivo non avvia suoni; volume, mute, stop e dispose conservati.
- Nessuna dipendenza ElevenLabs nel gioco e nessuna chiamata al servizio durante lo scontro. Credenziale generata dal flusso ufficiale in `.env.local`, esclusa da Git.
- Fixture QA estesa soltanto per servire l’asset e osservare, attraverso attributi DOM di test, decodifica e avvio del campione.

## Verifiche

Graphify sul commit indicizzato `d314ee0`, confrontato con il checkout: controller audio e relativo test. Due regressioni osservate rosse prima dell’implementazione (precaricamento/campione e completamento tardivo), poi 7/7 test audio verdi. Suite finale `npm test`:329/329 PASS; `npm run typecheck` PASS; `git diff --check` PASS. `onboard check` verifica la chiave locale senza esporla.

Browser reale, solo fixture in memoria: prima trasformazione con campione AAC decodificato5s e sorgente `sample`; HP1→64, Fondatore consumata, contatore1 invariato, azioni bloccate durante la scena e ripristinate alla fine. Scritture0→0. Mute commuta correttamente. Nessun salvataggio reale utilizzato.

Controllato anche il PCM decodificato dal file AAC: durata5s e zero campioni saturati. La qualità timbrica richiede ascolto/approvazione dell’utente: non si dichiara una comparazione percettiva certificata. Nessun nuovo merge/push/deploy per questo audio; il rilascio precedente `d314ee0` resta quello online. Prossimo passo: ascolto dell’anteprima.
