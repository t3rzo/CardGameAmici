# Michele e Bruno · Arena 2D

## Master del duo

Michele riprende il viso del suo [master illustrato](../michele/sources/michele-master.png). Per il duo indossa un giubbotto sportivo nero con zip e un piccolo emblema inventato composto da due tratti angolari. Bruno è un pinguino dall'espressione impassibile. I due hanno una linea d'appoggio comune e silhouette indipendenti, così possono essere animati separatamente.

[Anteprima del duo approvata il 19 novembre](review/michele-e-bruno.png) dai due master separati [Michele](sources/michele-master.png) e [Bruno](sources/bruno-master.png). Bruno misura circa il 44% di Michele in guardia.

## Pose e tempi da provare

| Azione | Michele | Bruno |
| --- | --- | --- |
| Idle | Sposta il peso tra i piedi, scioglie una spalla, rialza la mano e ritrova la guardia. | Piedi piantati, ali aderenti, sguardo fisso. Un breve scatto della testa seguito da una pausa lunga. |
| Avanzamento | Abbassa il baricentro, spinge dal piede posteriore e appoggia l'anteriore prima dell'impatto. | Un passo corto quasi rigido, con arresto immediato e busto verticale. |
| Attacco normale | Carica con la spalla, porta un solo colpo deciso e torna in guardia. | Breve caricamento, colpo secco di becco con il corpo che ruota in blocco, posa bloccata e ritorno a scatto. |

[Idle di Mario](../mario/sources/mario-idle.mp4) per la guardia leggibile e [attacco di Mario](../mario/sources/mario-attack.mp4) per preparazione, appoggio, contatto e recupero. Il contatto di ciascuna clip va sincronizzato all'evento di gioco. Leggera Brezza Amichevole e Compiti da svolgere restano governate dal resolver esistente.

## Generazione e integrazione

I video [Michele](sources/michele-720p.mp4) e [Bruno](sources/bruno-720p.mp4) sono stati generati con Seedance 2.5 normale a 720p, senza audio e in Unlimited. Il saldo è rimasto di 10 crediti. Il video di Mario è stato usato come riferimento di ritmo per Michele. [Provenienza e richieste](provenance.json).

L'[estrattore](../../../tools/godot/extract_michele_bruno_frames.py) usa i [fotogrammi revisionati](timing.json) per creare dieci atlanti e 267 pose RGBA su tela 320 × 320. Lo spostamento orizzontale delle clip di avanzamento è compensato in estrazione perché il viaggio è già gestito da Godot. Il colpo subito e il KO di Michele sono orientati verso destra. Il pugno e la beccata usano il fotogramma di contatto misurato a 880 ms dall'inizio dell'attacco.

Il duo è giocabile in locale in Arena 2D contro Mario Postongino e Matteo Iazzetta negli incontri compatibili di Foresta e Città. Una sola barra HP e due sprite. Michele e Bruno si alternano, con Michele al primo attacco e Bruno fermo durante il colpo del compagno. Bruno avanza a scatti e si arresta davanti all'avversario per rendere leggibile la beccata. Il KO rimane nella posizione del duo.

Il pacchetto Web `326e307075c94ef0` ha superato i controlli di integrità per tutti i nove file. Passati 525 test Node, 11 suite Godot, typecheck e build Next. In Chrome a 1280 × 900 e 390 × 844 sono stati provati tre attacchi, Leggera Brezza Amichevole, Compiti da svolgere e il KO, senza eccezioni JavaScript. La prova usa uno store in memoria.

[Catture delle azioni in Arena 2D](review/arena-azioni.png) · [Beccata a 390 px](review/arena-mobile.png) · [Rapporto Chrome](review/arena-web-report.json)
