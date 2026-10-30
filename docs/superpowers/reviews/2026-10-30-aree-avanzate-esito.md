# Aree avanzate e prova — esito30 ottobre2026

Base cb33c9b, ramo work/aree-avanzate-boss. Due richieste esplicite: nuove aree con boss e foto approvate; combattimento di prova100000HP con opzione nel gioco.

| Zona | Livello minimo | NormaliHP | BossHP | ATK/DEF/SPD boss |
|---|---|---|---|---|
| Lungomare del Parthenopeo |12|800/1200|Stepan Il Parthenopeo2500|100/45/82|
| Trono dell’Ammiraglio |16|1800/2400|Pinguino (Posa Akainu)5000|105/55/88|
| Combattimento di prova |1|Avversario unico100000|Nessuno|80/30/40|

Tre aree iniziali intatte. Nuove aree con boss al5% e politica premi della Torre riutilizzata: nessun nuovo aumento della valuta o dei drop. Foto originali copiate byte per byte e controllate con SHA256. Normali più resistenti tramite ENEMY_ZONE_STATS, senza modificare il catalogo delle carte o le passive.

Prova separata dalla progressione (TRAINING_ZONE/BATTLE_ZONES); stesse regole del motore, sole carte possedute, cambio carta senza uscire. Termina la prova e Ricomincia la prova; niente premio, penalità o giornaliere in qualsiasi esito. applyBattleOutcome esce prima di estrazioni e mutazioni dello store. Esiti normali conservati e testati con lo store reale.

## Prove
- Baseline24test PASS; nuove aree8test RED prima dei cataloghi, poi GREEN. Prova5test RED prima dell’implementazione, poi GREEN.
- `npm test`:447/447 PASS. `npm run typecheck -- --incremental false`:PASS. `npm run build`:PASS (include controllo tipi sul markup finale).
- Mutazioni deliberate2500→2499 e rimozione guardia prova: entrambe rilevate dai test, poi originali ripristinati e controlli mirati GREEN.
- Detector Impeccable su Battle.tsx:nessuna segnalazione; git diff --check PASS. Revisione indipendente:nessun problema importante,37test mirati PASS.
-40.000 duelli offline con helper reali Ugo, equipaggiamento e abilità, senza uso di Ultima: con set massimo53,2% vittorie contro Stepan e20,9% contro Pinguino; senza oggetti8,1%/0,7%. Vittorie con22,21/35,99azioni medie e nessun timeout. Limite: policy automatica e sola carta Ugo con passive simulate, non garanzia di percentuali nel gioco o analisi delle altre passive.
- Browser IAB1280/320px: foto entrambe caricate; HP2500/5000/100000; nessun overflow; prova daLv1 con aree avanzate disabilitate. Cambio Ugo→Bruno preserva zona e ripristina100000HP; attacco reale porta a99939; Termina/riavvio funzionano. Esiti controllati vittoria/sconfitta nel componente reale: zero scritture eXP250/Fragment100/giornaliere0/0/0/0 invariati. Console senza errori.
- Fixture temporanea /private/tmp/qa-advanced-training.cjs: provider con store reale solo in memoria, router adattato e controlli test; nessuna API QA aggiunta al repository. Schermate /private/tmp/aree-{training,pinguino,stepan}-*.png; log /private/tmp/aree-full-tests.log e aree-build.log.

## Limiti e consegna
Nessun salvataggio reale o telefono fisico usato. Warning Next di lockfile esterno preesistente; build riuscita. Checkout Desktop dirty e file degli altri lotti preservati. Nessun merge,push o deploy. Conservare ramo/worktree per revisione visiva e prova di gioco prima dell’integrazione.
