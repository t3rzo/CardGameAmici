# B6 — Effetto Colpo Critico

Verificato il 2026-10-25, branch `work/audit-b6-colpo-critico`, base main `4fbcfd8`. Fix `9f58582`: merge/push autorizzati esplicitamente dall’utente il 2026-10-25. Integrazione `--no-ff` su main; memoria di autorizzazione nello stesso merge e unico push GitHub. Codice/test invariati rispetto alle verifiche già concluse; esiti SHA/stati remoti nella risposta, senza secondo push documentale.

## Comportamento e confini

I dati esistenti indicano `guaranteedCrit: true`, prossimo attacco e ricarica 4. L’attivazione consuma l’azione, prepara la carica e lascia rispondere il nemico senza danno immediato. Il prossimo attacco base o Furia applica un solo critico con la formula esistente: attacco meno difesa ×0,6, poi ×1,5, arrotondamento finale e minimo 3. Furia mantiene il suo successivo moltiplicatore ×1,5. Un critico naturale non aggiunge un altro bonus.

La carica si consuma dopo il calcolo del danno del giocatore, anche al minimo. Risposta nemica, attesa, fuga fallita e abilità senza danno non la consumano; un nuovo scontro riparte senza carica. Stato solo nella ref del combattimento, mai nel salvataggio. Ricarica4, decrementi dopo risposta nemica/attacco base e rotazione preesistenti invariati. Indicatore e anteprime mostrano il critico garantito; Rapidità e Trappola restano esplicitamente inattive. Nessun valore del catalogo, formato dati, premio o economia modificato.

## Verifiche automatiche

- `node --import tsx --test tests/battle.test.ts tests/combat-presentation.test.ts`: 17/17. I quattro nuovi casi falliscono sul codice precedente; coprono RNG sfavorevole, nessun doppio bonus sul critico naturale, formula/arrotondamento/minimo, preview attiva e stime certe per base/Furia.
- `npm test`: 210/210. Primo avvio impedito dal sandbox sulla pipe locale di tsx prima dei test; esecuzione con permesso riuscita. Nessuna ripetizione della suite dopo il successo.
- `npm run typecheck` e `npm run build`: riusciti, una volta sul codice finale. Dev fermato prima della build e ripristinato su 3103. Warning root Next per lockfile esterno già presente.
- `git diff --check`: superato prima del commit.

## Browser isolato

Componente reale `Battle`, store con storage in memoria, RNG0,1 (nessun critico naturale; fuga fallita) e nemico QA ATK1/HP10000/DEF8/VEL1, fuori repository. Umberto Cesarini usa le sue statistiche reali: ATK93/HP420/DEF90/VEL83. Audio e navigazione neutralizzati; immagine nemica di ripiego nella fixture. Nessun test sul sito pubblico.

| Prova | Risultato osservato |
|---|---|
| Attivazione | HP nemico10000 invariati, carica visibile, stima132–132, ricarica4 |
| Risposta nemica | Carica presente, HP giocatore417, ricarica3 |
| Primo attacco base | 132 danni CRITICO, HP nemico9868, carica rimossa, stima88–132 |
| Secondo attacco base | 88 danni ordinari, HP nemico9780 |
| Nuovo scontro con carica ancora attiva | Nessuna carica, HP420/10000, stima88–132, abilità iniziale ripristinata |
| Tre fughe fallite dopo l’attivazione | Carica conservata, nessun danno al nemico; ricarica fino a0 dopo le risposte |
| Scudo dopo le fughe | Carica conservata e Scudo attivo; successivo attacco132 critico consuma solo la carica |
| Rotazione sintetica Critico→Furia | Stima198–198, Furia198 e carica consumata; successivo attacco base88 |
| Integrità | Zero scritture dello store, JSON in memoria identico |

La rotazione Critico→Furia è applicata soltanto nella fixture per coprire l’interazione; `CARD_SKILLS` reale resta invariato. Fixture/script/log in `/private/tmp/b6-critical-*`, screenshot nell’area visualizzazioni della chat: `colpo-critico-qa.png`. Nessun accesso ai salvataggi reali.

## Seguito

B6 resta aperto per Rapidità e Trappola. Prossimo task singolo Rapidità: verificare e concordare quali azioni raddoppiare e quando risponde il nemico. Nessuna implementazione delle altre abilità in questo lotto. Solo GitHub con autorizzazione ricevuta, blocco globale `git.deploymentEnabled: false` mantenuto; nessun deploy o preview Vercel.
