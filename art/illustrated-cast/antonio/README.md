# Antonio Marino · Arena 2D

Base illustrata approvata e sorgenti Seedance 2.5 a 720p in modalità normale, solo Unlimited. Le prove di movimento a 480p precedono questo lotto.

| Sorgente | Generazione Higgsfield | Uso |
| --- | --- | --- |
| [Base illustrata](sources/antonio-master-cast.png) | `3c2e1830-962f-441b-85ff-d7e60490c79c` | Volto, abiti e tratto del cast |
| [Idle](sources/antonio-idle-720p.mp4) | `7205fd13-bffc-47cb-941a-fbefd6a6cee3` | Respiro, lieve movimento delle spalle e un solo controllo del telefono |
| [Scatto e pugno](sources/antonio-idle-pugno-720p.mp4) | `e26e76aa-02d6-4444-a988-b13aab388e86` | Posa neutra di riferimento, scatto, pugno e rientro |
| [Rinforzi](sources/antonio-rinforzi-720p.mp4) | `19b669c1-8e7f-4777-b178-babfc0efbd8c` | Ingresso del cane, smorfia e pose a riposo |
| [Scatto del cane](sources/antonio-scatto-cane-720p.mp4) | `71454636-af0f-4d18-ae74-187625c32b1c` | Affondo e morso |
| [Colpo subito e KO](sources/antonio-colpo-ko-720p.mp4) | `1cc5fca7-ee36-45aa-97cf-81bb31fab338` | Un rinculo con recupero e una caduta sulle ginocchia con posa finale |

L'[estrattore](../../../tools/godot/extract_antonio_frames.py) usa tela 320 × 320, radice comune e scala fissa. Il [manifest](../../../godot/assets/illustrated-cast/antonio.json) identifica i fotogrammi di contatto del pugno e del morso e l’appoggio del cane nella posa seduta.

Il rinculo si sincronizza con l’evento di impatto del combattimento. Il KO dura 1,5 secondi e mantiene la posa finale a terra. L’idle dura 8 secondi a 9 fps. Antonio muove spalle, sguardo e mani mentre aspetta. Estrae il telefono una volta, lo guarda per circa due secondi e lo ripone prima di tornare alla posa iniziale.

Antonio è giocabile contro Mario Postongino e Matteo Iazzetta negli incontri compatibili di Foresta e Città. Sotto il 40% degli HP, il resolver attiva la sequenza una volta per scontro, dopo l’impatto che l’ha innescata. Durante i Rinforzi il cane sostituisce visivamente il pugno e il gioco risolve un solo attacco per azione. Il cane scompare al termine della passiva e dell’ultimo morso.
