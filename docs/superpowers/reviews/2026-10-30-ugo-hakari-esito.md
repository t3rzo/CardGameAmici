# Ugo Hakari verde — esito30 ottobre2026

Base main94be0a5, ramo work/ugo-hakari-jackpot. Utente richiede aura/GIF verde dietro la carta, Jackpot shonen e verde globale, tanti soldi/slot e suono vincente forte. Conferma esplicita: mantenere l’intro con mani e DOMAIN EXPANSION.

## Implementazione
- components/UgoHakariPresentation.tsx: video originale di riferimento silenzioso dietro il ritratto, plasma con nastri/correnti/scintille, pausa/visibilità/riduzione movimento e cleanup. Pioggia96banconote desktop/48mobile+26monete;16banconote+8monete statiche in riduzione. Canvas del denaro esclude ritratto, comandi, HUD, testi introduttivi e selettori; pointer-events:none.
- components/UgoFeverCanvas.tsx: slot con mobiletto/rulli/leve/luci, palette verde e cifre/esiti reali invariati, Jackpot Bangers e banconote grandi durante la vincita. Intro/filmato mani e timer1600/2500/1500/2100/2700ms invariati.
- components/redesign/ugo-hakari.css: tema verde su sfondi, intestazione, navigazione, comandi e HUD solo mentre Jackpot è attivo. Fine/uscita/normalizzazione ripristinano l’attributo HTML precedente. Banner di fase e font Bangers self-hosted con licenzaSIL OFL.
- lib/ugo-fx.ts: pose/budget denaro deterministici, nessun Math.random o influenza sul combattimento.
- lib/ugo-audio.ts e jackpot.mp3: campione originale ElevenLabs3s di campane/slot/monete; -11,45LUFS vs vecchio-22,14, truepeak-2,51dBTP, mixer testato senza clipping. Duck musica18dB per3s e rilascio500ms, master/mute/sospensione conservati. Nessuna dipendenza o credenziale nuova nel repository.

## Media e trasparenza
Riferimento utente: https://steamcommunity.com/sharedfiles/filedetails/?id=3309385308 . Recuperato il GIF originale dal suo media UGC ufficiale,278×278. Convertito senza alterare i fotogrammi in H26430fps silenzioso per pausa affidabile; poster e provenienza accanto ai file. Lo sfondo originale resta nel filmato: la trasparenza è il compositing del livello nel browser, con dissolvenza ai bordi, non un ritaglio alpha della sagoma. Nessuna affermazione di alta risoluzione nativa.

## Verifiche
- Tre regressioni helper e tre mixer RED prima/GREEN dopo. Mirati36/36; `npm test`453/453 PASS; `npm run typecheck -- --incremental false` e `npm run build` PASS. Warning Next lockfile esterno preesistente.
- Revisione indipendente: unico rilievo cold-cache/riduzione corretto con load→sync e rimozione listener su dispose; successiva verifica reviewer conferma il fix. Detector Impeccable senza rilievi,git diff --check PASS. Regole e formato salvataggi byte-invariati.
- Browser IAB1280 e320px: riferimenti/filmato caricato e muto, aura dietro carta, font Bangers caricato, Jackpot/slot verdi, nessun overflow, comandi accessibili. Pausa simulata blocca video e canvas; ripresa li riattiva. Riduzione movimento simulata congela video e mantiene denaro statico. SVG non in cache ritardato3s: contatore QA0→16banconote pur senza RAF.
- QA Normale rimuove tema/rain/aura; Termina la prova e cambio schermata durante Jackpot rimuovono attributo/canvas/video. Zero scritture durante tutti i preset e l’uscita:XP250/Fragment100/giornaliere0/0/0/0 invariati. Console senza errori.
- Fixture esclusivamente temporanea /private/tmp/qa-hakari-green.cjs, con provider/router e stati controllati, nessuna API QA nel codice consegnato. Misura finale indipendente FFmpeg ebur128:circa-11,3LUFS e truepeak-2,5dBFS,3,00s, coerente con il mastering; log /private/tmp/hakari-audio-final-measure.log; log tests/types/build /private/tmp/hakari-*.log. Immagini e campione audio copiati nella cartella visualizzazioni della chat.

## Limiti e consegna
Nessun salvataggio reale o telefono fisico usato; listening test hardware non dichiarato. Esito locale completo e commit con codice/test/memoria. Nuova grafica/audio da rivedere; nessun merge/push/deploy autorizzato per questo nuovo lotto. La precedente produzione94be0a5 non viene modificata.
