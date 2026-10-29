# Ugo e Cesarini — esito locale 2026-10-29

## Ambito e autorizzazione
Riepilogo completo approvato dall’utente in chat; autorizzati piano tecnico e implementazione integrale di regole, HUD, VFX e audio. Ramo `work/ugo-cesarini-passive`, base main `2d4ac4f`, worktree esistente riutilizzato. Implementazione verificata localmente; successivamente l’utente ha approvato grafica/audio e autorizzato merge main, push GitHub e deploy completo Vercel. [Manifesto del rilascio](2026-10-29-ugo-rilascio-completo.md).

## Implementazione
- `lib/game/ugo-cesarini-passives.ts`: stato esclusivo per incontro, cinque sistemi (Fortuna, Volontà, dado, dominio/slot/jackpot/riposo, Ultima). Funzioni pure con RNG iniettato; nessuno schema di salvataggio nuovo.
- `lib/battle-timeline.ts` e `Battle.tsx`: unica apertura del turno, una sola estrazione prima del primo attacco, continuazioni dopo pause, interruzione su esito, clock sospeso a pagina nascosta. Due abilità attive conservate.
- `UgoPassivesHUD`, pannello condiviso e dati: requisiti/costo HP precisi, carica/fase/turni, statistiche, regole complete nel banner e nella collezione, testo16px.
- `UgoFeverCanvas`, `ugo-fx`, CSS e font OFL Black Ops One: dado/moneta prospettici, popup e particelle pooled, cinematiche estese al viewport, arena persistente e movimento ridotto. RNG cosmetico separato.
- `ugo-audio`: contesto dedicato condiviso da BGM, nuovi effetti e quattro suoni di combattimento preesistenti. Pausa/ripresa serializzata, volume/mute, code e ducking con inviluppi sovrapposti. Nessuna dipendenza runtime aggiunta.

## Asset originali
18 SFX e due loop strumentali originali, in `public/audio/ugo`, circa1,34MB; provenienza e misure in `provenance.json`. Il comando ufficiale Music ha risposto402 `paid_plan_required`; nessun upgrade o cambio account. I due loop sono stati creati dall’endpoint ufficiale ElevenLabs Sound Effects v2 in modalità loop. Durata25,6s, tempo stimato da autocorrelazione149,998/149,993BPM, coerente con150BPM. Nessuna registrazione del tema citato è stata copiata. Segreti mai stampati, inclusi nei sorgenti o negli asset.

## Verifiche
- Suite completa finale: `node --import tsx --test --test-concurrency=4 tests/*.test.ts` → **428/428 PASS**. Anche `npm test` era passato427/427 prima dell’ultima regressione di performance; la suite finale include tutti i file.
- `npm run typecheck -- --incremental false`, `npm run build`, `git diff --check`: **PASS**.
- Impeccable sui quattro nuovi target UI: **[]**, nessun rilievo meccanico.
- 51 test specifici nuovi:22 regole,2 clock,3 presentazione,17 audio,7 VFX. Le regressioni esistenti degli altri personaggi sono incluse nella suite.
- Raffinamento performance: Canvas fermo negli stati inattivi, risveglio anche con array eventi riutilizzato; osservati contatori RAF/clear invariati dopo scadenza e riavvio su nuovo evento. Le cinematiche rimangono nel viewport anche con arena fuori schermo. Revisione finale senza rilievi importanti residui.
- RED→GREEN: regole, clock, HUD, VFX e mixer. Regressioni per ducking sovrapposto, sorgenti comuni congelate e ripetuti fade senza salti di volume.
- Revisione indipendente: nessun difetto meccanico residuo. Rilevati e corretti il routing dei suoni comuni durante visibilità e lo sblocco audio della prima fuga fallita.
- Fuga RED→GREEN nel browser: prima24buffer decodificati ma nessuna sorgente avviata; dopo fix stessa fuga fallita HP76/Luck0 e sorgente hit.5s avviata. Prova `/private/tmp/ugo-flee-green.json`.
- Browser reale IAB, fixture solo in memoria: supporto non lancia dado; apertura6 con raddoppio+80ATK/+50DEF/Luck40 e cura50→70 prima attacco; sospensione conservata oltre la durata della scena, poi ripresa senza consumo aggiuntivo di azioni/CD/turni.
- Slot777: pausa3s+celebrazione2s, nessuna azione extra, cura al massimo, fase2turni. Critico in jackpot: ATK accumulato+12 e cura10; risposta29HP→REGEN26, finale57HP nell’esempio verificato.
- Testa60HP→costo40→cura80→100HP; countdown2/1 e sconfitta all’inizio turno3. Testa40HP: costo letale, nessun jackpot o cura. Croce: HP60 invariati, Fortuna60→20, DEF−15, uso esaurito. Nuovo incontro ripristina tutti i campi.
- Rapidità: due azioni stesso turno2, unico6, Fortuna0→23→26, carica resta1/2; danni36 e37 mostrano il nuovo accumulo sulla seconda azione. Nessun secondo guadagno Fortuna20 dal dado.
- Banner→rate→Ugo e collezione→Ugo: testo passive identico, cinque sezioni, font16px; nessun overflow a320/1280px. Nessuna pull reale. Dati persistenti dell’utente non utilizzati.
- Screenshot: `/private/tmp/ugo-domain-final.png`, `/private/tmp/ugo-passives-desktop.png`, `/private/tmp/ugo-coin-mobile.png`, `/private/tmp/ugo-detail-mobile.png`.

## Limiti verificati
L’ascolto fisico su Safari/iPhone rimane da approvare: non dichiarato risolto il vecchio problema globale SFX Safari degli altri personaggi. Qui verificati decodifica/avvio24buffer in IAB e comportamento WebAudio mediante17test dedicati. Performance su hardware mobile reale non ancora misurata; evitare promesse di assenza assoluta di GC. Alcune prove interattive successive sono state lasciate alle schede demo già utilizzate dall’utente; nessun reset di salvataggi reali.

## Prossimo passo
Approvazione grafica e sonora acquisita: integrazione e pubblicazione completa autorizzate; esiti remoti nel rapporto di rilascio e nella risposta dopo le verifiche.
