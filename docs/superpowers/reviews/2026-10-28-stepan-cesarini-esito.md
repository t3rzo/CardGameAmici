# Stepan e Cesarini — esito locale

Implementazione autorizzata in chat dopo la definizione completa delle regole. Ramo work/stepan-cesarini-passive, base89b2969; indice Graphify sulla stessa base. Grafica approvata2026-10-29 e merge/push/deploy completo autorizzati; esiti remoti da verificare nel rilascio successivo.

## Risultato
Helper dedicati con stato esclusivo dello scontro; collegamento ad attacco, Furia, risposta nemica, esiti e stime. Rimpatriata20% sotto50% una volta, dopo tutti i danni e con entrambi vivi; Combinazione+30% su primi tre colpi e autodanno15% degli HP effettivi. Doppio KO=sconfitta. Cure e supporto non contano; nessuna reazione a catena dall'autodanno.

HUD con progressi0/3…3/3, Disponibile/Usata e Conclusa; indicatori a tutta larghezza, due colonne desktop e una su mobile, font16px. Popup confusione distinto dal recupero, cronaca degli eventi. Stesso pannello Effetto/Condizioni/Limiti nella scheda dal banner e dalla collezione. Nessuna migrazione o modifica al salvataggio, economia, equipaggiamento, skill attive, audio o tema.

## Verifiche effettive
- RED prima degli helper e delle descrizioni; RED dell'indicatore live prima della presentazione. Log /private/tmp/stepan-red.log e stepan-ui-red.log.
- node --import tsx --test tests/stepan-cesarini-passives.test.ts tests/character-passives.test.ts tests/michele-passives.test.ts tests/michele-bruno-passives.test.ts:37/37 PASS.
- npm test:360/360 PASS, log /private/tmp/stepan-suite.log.
- npm run typecheck -- --incremental false:PASS; npm run build:PASS (warning preesistente sui lockfile esterni), log stepan-typecheck-final.log e stepan-build.log in /private/tmp.
- Impeccable detect dei tre target UI:[]; diff --check PASS. Revisione indipendente:nessun rilievo.
- Browser in-app, componenti reali e store interamente in memoria,127.0.0.1:3136. Esempio approvato60→41→61HP, nemico200→70, contatore1/3 e Rimpatriata usata; zero scritture durante le prove non terminali.
- Furia infligge46 e conta1; attacco31 conta2; Scudo lascia2; terzo31 conta3; quarto24 senza autodanno. Stato Conclusa, stima aggiornata.
- Doppio KO19HP contro130HP con colpo base100:0/0 e dialogo Sconfitto, nessuna cura o vittoria. Nuovo incontro:100HP,0/3, Rimpatriata disponibile.
- Rapidità non conta, poi i suoi due colpi contano1 e2, prima azione lascia1azione; Rigenerazione cura senza avanzare il contatore o causare autodanno.
- Collezione→carta e Banner→Controlla rate personaggi→Stepan:testo del pannello identico, due passive sempre visibili, font16px, zero scritture.
- Desktop1280 e mobile320:nessun overflow; feedback movimento ridotto verificato con controllo QA che applica le regole CSS ridotte:animationName none sia sul bordo sia sui popup; stato finale61HP invariato.
- Screenshot /private/tmp/stepan-combat-mobile.png, stepan-combat-desktop.png, stepan-detail-mobile.png, stepan-detail-desktop.png.

## Limiti e seguito
La fixture controlla statistiche e abilità per riprodurre i casi; non è una simulazione di bilanciamento né una prova su Safari fisico/iPhone. L'audio carta non viene servito dalla fixture preesistente: nessuna conclusione sull'audio online. La precedente segnalazione degli SFX muti su Safari resta separata e aperta; non è corretta da questo lotto. Revisione visiva del nuovo HUD approvata2026-10-29; dopo il rilascio, primo personaggio non comune da scegliere con l'utente. Deploy automatici disabilitati.
