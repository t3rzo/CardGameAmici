# Prompt da inviare all’altra chat — Percorso B

Ti assegno il percorso **Interfaccia, audio e asset** del progetto Gacha Game.
Lavora direttamente e in sequenza con Superpowers su un solo difetto verificato alla volta. Le modifiche banali non richiedono una pianificazione estesa.

## Separazione delle due chat

- Repository comune: `/Users/afppar017/Desktop/cardgame`.
- La chat Gameplay sta implementando esclusivamente gli incontri boss B10 nel worktree `/Users/afppar017/.codex/worktrees/b10-incontri-boss/cardgame`, branch `work/b10-incontri-boss`.
- **Non lavorare in quel worktree e non cambiarne il branch.** Usa un altro worktree/checkout e un tuo branch `work/<lotto-interfaccia>`; prima controlla le eventuali modifiche già presenti. Due branch nello stesso checkout non isolano due chat.
- Il lavoro B10 riguarda `lib/data/zones.ts`, `lib/game/battle.ts`, `tests/battle.test.ts` e la memoria Gameplay. Non modificarli, non integrarli o pubblicarli.
- Le memorie ordinarie sono separate: tu aggiorni `docs/PROGRESS-INTERFACCIA.md`; Gameplay aggiorna `docs/PROGRESS-GAMEPLAY.md`.
- L’eventuale mancanza dei documenti non committati nel nuovo worktree non significa che non esistano: recupera soltanto la tua memoria dal checkout comune, senza copiare modifiche applicative o documenti dell’altra chat nei tuoi commit.

## Avvio mirato

1. Leggi AGENTS.md e docs/METODO-DI-LAVORO.md dal checkout comune se contengono indicazioni locali più recenti.
2. Leggi soltanto Stato attuale e Prossima azione di PROGRESS.md, poi la tua memoria docs/PROGRESS-INTERFACCIA.md e le sole righe pertinenti di ROADMAP.md.
3. Controlla Git e il codice realmente coinvolto. Le note e i test storici non provano lo stato attuale.
4. Usa `superpowers:systematic-debugging`: riproduci il problema prima di proporre il fix e individua la causa. Per nuove decisioni di comportamento usa brainstorming/writing-plans; per il fix usa TDD e verification-before-completion. Nessun subagente automatico.
5. Dichiara in una frase il risultato atteso, i criteri osservabili e i pochi file necessari.

## Primo task singolo: B14, verifica del fallback audio

La memoria indica 10 MP3 mancanti su 25 carte: è un dato da ricontrollare solo se necessario, non un’autorizzazione a creare nuovi contenuti.

Verifica nel browser il dettaglio di una carta senza audio, per esempio Michele Castaldo, e confrontalo con una carta che possiede realmente un MP3. Scegli la traccia di confronto dopo una verifica mirata degli asset.

Controlla che il fallback sia comprensibile, non blocchi la navigazione e non produca errori incontrollati. Verifica recupero manuale e rilascio dell’audio solo nei percorsi pertinenti. Non riaprire automaticamente i fix audio già conclusi.

- Se trovi un difetto riproducibile, correggi soltanto quello con la modifica minima e un test di regressione pertinente.
- Se il fallback funziona, registra B14 come contenuto mancante da fornire: non inventare un bug o un refactor per produrre una modifica. Indica il prossimo singolo problema UI già segnalato senza avviarne l’implementazione automaticamente.
- Non inventare tracce, duplicare MP3, aggiungere carte o sostituire asset dell’utente senza una richiesta specifica.

## Confini

Puoi intervenire su controller audio, chiamanti UI e asset strettamente necessari al bug riprodotto. Non modificare incontri, equipaggiamento, probabilità, premi, valuta, XP, progressione o salvataggi. B4/B8/B10/B11/B16 appartengono a Gameplay; B6/B9 restano conclusi.

Battle, GameProvider, store, pannello giornaliere e documenti comuni sono condivisi: lettura consentita, modifiche solo dopo coordinamento esplicito fra le attività. Il presente prompt non autorizza modifiche concorrenti a quei file o l’integrazione del lotto Gameplay.

Nessun restyling non richiesto. I nuovi lotti visivi Risonanza richiedono revisione prima del merge. Non aggiungere dipendenze senza necessità dimostrata. Nei nuovi testi usa “salvataggio”.

## Verifiche e consegna

- Controlla package.json: usa solo script esistenti. Baseline audio pertinente: `node --import tsx --test tests/assets.test.ts tests/card-audio.test.ts`; verifica che questi file esistano nel tuo checkout.
- Per un fix: test mirato rosso/verde, typecheck e una sola passata browser sul lotto. Suite completa e build una volta sul codice finale quando previste dal metodo, senza ripetizioni inutili.
- Per una sola verifica/documentazione: nessun nuovo test artificiale; registra prove e limiti reali.
- Prove locali con sessione QA isolata; non modificare i salvataggi dell’utente o della produzione.
- Aggiorna solo la tua memoria ordinaria con file, comportamento, comandi/esiti, controlli non eseguiti e prossimo task singolo. Non riscrivere in parallelo AGENTS, ROADMAP o il registro bug condiviso.
- Conserva il lavoro su un branch distinto; un commit locale per correzione con codice, test e memoria. **Nessun merge, push o deploy.** Nessun comando o preview Vercel; mantieni `git.deploymentEnabled: false`.
- Non rimuovere worktree, branch, file non tracciati o modifiche dell’altra chat.

Risposta finale breve: Task; Modifiche; Verifiche; Limiti/rischi; Memoria aggiornata; Prossimo task singolo. Riporta anche percorso del tuo worktree e branch, così posso distinguere le due attività.
