# B4 — implementazione verificata, 2026-10-26

Nel dettaglio carta il selettore offre solo oggetti posseduti con copie possedute/disponibili. Le assegnazioni incoerenti, anche di carte/oggetti rimossi, sono visibili come Da regolarizzare e rimovibili esplicitamente. Nessuna copia aggiunta o persa da equipaggia/rimuovi; nessuna sanatoria al caricamento. Guardie anche su updateSave, rifiuto atomico e messaggi coerenti nel dialogo.

## Prove
- Due regressioni del percorso generico falliscono prima del fix: assenza di possesso e seconda assegnazione con una copia.
- Test mirati equipment-ownership/state/store/save/migrate96/96. Rimozione temporanea di guardia e persistenza obbligatoria produce i fallimenti attesi; file ripristinati e test verdi.
- Rilascio dal main remoto cba0ecf: npm test238/238, npm run typecheck e npm run build PASS. Warning Next preesistente sul lockfile esterno.
- Browser CardDetail/store reali con storage in memoria: due copie assegnate ad A/B, rimozione libera prenotazione senza inventario extra; riconferma e doppio clic una sola scrittura. Inventario vuoto senza catalogo gratuito.
- Sovrannumero: entrambi pendenti senza precedenza, zero scritture al mount; riferimenti sconosciuti rimossi soltanto al clic. Rimozione di una delle due assegnazioni regolarizza la restante senza copie gratuite; carta non posseduta non equipaggiabile ma riferimenti rimovibili; XP preserva il resto.
- Quota e conflitto: errore nel dialogo, nessun successo o modifica all'equipaggiamento. Readonly e callback obsoleto coperti dai test. Tastiera/Tab/Escape verificati.
- Prove temporanee: /private/tmp/b4-browser-evidence.json, /private/tmp/b4-equipment-copies.png; fixture b4-qa esterna. Audio/router neutralizzati solo nella fixture, non una nuova verifica del controller audio. Errori iniziali della fixture (cleanup mock e selettori ambigui) risolti senza modifiche all'app.

## Ambito e revisione
Autorevisione separata del diff e dei cinque Review Focus: nessun rilievo critico/importante noto; nessuna revisione indipendente dichiarata, metodo diretto senza subagenti automatici.

Il messaggio nel modale rende visibile il rifiuto quando il resto della pagina è inerte. Il rilascio parte dal main corrente e conserva gli aggiornamenti audio; B10 locale cf53bc4 non incluso, rispettando il precedente vincolo senza pubblicazione. Nessun cambio a schema, valuta, bonus, ritrovamenti o boss. B4/carte gratuite resta separato.

## Pubblicazione e recupero
GitHub/Vercel autorizzati dopo implementazione verificata. Commit preparato per PR con merge commit in main e deploy manuale del progetto gachamico esistente, git.deploymentEnabled:false conservato. Successo remoto da controllare dopo push/merge/deploy e riportare nella risposta, senza secondo push documentale. Recupero con revert del solo commit B4; nessuna cancellazione di salvataggi o chiavi legacy.
