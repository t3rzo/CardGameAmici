# Architettura Backend — PvP 1v1, Ranked, Scambi e Aste

> Documento di progettazione tecnica per l'evoluzione di **CardGameAmici** da singleplayer `localStorage` a piattaforma multiplayer server-authoritative su **Vercel**.

---

## 1. Stack consigliato su Vercel

| Livello | Tecnologia | Motivazione |
|---|---|---|
| **API & Compute** | Next.js App Router **Route Handlers** (`app/api/**`) | Già nel runtime Next.js 15 su Vercel; nessun server separato da mantenere. |
| **Database primario** | **Neon Postgres** (via Vercel Marketplace) | Transazioni ACID per valuta, escrow aste/scambi, `card_instances` e `matches`; branching per staging. |
| **ORM / Query** | Drizzle ORM (o Prisma) | Tipizzazione end-to-end TypeScript condivisa con `lib/game/pvp-engine.ts`. |
| **Autenticazione** | **Better Auth** (self-hosted su Neon) o **Clerk** | Sessioni HTTP-only sicure, OAuth/Passkey, zero gestione password manuale. |
| **Matchmaking & Turni Real-Time** | **Upstash Redis** + **SSE** (`ReadableStream`) o polling adattivo | Redis per coda matchmaking, lock di turno e pub/sub; SSE o polling breve compatibile con Vercel Serverless. |
| **Motore di gioco** | `lib/game/pvp-engine.ts` (puro, deterministico) | Stesso motore eseguito dal server per validare e risolvere ogni turno (`createPvpMatch`, `stepPvpTurn`). |

---

## 2. Schema dati relazionale (Postgres)

### `users`
- `id` (`uuid`, PK)
- `auth_provider_id` (`text`, unique)
- `display_name` (`text`)
- `elo_rating` (`integer`, default `1000`)
- `rank_tier` (`text`, default `'bronze'`)
- `created_at` (`timestamptz`)

### `currency_ledger` (append-only, saldo derivato o snapshot transazionale)
- `id` (`uuid`, PK)
- `user_id` (`uuid`, FK -> `users.id`)
- `delta` (`integer`, +/- Fragment)
- `reason` (`text`: `'welcome' | 'gacha_pull' | 'pvp_reward' | 'auction_bid' | 'auction_refund' | 'auction_payout' | 'daily_task'`)
- `ref_id` (`uuid`, nullable, idempotency key per evitare doppi accrediti)
- `created_at` (`timestamptz`)

### `card_instances` (copie contabili e scambiabili)
- `id` (`uuid`, PK) — ogni copia evocata ha un ID univoco
- `owner_id` (`uuid`, FK -> `users.id`)
- `card_name` (`text`, riferimento al catalogo `lib/data/cards.ts`)
- `level` (`integer`, default `1`)
- `xp` (`integer`, default `0`)
- `lock_state` (`text`, `'none' | 'in_trade' | 'in_auction' | 'in_match'`)
- `acquired_at` (`timestamptz`)

### `matches`
- `id` (`uuid`, PK)
- `mode` (`text`: `'casual' | 'ranked'`)
- `status` (`text`: `'waiting' | 'active' | 'finished' | 'abandoned'`)
- `player_a_id` (`uuid`, FK -> `users.id`)
- `player_b_id` (`uuid`, FK -> `users.id`)
- `card_a_id` (`uuid`, FK -> `card_instances.id`)
- `card_b_id` (`uuid`, FK -> `card_instances.id`)
- `seed` (`text`, CSPRNG generato alla creazione)
- `state_json` (`jsonb`, snapshot corrente di `pvp-engine.ts`)
- `winner_id` (`uuid`, nullable)
- `created_at`, `updated_at` (`timestamptz`)

### `match_turns`
- `id` (`uuid`, PK)
- `match_id` (`uuid`, FK -> `matches.id`)
- `turn_number` (`integer`)
- `actor_side` (`text`: `'a' | 'b'`)
- `action` (`text`: `'attack' | 'forfeit'`)
- `events_json` (`jsonb`, log deterministico prodotto da `stepPvpTurn`)
- `created_at` (`timestamptz`)
- Unique constraint `(match_id, turn_number)` per prevenire race condition.

### `trades`
- `id` (`uuid`, PK)
- `proposer_id`, `recipient_id` (`uuid`, FK -> `users.id`)
- `status` (`text`: `'pending' | 'accepted' | 'rejected' | 'cancelled'`)
- `offered_card_ids` (`uuid[]`)
- `requested_card_ids` (`uuid[]`)
- `created_at`, `resolved_at` (`timestamptz`)

### `auctions`
- `id` (`uuid`, PK)
- `seller_id` (`uuid`, FK -> `users.id`)
- `card_instance_id` (`uuid`, FK -> `card_instances.id`)
- `starting_price` (`integer`)
- `highest_bid` (`integer`, nullable)
- `highest_bidder_id` (`uuid`, nullable)
- `status` (`text`: `'open' | 'settled' | 'cancelled' | 'expired'`)
- `ends_at` (`timestamptz`)

---

## 3. API Server-Authoritative

Tutte le mutazioni di stato avvengono **solo lato server** dentro transazioni Postgres (`SELECT ... FOR UPDATE`), usando `crypto.randomInt` / CSPRNG server-side:

- **`POST /api/gacha/pull`** (`{ count: 1 | 10 }`)
  - Verifica saldo da `currency_ledger` in transazione, addebita `-50` / `-500`, estrae con CSPRNG usando i pesi di `lib/rarity.ts` (incluso 10° tiro garantito `raro+`), inserisce nuove `card_instances` (o converte duplicati in XP).
- **`POST /api/pvp/match`** (`{ mode, cardInstanceId }`)
  - Accoda o abbina su Upstash Redis, blocca `card_instances.lock_state = 'in_match'`, genera `seed` CSPRNG e inizializza `matches` tramite `createPvpMatch` (`lib/game/pvp-engine.ts`).
- **`POST /api/pvp/turn`** (`{ matchId, action: 'attack' | 'forfeit' }`)
  - Verifica sessione utente e che sia il turno del chiamante; esegue `stepPvpTurn(state, action, rng)` sul server, salva `match_turns` + `matches.state_json`; a fine match sblocca le carte e aggiorna `elo_rating` (se `ranked`).
- **`POST /api/trades`** / **`POST /api/trades/[id]/accept`**
  - Escrow atomico: alla proposta imposta `lock_state = 'in_trade'`; all'accettazione verifica proprietà di entrambi i lati e scambia `owner_id` in un'unica transazione.
- **`POST /api/auctions`** / **`POST /api/auctions/[id]/bid`** / **`POST /api/auctions/[id]/settle`**
  - Escrow atomico: la carta passa a `lock_state = 'in_auction'`; ogni offerta blocca i Fragment dell'offerente in `currency_ledger` e rimborsa istantaneamente il precedente miglior offerente.

---

## 4. Migrazione da `localStorage` (`GameSaveV1`) e Rollout in 3 Step

### Strategia di migrazione
- Il salvataggio locale `GameSaveV1` resta valido per la modalità **singleplayer offline**.
- Al primo login online, il client invia un snapshot `GameSaveV1` firmato/validato a `POST /api/migration/import-local`:
  - Importazione **una tantum** (`users.migrated_from_local = true`) con cap di sicurezza o separazione esplicita tra **inventario PvE locale** e **stagione PvP online** (consigliato: partire con un pacchetto iniziale server-side per equità competitiva, mantenendo il profilo locale intatto per il PvE).

### Milestone di rollout
1. **Step 1 — Auth + Cloud Profile + Gacha Server-Side**: Neon Postgres + Better Auth/Clerk + `currency_ledger` + `/api/gacha/pull` + `card_instances`.
2. **Step 2 — PvP 1v1 Casual & Ranked**: Upstash Redis matchmaking + `/api/pvp/match` + `/api/pvp/turn` basato su `lib/game/pvp-engine.ts` + SSE/polling.
3. **Step 3 — Economia Giocatori (Scambi & Aste)**: `/api/trades` e `/api/auctions` con escrow atomico su `card_instances` e `currency_ledger`.
