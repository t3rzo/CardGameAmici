# Progresso — Interfaccia, audio e asset

## Responsabilità
**Percorso B — chat dedicata a interfaccia e audio (che ha eseguito questa suddivisione).** Ambito: difetti verificabili di interfaccia, accessibilità, audio e collegamenti agli asset; un solo problema alla volta, senza nuove regole di gioco o restyling non approvato.
Gameplay/economia/progressione (B4/B8/B10/B11/B16) restano nell’altra strada (memoria Gameplay nel checkout comune, non copiata in questo worktree). B16 è un caso XP, quindi escluso da questa strada. B6/B9 restano conclusi.

## Stato attuale
- **B14: verifica fallback conclusa il 2026-10-25, nessun difetto riprodotto nel perimetro.** Restano contenuti mancanti da fornire (10 MP3 su25 carte nella ricognizione precedente); non creati, duplicati o sostituiti asset.
- Mancano: Antonio Marino, Antonio e Bruno, Marco e Stepan, Marco e Bruno, Marco Manna, Michele Castaldo, Michele e Antonio, Michele e Bruno, Michele e Ugo, Stepan e Cesarini.
- Worktree dedicato: `/Users/afppar017/.codex/worktrees/b14-fallback-audio/cardgame`, branch `work/b14-fallback-audio`, base `c713fc6`. Gameplay e checkout comune non modificati; recuperata soltanto questa memoria. Dipendenze già installate riusate tramite link node_modules ignorato, nessuna installazione o modifica al lockfile.
- File verificati: `components/Gallery.tsx`, `components/CardDetail.tsx`, `lib/card-audio.ts`, `lib/assets.ts`; confronto fra Michele Castaldo (MP3 assente) e Il Trio Tarallo (file reale, nome esatto confermato da tests/assets.test.ts).
- Browser: Michele mostra «Audio non disponibile per questa carta. Puoi riprovare.»; Riprova usa lo stesso elemento e gestisce ancora il404. Il link reale Tutti gli Amici resta operativo; all’uscita audio in pausa, src rimosso e tutti i4 listener del controller rilasciati.
- Browser: Il Trio Tarallo riproduce il vero MP3; pausa/ripresa e riascolto funzionano, uscita con rilascio completo. Un primo controllo di ripresa ha raggiunto la fine della traccia a45,66s: non era un errore; la prova dal principio ha confermato la ripresa. Zero errori JavaScript/rejection non gestiti rilevati, zero scritture e JSON del salvataggio QA invariato.
- Comando eseguito in questo worktree: `node --import tsx --test tests/assets.test.ts tests/card-audio.test.ts` → **17/17 PASS**, log `/private/tmp/b14-baseline.log`. Browser con Gallery/CardDetail/controller e HTMLAudioElement reali; provider con store in memoria, router/Link/immagini Next adattati soltanto nella fixture. Non è E2E Next e non certifica tutti i browser o tutte le policy autoplay.
- Evidenze locali: `/private/tmp/b14-browser-evidence.json`, `/private/tmp/b14-audio-mancante.png`, `/private/tmp/b14-server.log`; fixture `/private/tmp/b14-build.cjs` e `/private/tmp/b14-serve.py`. Temporanei fuori repository, nessun salvataggio reale usato. Errore di sintassi iniziale nel solo mock Link della fixture corretto prima della prova, nessuna modifica applicativa.
- Solo memoria aggiornata: nessun fix, nessun test artificiale, nessun typecheck/build/suite completa ripetuti perché il codice è invariato. Nessun merge/push/deploy; Vercel mantiene git.deploymentEnabled=false. Non riaperti B6/B9 né fix audio precedenti; documenti comuni e Gameplay preservati.

## Prossima azione
B14 resta contenuto audio da fornire, non un bug del controller nei percorsi provati. Nessun altro bug UI aperto confermato nel registro letto; B12/B17 risultano già superati e non vengono riaperti. Prossimo singolo tema UI già segnalato: **layout responsive/mobile** (ROADMAP.md, Fase5), verifica mirata di leggibilità e navigazione del dettaglio su viewport mobile, senza assumere un difetto o iniziarne ora l’implementazione.

## Confini e metodo
- Prima di modificare codice: checkout/worktree separato e branch work/<lotto>; non cambiare il branch del checkout usato dall’altra chat.
- File candidato da verificare, non ancora da modificare: lib/card-audio.ts e relativi chiamanti UI. Il catalogo carte e i sistemi incontri/equipaggiamento/premi/store restano nell’altra strada.
- Se un componente è necessario a entrambe le strade, verifiche in lettura ammesse; modifiche coordinate una strada alla volta. Nessun lavoro simultaneo su Battle, GameProvider, store o pannello giornaliere.
- Aggiornare solo questo file per gli avanzamenti ordinari. PROGRESS.md è indice/storico comune; AGENTS/ROADMAP/BUG-RILEVATI non si riscrivono in parallelo.
- Superpowers: systematic-debugging prima dei fix, TDD e verification-before-completion per implementazione e prove; brainstorming/writing-plans se nasce una decisione di comportamento. Nessun subagente automatico.
- Successo del prossimo lotto: problema riprodotto o motivatamente non confermato, modifica minima se necessaria, controlli proporzionati e salvataggi intatti. Nuovi lotti visivi richiedono revisione dell’utente; nessun Vercel.
