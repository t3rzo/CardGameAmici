# B6 — Effetto Scudo

Verificato il 2026-10-25, branch `work/audit-b6-scudo`, base main `1e9a540`.

## Regola e confini

I dati esistenti prevedono difesa +30%, durata 2 e ricarica 4. L’attivazione consuma l’azione come prima e protegge dalle due risposte nemiche successive, inclusa quella immediata. La difesa è moltiplicata per 1,3 prima del normale calcolo di danno/critico; nessun arrotondamento anticipato. Anche un colpo ridotto al minimo 3 consuma una risposta protetta. Dopo la seconda risposta torna la difesa base.

Ricarica 4 e rotazione delle abilità restano nel percorso precedente: il contatore cala alla risposta nemica e agli attacchi base. Nel percorso provato: 4 dopo l’uso, 3 dopo il primo nemico, 2 dopo l’attacco base, 1 dopo il secondo nemico, 0 al successivo attacco base. Nessuna modifica a questa regola condivisa con le altre abilità.

Lo stato è soltanto nel combattimento e parte vuoto a ogni mount; nessuna scrittura o migrazione del salvataggio. Indicatore delle risposte residue, difesa mostrata e stima della risposta usano il bonus; l’arrotondamento a due decimali riguarda solo il numero mostrato. Rapidità, Colpo Critico, Trappola, Furia e Rigenerazione non cambiano. I valori in skills restano identici.

## Verifiche

- Test mirati: `node --import tsx --test tests/shield.test.ts tests/combat-presentation.test.ts`: 9/9. Bonus/durata falliscono con il comportamento senza effetto durante la preparazione. Test finali su due colpi protetti/terzo normale, critico, difesa frazionaria, danno minimo, buff assente/scaduto e preview; i tre effetti ancora inattivi restano segnalati.
- `npm test`: 206/206; `npm run typecheck`, `npm run build`, `git diff --check`: superati. Una sola build locale, dev fermato prima/ripristinato su 3103. Warning root Next preesistente.
- Browser sul componente reale Battle con provider/store in memoria, RNG 0,99 e nemico QA ATK 100 / HP 10000 / DEF 100 / VEL 1. Questi valori sono solo della fixture fuori repository e non modificano il catalogo reale.

| Momento | HP Bruno | Difesa mostrata | Scudo residuo | Danno nemico |
|---|---|---|---|---|
| Prima dell’uso |470|95|assente|—|
| Dopo l’attivazione |470|123,5|2 risposte|—|
| Dopo prima risposta |445|123,5|1 risposta|25|
| Dopo seconda risposta |420|95|assente|25|
| Dopo terza risposta |377|95|assente|43|

Abilità successiva bloccata durante ricarica; nuovo scontro con HP 470 / difesa 95 e senza buff. Zero scritture, JSON della fixture identico; nessuna azione sui salvataggi reali, nessuna prova in produzione. Audio/navigazione neutralizzati nella fixture. Screenshot fuori repository: `risonanza/b6-scudo/scudo-attivo.png` nell’area visualizzazioni della chat.

## Pubblicazione e seguito

Codice, test e memoria nello stesso push GitHub, con `git.deploymentEnabled: false` mantenuto. Nessun deploy/preview Vercel. Controllare SHA/stati dopo il push e riportarli nella risposta senza un altro push di note; non dichiarare il sito pubblico aggiornato.

B6 è parzialmente corretto: restano Rapidità, Colpo Critico e Trappola. Prossimo task singolo Colpo Critico; nessuna implementazione fuori Scudo in questo lotto.
