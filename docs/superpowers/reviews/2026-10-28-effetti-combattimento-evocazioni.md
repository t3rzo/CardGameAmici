# Effetti sonori — combattimento ed evocazioni

## Risultato

Nove effetti originali generati con la skill sound-effects / ElevenLabs `eleven_text_to_sound_v2`, montati e normalizzati localmente in AAC stereo44,1kHz. Nessuna chiamata a ElevenLabs durante il gioco, nessuna dipendenza nuova. Credenziale soltanto in `.env.local` ignorato da Git.

| Evento | Durata | Asset |
|---|---:|---|
| Attacco |0,5s|combat-attack.m4a|
| Colpo subito |0,5s|combat-hit.m4a|
| Abilità |0,7s|combat-skill.m4a|
| Vittoria |2,2s|combat-victory.m4a|
| Sconfitta |1,8s|combat-defeat.m4a|
| Carica ×1 |1,45s|summon-single.m4a|
| Carica ×10 |1,45s|summon-ten.m4a|
| Ogni carta |0,65s|card-reveal.m4a|
| Riepilogo |1,2s|summon-summary.m4a|

L’utente ha chiesto durante il lavoro i suoni di ogni carta e del riepilogo e poi un reveal più profondo e soddisfacente. Il reveal è stato rigenerato con corpo basso, scatto tattile e coda più ricca, rifinito con un breve contributo grave originale140→65Hz. Non si è alzato indiscriminatamente il volume.

## Integrazione

- `lib/scene-audio.ts`: campioni precaricati silenziosamente per scena, sblocco nel gesto, sostituzione della sorgente precedente; niente accodamento dalla rete. Ripresa audio accettata soltanto entro180ms e se la richiesta è ancora attuale. Stop su mute, cambio scena, documento nascosto e dispose; volume0 e API/rete assenti non bloccano il gioco.
- Combattimento: attacco, risposta, abilità e due esiti distinti. Rimosso il vecchio beep level-up che si sovrapponeva alla vittoria; premi/XP invariati. I controlli esistenti diventano Audio combattimento e valgono per tutti i personaggi, ki incluso. Ki approvato preservato.
- Banner: campione ×1/×10 soltanto dopo successo di summon; stop prima dei risultati e su skip/smontaggio. Con movimento ridotto si salta la carica sonora assieme all’animazione. Comando mute per tutti gli effetti di evocazione, separato dalla canzone della carta.
- Carta: accento una volta quando l’immagine diventa pronta, anche in caso di fallback immagine. Canzone avviata come prima, con ingresso attenuato e progressivo nei primi650ms; rilascio della canzone al cambio carta/riepilogo invariato. Riepilogo: un effetto alla comparsa dell’album, callback stabile per evitare repliche da rerender della vetrina.
- Nessuna modifica a valuta, salvataggi, costi, probabilità, timer di gioco o regole di combattimento. Le preferenze effetti restano per la scena; volume/mute del combattimento restano anche al nuovo incontro come già previsto.

## Verifiche eseguite

Graphify consultato sul commit indicizzato `d314ee0`, poi confronto con il checkout corrente. Piano in docs/superpowers/plans/2026-10-28-effetti-combattimento-evocazioni.md.

Cinque test nuovi sul controller: preload unico, campioni senza sovrapposizione, rete/fallimenti opzionali, mute/volume/dispose, resume rapido/tardivo e cancellazione. Suite integrata334/334 PASS; dopo la rifinitura timbrica/durata finale:28 test audio mirati, typecheck e build PASS. `git diff --check` PASS. Tutti i9 asset finali decodificati: durata prevista e nessun campione saturato. Prompt, hash e misure nella prova persistente `game-sfx-generation.json` della cartella visualizzazioni della chat.

Browser reale con store esclusivamente in memoria:
- attacco→hit e skill→hit con zero scritture; vittoria con campione dedicato, sconfitta attack→hit→defeat con singolo esito;
- ×1: single→reveal, saldo1000→950 e una scrittura;
- ×10: ten, dieci reveal e un summary; dieci miniature, saldo1000→500 e una scrittura;
- skip interrompe la carica; mute impedisce nuovi suoni anche sulle carte e nel riepilogo; carte/premi non duplicati;
- variante finale: reveal decodificato0,65s, cariche1,45s e summary1,2s; singola attiva seguita da multi silenziata: soltanto single/reveal nel registro, due spese corrette e due scritture della fixture;
- saldo450: multi non abilitata; viewport320px: nessun overflow del nuovo comando. Override viewport ripristinato.

La viewport mobile preesistente interferiva con i primi click automatici; la prova è stata ripetuta correttamente dopo il reset. Le canzoni mancanti nella fixture restano una limitazione preesistente, distinta dagli effetti ora verificati. Nessun salvataggio reale utilizzato. Il timbro finale va valutato ascoltando l’anteprima, senza dichiarare una certificazione percettiva.

Lavoro locale, nessun nuovo merge/push/deploy. Prossimo singolo passo: ascoltare e approvare l’ultimo kit sonoro.
