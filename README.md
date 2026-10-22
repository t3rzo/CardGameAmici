# CardGameAmici

Gioco gacha singleplayer con Next.js 15, React 19 e TypeScript. L'applicazione attiva si trova nella **radice del repository**; `main` è il ramo canonico. Lo scheletro precedente nella sottocartella `cardgameamici-nextjs/` e il PHP sono conservati nella storia Git.

## Sviluppo e verifiche

Usare Node.js 24 (verificato con 24.21.0, incluso `navigator.locks` nei test).

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

Negli ambienti che vietano la pipe IPC di `tsx`, eseguire i test con `node --import tsx --test tests/*.test.ts`.

## Salvataggi

I progressi si trovano nel `localStorage` del singolo browser, chiave `cardGame`; nessuna sincronizzazione server. Le vecchie chiavi sono conservate dopo la migrazione. Serve Web Locks disponibile: una sola scheda alla volta apre il salvataggio; le altre attendono. Se l'accesso allo storage è negato si usa una sessione temporanea, segnalata nell'interfaccia, che non scrive né assegna bonus. Dettagli in [docs/data-schema.md](docs/data-schema.md).

Il pulsante **Scarica backup**, sotto il contenuto delle pagine, scarica un file JSON con l'ultimo salvataggio effettivamente scritto su questo dispositivo. Non include progressi rimasti solo in memoria, chiavi legacy o vecchie copie di recupero. Non modifica il salvataggio e non invia dati a un server. Se i dati non sono accessibili o la scheda è in conflitto, il download è bloccato.

Per ripristinare un backup, selezionare **Importa un backup JSON** (massimo 1 MB), controllare il riepilogo e confermare **Importa e sostituisci il salvataggio**. File incompleti, non validi o di versioni non supportate vengono rifiutati senza correggerli automaticamente. Prima della sostituzione viene conservata e verificata una copia locale del salvataggio corrente; se la copia non riesce, l'importazione si ferma. Con **Scarica copia precedente** si può scaricare l'ultima copia anche dopo un refresh e reimportarla per ripristinarla. I progressi non salvati bloccano l'importazione. Conservare anche file sul dispositivo: la cancellazione dei dati del browser elimina le copie locali. Il reset resta un task separato.

## Lavoro condiviso e pubblicazione

- Istruzioni: [AGENTS.md](AGENTS.md). Task e memoria: [ROADMAP.md](ROADMAP.md) e [PROGRESS.md](PROGRESS.md), aggiornati nello stesso repository.
- Dopo le verifiche, commit e push su GitHub; integrare in `main` preservando la storia dei collaboratori. Non usare force push.
- Vercel deve pubblicare questa app dalla **radice**, framework Next.js e comando di build `npm run build`. Il branch di produzione di riferimento è `main`.
- Progetto di produzione: `gachamico` nel team `GachaCardGameFriends`, collegato a questo repository; dominio esistente [gachamico.vercel.app](https://gachamico.vercel.app). I push a `main` avviano un deploy automatico.
- Verificare separatamente il deploy: un push riuscito non conferma che il sito online sia aggiornato. Non cambiare dominio per risolvere un deploy, perché i salvataggi locali sono legati all'origine del sito.

Le versioni precedenti e le decisioni del porting sono descritte in [MIGRAZIONE.md](MIGRAZIONE.md).
