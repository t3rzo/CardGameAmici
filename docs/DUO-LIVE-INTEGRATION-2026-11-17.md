# Ugo e Cesarini nel combattimento principale

Il set illustrato approvato è collegato al renderer Godot usato dal componente `Battle` reale. La carta resta unica: un turno, una barra HP, due corpi alleati. Gli attacchi normali alternano pugno di Ugo e palmo di Cesarini; il compagno resta nella propria posizione. Dominio, risposte della slot e sconfitta coinvolgono entrambi.

## Presentazione

- I22atlas sono adattati una volta al sistema logico128px: immagini a0.5,filtro lineare,nessuna deformazione per fotogramma. Aggiunti camminata,scatto e rientro separati per corpo.
- Fotogramma di contatto18 per Ugo e6 per Cesarini,sincronizzati con il contatto host al55% del cue. Effetto dorato per il pugno,onde azzurre per il palmo; un solo scatto guidato dalla distanza e rientro in guardia verso l'avversario,senza ripetere il vecchio jogging. Scie campionate dallo stesso clock,ridotte con la preferenza di sistema.
- Le risposte successo/contraccolpo usano `slot.result` già deciso dal resolver e inoltrato soltanto dopo2700ms. Il renderer non estrae esiti, non riconta attacchi e non modifica HP o premi.
- La vista reale ha una nuova intestazione «Una carta · due alleati», caricamento/errore leggibili, struttura compatta su mobile e preferenza di sistema per FX ridotti.
- Scala e posizioni orizzontali tengono conto dell'intero duo; regressione corretta sul margine sinistro di Cesarini a358×280 e316×240.

## Verifica

10suite Godot PASS,inclusi1043vettori originali e prove di alternanza,compagno fermo,dominio/risposte/sconfitta condivisi,duplicati,pausa,reset del profilo passando a Michele,margini stretti,scatti/rientri e Mario.521test Node PASS,typecheck PASS,build Next produzione PASS,6test Python PASS. Review statica finale senzaP1/P2.

Prova browser sul componente reale con store/RNG sintetici in memoria: due attacchi normali,una sola barra HP per la carta,due barre HP totali,nessun comando skill attiva,esito jackpot e ritorno a Michele. Disposizione390×844 verificata senza overflow; non è una certificazione su telefono fisico. [Rapporto browser](../art/higgsfield-duo/integrated-browser-qa.json).

Il pacchetto Web corrente è `0f98b6d22a90418a`,9file verificati da SHA256. La build include i manifest illustrati ed esclude la scena di studio. L'esportazione Windows usa APPDATA e TEMP/TMP all'interno di `.tools/` per evitare i percorsi temporanei non scrivibili del sandbox.

## Limiti e ambito

Incontri2D già supportati: Ugo/Cesarini e Michele contro Matteo o Mario,nelle zone foresta/città. Nessuna estensione inventata al cast non ancora disegnato. Mario illustrato integrato,Matteo conserva il set precedente. Michele conserva il set completo base/SS3 approvato. Rilascio manuale Vercel autorizzato: verificare READY/SHA/alias prima di dichiarare aggiornato il sito. Resolver,regole,formato dei salvataggi e deploy Git automatici intatti.

## Vedere i risultati

[Vista reale desktop](../art/higgsfield-duo/integrated-desktop.png) · [mobile](../art/higgsfield-duo/integrated-mobile.png) · [pugno Ugo](../art/higgsfield-duo/integrated-ugo-contact.png) · [palmo Cesarini](../art/higgsfield-duo/integrated-cesarini-contact.png).

Il server di prova,quando avviato,usa `scripts/qa-michele.cjs` su [localhost3127](http://127.0.0.1:3127/?card=Ugo%20e%20Cesarini). È il componente reale con un salvataggio isolato in memoria; non modifica il salvataggio personale.
