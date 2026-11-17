# Ugo e Cesarini — una carta, due alleati

**Aggiornamento finale17novembre:**22atlas con camminate,scatti e rientri distinti. Il combattimento usa un solo scatto per tragitto e rientra in guardia,senza voltare le spalle o ripetere il vecchio jogging. [Video reale aggiornato](release-gameplay.mp4),immagini `integrated-*` e [verifiche](../../docs/DUO-LIVE-INTEGRATION-2026-11-17.md). La scena `review/duo.tscn` resta uno strumento separato. Rilascio manuale production richiesto;esito online nel resoconto finale,senza confondere esportazione e pubblicazione. Le sezioni successive documentano anche il set iniziale16atlas.

Ripresa del17novembre2026 dai master illustrati e dalle clip già presenti nell'account Higgsfield. **I due corpi sono alleati della stessa carta**, con attacchi alternati, passiva coordinata e sconfitta condivisa. Nell'anteprima affrontano Matteo Iazzetta, che conserva temporaneamente il vecchio sprite pixel.

## Risultato locale

- 8 azioni per corpo: guardia, attacco, passiva, reazione, sconfitta, passi, successo, contraccolpo.
- 16 atlas trasparenti, 24 pose ciascuno: 384 posizioni / 374 immagini distinte. Per attacco, passiva, reazione ed espressioni le due pose di confine riusano intenzionalmente la stessa guardia.
- Ugo: pugno con caricamento del busto e impatto dorato. Cesarini: palmo compatto con onde azzurre. Fotogrammi di contatto e FX allineati separatamente; il compagno resta a casa durante l'attacco dell'altro. Sono caratterizzazioni visive, non nuove mosse o passive.
- La corsa viene campionata dalla distanza percorsa. Il ciclo esclude entrata e uscita in guardia; il rientro segue la direzione effettiva. Nessuna corsa sul posto nel combattimento.
- Scena Godot con azioni della carta, scelta del corpo da ispezionare, pausa, rallentatore, FX disattivabili o ridotti e disposizione adattata alla larghezza.

[Video reale registrato in Godot](combat-preview.mp4) · [GIF](combat-preview.gif) · [vista stretta](godot-mobile.png)

## Aprire l'anteprima

Da PowerShell nella radice del repository:

```powershell
.\tools\godot\preview_duo.ps1
```

Oppure aprire `godot/project.godot` con Godot4.7.2 ed eseguire la scena `res://review/duo.tscn`. Il binario ufficiale è stato predisposto in `.tools/godot/windows/` ed è escluso da Git. Le librerie di elaborazione sono locali in `.tools/python/`; nessuna dipendenza è stata aggiunta al gioco.

## Provenienza e costi

Tutti gli ID,prompt,riferimenti e URL sono in `provenance.json` e `selected-clips.json`. Riutilizzate10clip del duo; completati3job Seedance2.5 per Ugo: attacco,reazione e una sorgente12s separata in quattro segmenti3s (passi,successo,contraccolpo,sconfitta). Richieste HTTP429 rifiutate esplicitamente; nessun duplicato del job accettato e nessun ripiego sui crediti. Saldo verificato prima/dopo:10crediti.

Estrazione riproducibile: `tools/godot/extract_illustrated_duo.py`. Parametri:canvas320×320,root160/300,altezza256,una sola scala/root derivata dall'idle per corpo,6×4celle per azione. La chiave magenta conserva alpha morbida e rimuove il colore di sfondo dai bordi. Registrazione/cache legata all'hash del video idle. Nessuna deformazione del corpo o ridimensionamento per frame.

## Verifiche e limiti

QA automatica:2corpi×8azioni×24pose,nessun vuoto o contatto con i bordi,root costante,guardia identica ai confini delle cinque azioni raccordate.7suite Godot PASS,inclusi1.043vettori originali e prove nuove di pausa,contatto specifico,ritorno,ruoli alleati,alternanza,passiva/sconfitta condivise e controlli1280×720/760×720/390×844. Render desktop e disposizione stretta verificati nel motore; non è una prova su telefono fisico.

Le sorgenti generative conservano piccole variazioni di linee/espressioni; la QA numerica non certifica fluidità o somiglianza perfette. La scena di studio resta separata; il set è ora usato anche dal renderer principale locale dopo l'approvazione dell'utente. HP,danni,RNG,turni,premi e salvataggi non sono modificati. I vecchi atlas restano conservati come sorgenti. Nessun deploy online.
