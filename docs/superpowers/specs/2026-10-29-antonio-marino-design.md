# Antonio Marino — specifica approvata

Implementazione completa autorizzata dopo intervista grill-me. Solo Antonio singolo, nessuna eredità ai duo, nessuna modifica a salvataggi, skill attive o altre carte.

## Regole
- Popolano di Casoria: solo abilità offensive valide. La prima usa subito ATK+15%, la seconda subito+30% e azzera il ciclo; la terza riparte+15%. Normali/cure/supporto/riflessi non consumano il ciclo. Bonus su ATK di inizio scontro con equipaggiamento, prima di difesa/critico/Furia, decimali conservati e danno arrotondato come ora.
- Rinforzi canini: una volta per scontro, dopo tutti i danni di un'azione che danneggia Antonio, HP*100 < massimo*30, con entrambi vivi. Nessuna cura/resurrezione. Sequenza3s sospende combattimento senza azioni, turni o ricariche extra.
- Dopo la sequenza ATK+30%, foto fornita e aura rossa per i prossimi due turni di Antonio, anche se curato sopra soglia. Il primo turno concede due azioni, mai più di due se già presente Rapidità. Ultima azione del secondo turno: bonus/foto/aura terminano prima della risposta nemica. Il ciclo Popolano resta indipendente; cumulo additivo+45/+60 per skill, normali+30.
- Primo colpo diretto normale o offensivo durante i Rinforzi applica sanguinamento una volta. Nessun rinnovo; se nessun colpo nei due turni, carica persa. Nemico ATK-10% non cumulativo per tre suoi turni. Dopo ogni attacco perde floor(min(HP massimi*5/100,15)) HP diretti: niente difesa/Scudo, critico o riflesso; non conta come abilità.
- Ordine: attacco nemico, riflessi, sanguinamento, esito (doppio KO=sconfitta), eventuali Rinforzi se entrambi vivi. Dopo tick del terzo turno il nemico recupera ATK normale. Il sanguinamento sopravvive al ritorno della foto normale.
- HUD: prossima skill+15/+30, Rinforzi Disponibili/2turni/1turno/Consumati e sanguinamento da applicare; sul nemico durata, ATK-10% e tick previsto. Regole complete Effetto/Condizioni/Limiti nel pannello condiviso banner/collezione.
- Vittoria/sconfitta/fuga ripristinano foto e statistiche; nuovo incontro ricrea ogni stato. Suono canino originale all'attivazione, volume/mute/stop rispettati, nessuna dipendenza runtime ElevenLabs. Movimento ridotto mantiene feedback statico.

## Approccio e scelte esecutive
Helper puri dedicati per statistiche, ciclo, apertura/chiusura turni e tick. Battle orchestra timer/animazione con il sistema esistente. Un componente dedicato alla presentazione canina e il pannello condiviso evitano duplicazioni; nessun motore generico o riscrittura del combattimento.
Se l'attivazione avviene nel mezzo di un turno già iniziato, quel turno non consuma uno dei due turni successivi; Rapidità passiva si prepara per il successivo inizio turno. Questa scelta applica la durata approvata di due turni successivi senza sottrarre azioni residue.
