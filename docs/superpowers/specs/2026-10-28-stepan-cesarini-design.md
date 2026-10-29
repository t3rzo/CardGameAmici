# Stepan e Cesarini — design approvato

Approvazione esplicita in chat: implementare entrambe le passive, effetti, indicatori e descrizioni condivise. Nessun cambio a salvataggi, skill attive, economia o altri personaggi.

- **Rimpatriata:** alla fine di ogni azione che ha causato danno al duo, dopo tutti i danni diretti/riflessi/autodanno, se entrambi sono vivi e HP × 2 < HP massimi, cura floor(HP massimi × 20/100), senza superare il massimo. Una sola volta per scontro, nessuna resurrezione; fine scontro ha precedenza. Gli HP massimi includono l'equipaggiamento.
- **Combinazione inaspettata:** primi tre attacchi normali o di abilità offensive, anche non consecutivi: floor(danno finale × 130/100), dopo Furia e critici. Poi autodanno floor(HP effettivamente sottratti al nemico × 15/100), incluso il colpo decisivo. Non ridotto da Scudo/difesa, niente critici, riflessi o attacchi aggiuntivi. Danno al nemico → autodanno → esito (doppio KO = sconfitta) → eventuale Rimpatriata.
- Cure, potenziamenti e danni riflessi non contano come attacchi; terzo colpo ancora potenziato, quarto normale; poi sia bonus sia confusione terminano. Contatore 0/3 e Rimpatriata disponibile a ogni nuovo scontro; nessuno stato persistente.
- HUD: contatore 0/3…3/3 e +30% danni / 15% autodanno, poi Conclusa; Rimpatriata Disponibile/Usata, popup e cronaca del recupero. Pannello Effetto/Condizioni/Limiti già condiviso tra banner e collezione. Rispettare font e colori esistenti e movimento ridotto; nessuna azione/turno/ricarica extra.

## Approccio
Estensione locale del sistema esistente: helper puri dedicati, stato nello scontro, pannello condiviso. Nessun motore generico delle passive o duplicazione delle schede: entrambi aumenterebbero il perimetro senza vantaggi per questo duo. Esecuzione nativa richiesta con «Procedi con l’implementazione completa»; nessuna nuova approvazione del piano necessaria.
