# A6 — pausa e silenziamento nel dettaglio carta

2026-10-25 · base `b6f1b0d` · branch `work/audit-a6-audio-controls`. Intervento sul solo brano del dettaglio carta, senza modificare salvataggi o regole.

## Comportamento

- Il comando principale permette riproduzione, pausa, ripresa dalla posizione corrente e riascolto dopo la fine. Durante un avvio pendente diventa “Annulla avvio audio”: la pausa invalida il vecchio tentativo e impedisce che risposte o playing tardivi riavviino il brano.
- “Silenzia audio” è un pulsante toggle con aria-pressed e indicazione visiva/testuale. Non avvia il brano, funziona anche in pausa e può essere premuto prima della trasformazione Netrunner: la preferenza viene applicata al media prima di play.
- Mute locale alla carta aperta, azzerato al cambio carta, senza scritture nelle impostazioni del salvataggio. Non è un comando globale per gli effetti sonori sintetici del gioco. Il visualizzatore viene nascosto quando il brano è muto.
- Recupero autoplay al clic, errore file, tentativi tardivi e cleanup A3/R1/A4 preservati. Le evocazioni mantengono il proprio comportamento: non usano le nuove operazioni del controller. Nessun nuovo elemento audio o download duplicato per pausa/mute.

## File e verifiche

- lib/card-audio.ts: stato paused e operazioni pause/setMuted sullo stesso media. components/CardDetail.tsx: controlli, stato mute locale e applicazione prima dell’avvio ritardato. Una regola in catalog.css evidenzia il mute attivo. Nessuna dipendenza aggiunta.
- tests/card-audio.test.ts: cinque nuovi casi per pausa/ripresa, avvio pendente/eventi tardivi, mute senza autoplay e dopo dispose, mantenimento degli errori blocked/error. **16/16 test mirati**; sulla copia precedente del controller i cinque nuovi falliscono e gli undici precedenti passano.
- Suite completa npm test **199/199**, npm run typecheck, npm run build e git diff --check superati. Una sola suite completa e una sola build prima del merge, con server dev sospeso e poi ripristinato su 3103; warning root Next preesistente.
- Browser, laboratorio fuori repo con CardDetail reale e provider fittizio senza storage: autoplay bloccato su Trio Tarallo e recupero al clic; paused=false a 0,243356 s, pausa a 0,290956 s, tempo invariato alla lettura successiva, ripresa a 0,290960 s sullo stesso elemento. Mute in pausa e ripresa con primo evento playing muted=true; riattivazione da tastiera con aria-pressed=false.
- Cambio a Michele e Cesarini: mute premuto in fase normal prima della creazione del nuovo media; primo evento playing Netrunner con muted=true. Traccia precedente paused=true/src=null, massimo una traccia attiva osservata. Passaggio a Michele Castaldo: mute azzerato, vecchie tracce rilasciate ed errore MP3 assente ancora esplicito.
- Primo tentativo mantenuto artificialmente pendente nel solo laboratorio: “Annulla avvio audio” porta a paused=true e “Audio in pausa”; la successiva ripresa avvia il media reale (0,269246 s). Le risposte/eventi tardivi sono verificati anche dai test del controller.
- Screenshot e fixture esterni al repository; nessuna importazione, raccolta, spesa o combattimento. Nessuna preferenza del browser/OS modificata. La prima scheda temporanea è stata ricreata dopo la sua chiusura; i riscontri audio si riferiscono alla scheda di prova successiva.

## Limiti e seguito

Autoplay dipende dal browser; il comando manuale rimane disponibile. File MP3 assenti non ricreati. Tempi/eventi del media non provano l’uscita dagli altoparlanti; nessuna matrice di telefoni fisici. Mute per apertura carta, non persistente o globale.

Codice, test e memoria nello stesso rilascio; unico push main dopo merge che preserva la storia. Verificare SHA remoto, Ready gachamico e controlli online prima di dichiarare pubblicato; esiti post-push nella risposta e nel prossimo lotto, senza secondo push documentale. Prossimo task singolo B5: verificare rimozione accidentale delle carte e strategia di recupero, senza provocare cancellazioni sui dati dell’utente.
