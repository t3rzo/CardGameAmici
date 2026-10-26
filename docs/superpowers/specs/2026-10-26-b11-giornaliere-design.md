# B11 — Missioni giornaliere operative

Stato: approvata dall’utente il 2026-10-26: «Sì, procedi così».

## Causa verificata
I pannelli leggono la chiave legacy dailyTasks con date toDateString; il salvataggio canonico usa date ISO. Nessun evento aggiorna gli obiettivi. Riproduzione in memoria: tre summon riuscite, dailyTasks vuoto e nessuna notifica.

## Risultato e approccio
Unica sorgente nello store canonico, condivisa dai pannelli Risonanza e legacy; mantenere due chiavi separate è escluso perché impedisce coerenza e riscossioni atomiche. Progressi aggiuntivi retrocompatibili, dailyTasks[giorno][id]=true conserva il significato di premio già riscosso. Nessuna cancellazione di dati o chiavi legacy, nessun recupero retroattivo di eventi mai registrati.

Obiettivi e premi attuali invariati: una vittoria50, tre vittorie120, tre evocazioni80, cinque carte100 Fragment. Regole approvate: giorno Europe/Rome, carte estratte incluse duplicate, ×10 conta dieci evocazioni/carte. La dipendenza fra una e tre vittorie richiede completamento, non riscossione intermedia.

## Comportamento e sicurezza
Contare solo azioni riuscite. Notifica unica al completamento, raggruppata per obiettivi simultanei; indicatore sul pulsante giornaliere finché ci sono premi disponibili. Mostrare progresso e Riscuoti, disabilitato finché incompleto/già riscosso. Premio e flag nella stessa scrittura riuscita; errore, conflitto, doppio clic, ID sconosciuto o giorno scaduto non assegnano premi. Aggiornare il giorno anche mantenendo la pagina aperta. Stile attuale e comandi accessibili da tastiera/tocco.

## File necessari
lib/data/tasks.ts; nuovo lib/game/daily-tasks.ts; lib/game/store.ts; lib/save.ts; components/GameProvider.tsx; components/Battle.tsx; components/redesign/RisonanzaPanels.tsx; components/redesign/panels.css; components/Shell.tsx; nuovo tests/daily-tasks.test.ts; docs/PROGRESS-GAMEPLAY.md. Eventuali stili/test rendering solo se necessari.

## Accettazione
Regressioni RED prima del fix; soglie/notifica; riscossione unica, riavvio/import; errore storage/conflitto senza premio; mezzanotte italiana/ora legale; browser desktop/mobile senza overflow. Fixture solo in memoria, nessun salvataggio reale modificato. Typecheck e verifiche proporzionate, diff limitato. Nessun deploy Vercel o pubblicazione implicita del nuovo lotto.
