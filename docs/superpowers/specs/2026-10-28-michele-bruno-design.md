# Michele e Bruno — passive approvate

Approvazione: intervista in chat e richiesta esplicita di implementare tutto, 2026-10-28.

Solo la carta comune «Michele e Bruno»; esattamente due passive, nessuna eredità da Michele singolo. Stato temporaneo per scontro, nessuna modifica a salvataggi, skill assegnate, economia o altri personaggi.

## Leggera Brezza Amichevole
Dopo un attacco diretto nemico, normale o abilità offensiva, registra gli HP effettivamente persi dopo difesa e Scudo. All'inizio del turno successivo recupera floor(min(danno × 25%, HP massimi × 8%)), massimo gli HP mancanti. Sono validi anche zero HP; niente minimo garantito. HP massimi effettivi di inizio scontro, equipaggiamento incluso. Esclusi riflessi, danni nel tempo, costi HP. La cura si consuma una volta, prima della scelta dell'azione, senza costi o cooldown; Rapidità non crea un altro inizio turno. Non resuscita e non passa a un altro scontro: esito/fuga/uscita annullano quanto pendente.

## Compiti da svolgere
Completare in qualsiasi ordine un attacco normale e due utilizzi riusciti di abilità attive, anche la stessa rispettando la ricarica. Furia vale soltanto come abilità; cure e buff contano anche senza beneficio effettivo se l'azione viene eseguita. Tentativi bloccati, passive e fuga non contano. Dopo l'azione che completa i requisiti: ATT ×1.20, DIF ×1.20 fino a fine scontro, senza accumulo. Non modifica retroattivamente il danno dell'azione; la nuova difesa vale già per la risposta nemica. Scudo moltiplica la difesa potenziata. Nessun arrotondamento intermedio; HP massimi, velocità e critico invariati. Ripartenza da zero a ogni scontro.

## Presentazione approvata
Vicino alla carta: «Recupero al prossimo turno: N HP» se pendente; «Attacco normale 0/1 · Abilità attive 0/2» che diventa «Completati · ATT +20% · DIF +20%». Pannello completo Effetto/Condizioni/Limiti in combattimento, scheda banner e dettaglio collezione. Riutilizzare il linguaggio visivo esistente, nessuna animazione che blocchi il turno.

## Approccio
Scelto: piccolo modulo puro dedicato al duo, integrato nei punti di turno già esistenti e nel pannello condiviso. Un motore generico di passive aggiungerebbe complessità non richiesta; copiare le schede separerebbe regole che devono restare identiche.
