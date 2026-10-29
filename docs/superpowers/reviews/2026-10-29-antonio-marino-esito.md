# Antonio Marino — esito locale

## Perimetro
Ramo work/antonio-marino-passive, base main2af82f4. Implementazione completa autorizzata in chat dopo intervista. Popolano di Casoria immediato+15/+30 sulle sole skill offensive; Rinforzi una volta sotto30%, ATK+30%/due turni propri e Rapidità nel primo, cumulo additivo45/60. Primo colpo applica sanguinamento3turni nemici, ATK-10%, tick5%massimo15HP dopo attacco/riflessi, prima esito; doppio KO=sconfitta. Stato solo per scontro, nessuna modifica ai salvataggi o alle altre carte.
Foto fornita convertita in JPEG qualità84 senza modifiche al contenuto; aura rossa procedurale basata sul ki esistente, variante gold predefinita invariata. Sequenza3s con pausa reale, suono canino originale e ritorno normale alla fine del secondo turno. HUD e schede condivise banner/collezione con font16px.

## Verifiche eseguite
- RED→GREEN helper e presentazione:31test mirati con node --import tsx --test tests/antonio-passives.test.ts tests/antonio-presentation.test.ts tests/character-passives.test.ts tests/michele-presentation.test.ts.
- npm test:377/377 PASS (/private/tmp/antonio-suite.log); npm run typecheck -- --incremental false:PASS; npm run build:PASS, warning Next lockfile esterno già presente. git diff --check PASS. Impeccable detect sui5target UI:[] (/private/tmp/antonio-impeccable.json).
- Revisione indipendente statica di helper/orchestrazione:nessun bug meccanico. Il parent ha verificato timer e sequenze in browser con i componenti reali, fixture127.0.0.1:3137 e store in memoria.
- Popolano: prima Furia42danni, normali24 e Scudo non avanzano; seconda Furia49danni e ciclo reset. Ricariche rispettate. Furia nei Rinforzi55danni, primo colpo applica sangue senza rinnovo.
- Soglia esatta:44HP→30 dopo14danni, nessuna attivazione. Altro colpo→16, carica poi attiva. Caso40→26: durante3s input disabilitato, durata2 e cooldown invariati, al termine2azioni. Fotografia corretta e aura attiva.
- Due Rapidità simultanee (abilità attiva pending e passiva): prima/dopo sequenza cooldown4 invariato e solo2azioni. Prima azione conserva2turni e lascia1azione; fine prima porta1turno; ultima azione seconda porta0/spent e foto normale prima della risposta nemica.
- Cura durante prima azione:26→46HP, Rinforzi restano attivi2turni, ciclo Popolano invariato e sangue ancora da applicare.
- Sanguinamento: tre tick15HP, ATK ridotto e poi ripristinato, indicatore rimosso dopo il terzo. Continua con forma spent. Doppio KO da sangue:player-81/enemy-5, solo dialogo Sconfitto e nessuna trasformazione; nuovo incontro100HP, ciclo0 e Rinforzi ready.
- Movimento ridotto mediante controllo QA che applica le regole CSS e matchMedia ridotti:canvas still, animationName none, timer3s e2azioni invariati. Audio silenziato: nessuna nuova sorgente canina, trasformazione completata regolarmente.
- Audio nel browser:decode campione3s, sorgente canina avviata all'attivazione; volume/mute/stop del sistema combattimento conservati. PCM decodificato:peak−0,163dBFS, RMS−12,108dBFS,0campioni tagliati. Nessuna chiamata remota nel gioco.
- Scheda da Collezione e Banner→Controlla rate personaggi→Antonio:copie testuali identiche,2passive, Effetto/Condizioni/Limiti sempre visibili. Desktop1280 e mobile320:scrollWidth uguale al viewport, font16px. Zero scritture nelle consultazioni e negli scontri non terminali; i premi degli esiti solo nella fixture in memoria.
- Regressione Michele: Fondatore1HP→SSJ3 dopo5s→64HP, contatore conservato, canvas gold e nessun canvas canino; zero errori console.

## Asset e provenienza
Foto:allegato codex-clipboard-05c44fa4-12b3-4d83-8f50-58f8de5fe45e.png fornito dall'utente; public/images/antonio-rinforzi.jpg584KB. Audio:skill sound-effects, ElevenLabs eleven_text_to_sound_v2, durata3s,prompt_influence0.65, singolo abbaio deciso con breve coda cinematica, senza voce/musica; public/audio/antonio-rinforzi.mp348KB. Credenziale letta dalla configurazione ignorata, mai inserita nel codice o negli artefatti pubblici. Prompt/log generazione in /private/tmp/antonio-sound-request.json e antonio-sound-generation.log.
Screenshot locali:/private/tmp/antonio-intro-desktop.png, antonio-intro-mobile.png, antonio-combat-mobile.png, antonio-combat-desktop.png, antonio-detail-mobile.png, antonio-detail-desktop.png.

## Limiti e seguito
Grafica e audio approvati2026-10-29; merge/push/deploy completo autorizzati. Esiti remoti da verificare nel rilascio, senza secondo push di sole note. Le abilità attive di Antonio rimangono due casuali:Popolano può essere usata quando la selezione include una offensiva; nessuna Furia fissa aggiunta senza approvazione. Fixture con statistiche/skill controllate, non simulazione del bilanciamento. Safari fisico/iPhone non verificati; la precedente segnalazione SFX Safari rimane aperta e non è dichiarata risolta dal solo campione MP3. L'audio canzone della carta non è servito dalla fixture, come nei lotti precedenti. Nessun test sul salvataggio reale.
