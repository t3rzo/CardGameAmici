# CardGameAmici — Master Growth Plan

**Last updated:** 2026-12-17  
**Hosting architecture:** Vercel Hobby ($0/mo, lightweight `public/` payload ≤ 25 MB / currently ~15.9 MB, `.wasm`/`.pck` + `sounds/*.mp3` + `gif/*.mp4` + `images/hub/*-hover.mp4` excluded via `.vercelignore`) + GitHub Pages static CDN (`https://t3rzo.github.io/CardGameAmici` via `npm run battle2d:publish` with deduplicated `battle-2d/engine/<wasmSha16>/index.wasm`; optional Cloudflare R2 upgrade path when traffic exceeds ~1k–2k MAU or total CDN payload exceeds ~500 MB).

---

## 1. Strategic Pillars

1. **Hybrid Curated Duos (Maximum Roster Coverage, Minimum Art Overhead)**
   - Maintain **7 reusable solo character packs** (`michele`, `antonio`, `marco`, `ugo_solo`, `cesarini_solo`, `bruno_solo`, plus `stepan` in Sprint 2) that stream on demand and dynamically compose all **Comune**, **Non-Comune**, and **Raro** duo cards (plus solo cards) inside Godot's multi-pack loader.
   - Reserve **bespoke duo/trio packs** (`ugo`, `michele_bruno`, and Sprint 3 showpieces) for signature **Epico**, **Leggendario**, **Mitico**, **Segreto**, and **Esotico** cards where custom partner choreography, transformations, or shared VFX justify dedicated sheets.

2. **3-Button Tactical Combat Loop + Boss Telegraphing (Zero Skill-Menu Bloat)**
   - Every turn offers 3 crisp, mobile-thumb-friendly actions: **`Attacca`** (Attack), **`Guardia`** (Guard-Counter: halves incoming attack damage by 50%, triggers a counter-strike, and enforces a 1-turn cooldown to prevent stalling), and **`Cambia`** (Tag-Switch).
   - Card passives remain **100% automatic** — tactical depth comes from reading the opponent, not navigating RPG sub-menus.
   - **PvE Boss Telegraphing** warns the player 1 turn ahead (`enemyTelegraph: true`) before a ~1.5× heavy charged strike, turning `Guardia` and `Cambia` into genuine read-and-react decisions.
   - **Full PvP Parity**: server-authoritative multiplayer supports `attack`, `guard` (with 1-turn cooldown), and `switch_fighter`, including `guard vs attack` and `guard vs guard` resolution.
   - **Zero-Sheet Procedural Godot FX**: Guard shields, counter bursts, and crimson boss telegraph auras render procedurally in Godot with zero additional sprite sheets.

3. **Lossy WebP Compression Pipeline & Thin `index.pck`**
   - Convert all illustrated fighter/enemy PNG `.import` files from Lossless (`compress/mode=0`) to **Lossy WebP** (`compress/mode=1`, `compress/lossy_quality=0.85`, `vram_texture=false`, `mipmaps/generate=false`), keeping 100% desktop/mobile WebGL compatibility while cutting `.pck` weight by ~60–75% toward **≤ 8–10 MB per pack**.
   - Keep `godot/assets/battle/maps/*.png` untouched (`sha256`-locked by `tests/battle-maps.test.ts`).
   - Extract PvE enemies (`Mario Postongino`, `Matteo Iazzetta`, `Avversario di prova`) out of `index.pck` into dedicated `packs/{mario,matteo,dummy}.pck`, keeping `index.pck` lean (stage maps, domain backdrop, fonts, GDScript runtime, and tiny JSON manifests).

---

## 2. Three-Sprint Roadmap

### Sprint 1 — Pipeline, Compression, Tactical Combat & Modular Solo Composer
**Goal:** Eliminate asset bloat, deepen every battle turn, and unlock 7+ additional Godot-animated cards using existing solo sprite sheets.

- **Pipeline & Compression (`@pipeline-opt`)**
  - Convert all illustrated fighter/enemy `.png.import` sidecars under `godot/assets/` (excluding `godot/assets/battle/maps/*.png`) to `compress/mode=1` + `compress/lossy_quality=0.85`.
  - Extract Mario, Matteo, and Training Dummy PNGs (plus legacy pixel-art Mario/Matteo sheets) out of `[preset.1]` (`Integrated Web` / `index.pck`) into `packs/mario.pck`, `packs/matteo.pck`, and `packs/dummy.pck`.
  - Add split solo packs `packs/ugo_solo.pck`, `packs/cesarini_solo.pck`, and `packs/bruno_solo.pck` reusing existing illustrated sheets from `assets/illustrated-duo/` and `assets/illustrated-cast/michele-bruno/`.
  - Lower `SINGLE_FIGHTER_PACK_WARN_MB` in `tools/check-public-budget.mjs` from `30` to `10` and print every `packs/*.pck` size in the budget report.
  - Update `.gitignore` so new raw `art/` drop folders (`raw/`, `higgsfield/`, `frames*/`, `renders/`, `work/`, `tmp/`, `*.mp4`, `*.mov`, `*.webm`, `*.gif`) remain local-only without untracking existing repository files.
  - Updated `tools/godot/generate_training_dummy.py` (`write_import_file`) to default to Lossy WebP (`compress/mode=1`, `compress/lossy_quality=0.85`).
- **3-Button Tactical Combat & Boss Telegraphing (`@tactical-combat`)**
  - Implement `Guardia` (50% damage reduction + counter-strike + 1-turn anti-stall cooldown) in `lib/game/` and `lib/multiplayer/`.
  - Implement PvE Boss Telegraphing (`enemyTelegraph: true` + Training Sandbox toggle) and prominent warning HUD banner.
  - Ship responsive 3-button thumb dock across `Battle.tsx`, `MultiplayerArena.tsx`, and `TrainingSandboxPanel.tsx` for desktop and mobile portrait/landscape.
  - Cover with unit tests in `tests/tactical-combat.test.ts`.
- **Modular Solo-Body Composer & Procedural FX (`@godot-composer`)**
  - Extend `lib/godot-battle.ts` with `guard` / `counter` / `telegraph` cues and `playerGuarding` / `enemyGuarding` / `enemyTelegraph` snapshot flags.
  - Refactor `godot/live/main.gd` into a multi-pack queue capable of streaming 2+ packs per match (e.g., composed duo + on-demand enemy pack).
  - Unlock newly composed solo cards (`Bruno Silvati`, `Ugo Verola`, `Umberto Cesarini`) and Comune/Non-Comune/Raro duos (`Marco e Bruno`, `Michele e Antonio`, `Antonio e Bruno`, `Michele e Ugo`).
  - Add procedural Godot guard shield, counter burst, and crimson telegraph aura visuals (reduced-motion safe).

### Sprint 2 — Stepan Solo Pack & Zones 3–5 PvE Bosses
**Goal:** Complete the 7th reusable solo body and bring full Godot 2D combat animations to every PvE zone from Napoli to Trono dell'Ammiraglio.

- **7th Reusable Solo Body — Stepan Maksyimiv (`packs/stepan.pck`)**
  - Produce Stepan's illustrated 24-frame action set (`idle`, `advance`, `attack`, `hit`, `defeat`, plus passive FX) directly with Lossy WebP (`compress/mode=1`, `0.85`, ≤ 8 MB).
  - Immediately unlocks **3 playable cards** via the Modular Solo Composer: `Stepan Maksyimiv` (Epico), `Stepan e Cesarini` (Comune, `stepan` + `cesarini_solo`), and `Marco e Stepan` (Raro, `marco` + `stepan`).
- **Zones 2–5 PvE Enemy & Boss Packs**
  - Zone 2 (`Città di Napoli`): `Cesarini Shadow` (`packs/cesarini_shadow.pck` — shadow-variant shader/sheet over Cesarini silhouette).
  - Zone 3 (`Torre del Cazzeggio`): `Bruno il Pinguino` (`packs/bruno_pinguino.pck`), `Umberto il Dio` (`packs/umberto_dio.pck`), and Zone Boss `Stepan il Guerriero` (`packs/stepan_guerriero.pck`).
  - Zone 4 (`Lungomare del Parthenopeo`): Zone Boss `Stepan Il Parthenopeo` (`packs/stepan_parthenopeo.pck`, 1,400 HP, telegraphed signature strike).
  - Zone 5 (`Trono dell'Ammiraglio`): Zone Boss `Pinguino (Posa Akainu)` (`packs/pinguino_akainu.pck`, 1,650 HP, telegraphed magma/throne strike).
- **Pipeline Standardization (Completed in Sprint 1 Hardening)**
  - `docs/SPRITE-STANDARD.md` and `tools/godot/generate_training_dummy.py` now enforce Lossy WebP (`compress/mode=1`, `0.85`) plus Sprint 2+ atlas/VRAM ceilings (`≤ 2048×2048`, `320×320` cells, `≤ 7` solo / `≤ 12` duo sheets, `≤ 3.5 MB` solo / `≤ 6.5 MB` duo `.pck`).
  - `public/battle-2d/**/*.{wasm,pck}` are gitignored in `main` (0 MB/release future `.git` bloat) with `npm run battle2d:pull` for fresh-clone / offline local binary sync.

### Sprint 3 — Bespoke High-Rarity Showpieces & Social / Profiles
**Goal:** Elevate chase cards into unforgettable animated moments and build social retention loops.

- **Bespoke High-Rarity Duo/Trio Packs (≤ 10 MB each)**
  - **Segreto / Esotico Tier:** `Il Trio Tarallo` (`packs/trio_tarallo.pck`), `Michele e Cesarini` (`packs/michele_cesarini.pck`), `Bruno e Stepan` (`packs/bruno_stepan.pck`).
  - **Mitico Tier:** `Michele e Stepan` (`packs/michele_stepan.pck`), `Antonio e Stepan` (`packs/antonio_stepan.pck`).
  - **Leggendario / Epico Tier:** `Antonio e Bruno (VARIANT)`, `Antonio e Cesarini`, `Marco e Antonio`, `Marco e Cesarini`, `Michele e Marco` (can launch via Modular Solo Composer first, then upgrade to bespoke packs as custom art lands).
- **Social, Profiles & Retention**
  - Player profile cards (win/loss, favorite fighter, collection completion %, highest zone cleared).
  - Shareable squad / pull showcase cards and quick-rematch multiplayer links.
  - Evaluate Cloudflare R2 migration (`npm run battle2d:upload:prune`) once total GitHub Pages `gh-pages` bundle exceeds ~500 MB.

---

## 3. Hybrid Curated Duos Roster Table

### A. Reusable Solo Building Blocks (7 Base Friends)

| Solo Pack ID | Preset Name | Source Assets | Status |
| :--- | :--- | :--- | :--- |
| `michele` | `Pack Michele` | `assets/battle/michele-original/*` | Active (Sprint 1 Lossy WebP) |
| `antonio` | `Pack Antonio` | `assets/illustrated-cast/antonio/*` | Active (Sprint 1 Lossy WebP) |
| `marco` | `Pack Marco` | `assets/illustrated-cast/marco/*` | Active (Sprint 1 Lossy WebP) |
| `ugo_solo` | `Pack Ugo Solo` | `assets/illustrated-duo/ugo-*.png` | **New in Sprint 1** |
| `cesarini_solo` | `Pack Cesarini Solo` | `assets/illustrated-duo/cesarini-*.png` | **New in Sprint 1** |
| `bruno_solo` | `Pack Bruno Solo` | `assets/illustrated-cast/michele-bruno/bruno-*.png` | **New in Sprint 1** |
| `stepan` | `Pack Stepan` | `assets/illustrated-cast/stepan/*` | Planned (Sprint 2) |

### B. Complete Playable Card Roster (25 Cards)

| Card Name | Rarity | Mode | Required Pack(s) | Target Sprint |
| :--- | :--- | :--- | :--- | :--- |
| **Michele Castaldo** | Comune | Bespoke Solo | `michele.pck` | Live (Sprint 1 compressed) |
| **Michele e Bruno** | Comune | Bespoke Duo | `michele_bruno.pck` | Live (Sprint 1 compressed) |
| **Stepan e Cesarini** | Comune | Composed Duo | `stepan.pck` + `cesarini_solo.pck` | Sprint 2 |
| **Antonio Marino** | Non-Comune | Bespoke Solo | `antonio.pck` | Live (Sprint 1 compressed) |
| **Marco e Bruno** | Non-Comune | Composed Duo | `marco.pck` + `bruno_solo.pck` | **Sprint 1** |
| **Michele e Antonio** | Non-Comune | Composed Duo | `michele.pck` + `antonio.pck` | **Sprint 1** |
| **Marco Manna** | Raro | Bespoke Solo | `marco.pck` | Live (Sprint 1 compressed) |
| **Antonio e Bruno** | Raro | Composed Duo | `antonio.pck` + `bruno_solo.pck` | **Sprint 1** |
| **Michele e Ugo** | Raro | Composed Duo | `michele.pck` + `ugo_solo.pck` | **Sprint 1** |
| **Marco e Stepan** | Raro | Composed Duo | `marco.pck` + `stepan.pck` | Sprint 2 |
| **Stepan Maksyimiv** | Epico | Bespoke Solo | `stepan.pck` | Sprint 2 |
| **Marco e Cesarini** | Epico | Bespoke Duo *(or Composed interim)* | `marco_cesarini.pck` *(interim: `marco` + `cesarini_solo`)* | Sprint 3 |
| **Michele e Marco** | Epico | Bespoke Duo *(or Composed interim)* | `michele_marco.pck` *(interim: `michele` + `marco`)* | Sprint 3 |
| **Ugo Verola** | Leggendario | Composed Solo | `ugo_solo.pck` | **Sprint 1** |
| **Antonio e Bruno (VARIANT)** | Leggendario | Bespoke Duo Variant | `antonio_bruno_variant.pck` | Sprint 3 |
| **Antonio e Cesarini** | Leggendario | Bespoke Duo | `antonio_cesarini.pck` | Sprint 3 |
| **Marco e Antonio** | Leggendario | Bespoke Duo | `marco_antonio.pck` | Sprint 3 |
| **Ugo e Cesarini** | Mitico | Bespoke Duo | `ugo.pck` | Live (Sprint 1 compressed) |
| **Umberto Cesarini** | Mitico | Composed Solo | `cesarini_solo.pck` | **Sprint 1** |
| **Bruno Silvati** | Mitico | Composed Solo | `bruno_solo.pck` | **Sprint 1** |
| **Antonio e Stepan** | Mitico | Bespoke Duo | `antonio_stepan.pck` | Sprint 3 |
| **Michele e Stepan** | Mitico | Bespoke Duo | `michele_stepan.pck` | Sprint 3 |
| **Il Trio Tarallo** | Segreto | Bespoke Trio | `trio_tarallo.pck` | Sprint 3 |
| **Michele e Cesarini** | Segreto | Bespoke Duo | `michele_cesarini.pck` | Sprint 3 |
| **Bruno e Stepan** | Esotico | Bespoke Duo | `bruno_stepan.pck` | Sprint 3 |

### C. PvE Enemies & Training Dummy (9 Encounters)

| Enemy Name | Zone(s) | Role | Pack ID | Target Sprint |
| :--- | :--- | :--- | :--- | :--- |
| **Mario Postongino** | Foresta di Marzabot | Normal | `packs/mario.pck` | **Sprint 1** (extracted from `index.pck`) |
| **Matteo Iazzetta** | Foresta (Boss), Città | Normal / Boss | `packs/matteo.pck` | **Sprint 1** (extracted from `index.pck`) |
| **Avversario di prova** | Combattimento di prova | Training Dummy | `packs/dummy.pck` | **Sprint 1** (extracted from `index.pck`) |
| **Cesarini Shadow** | Città (Boss), Lungomare | Normal / Boss | `packs/cesarini_shadow.pck` | Sprint 2 |
| **Bruno il Pinguino** | Torre, Trono | Normal | `packs/bruno_pinguino.pck` | Sprint 2 |
| **Umberto il Dio** | Torre, Trono | Normal | `packs/umberto_dio.pck` | Sprint 2 |
| **Stepan il Guerriero** | Torre (Boss), Lungomare | Normal / Boss | `packs/stepan_guerriero.pck` | Sprint 2 |
| **Stepan Il Parthenopeo** | Lungomare del Parthenopeo | Zone 4 Boss | `packs/stepan_parthenopeo.pck` | Sprint 2 |
| **Pinguino (Posa Akainu)** | Trono dell'Ammiraglio | Zone 5 Boss | `packs/pinguino_akainu.pck` | Sprint 2 |

---

## 4. Asset, Compression & Repository Budgets

| Metric | Budget / Rule | Enforcement |
| :--- | :--- | :--- |
| **Vercel `public/` payload** | **≤ 25 MB** (currently ~15.9 MB; heavy media offloaded to CDN) | Hard **FAIL** in `npm run assets:check` |
| **Single non-Godot media file** | **≤ 4 MB** (portraits ≤ 960px WebP/PNG, loops H.264 `.mp4`, audio 96k `.mp3`) | Hard **FAIL** in `npm run assets:check` |
| **Single Godot fighter `.pck`** | **≤ 3.5 MB** solo / **≤ 6.5 MB** bespoke duo (`≤ 10 MB` hard warning ceiling) | **WARN** + per-pack breakdown in `npm run assets:check` |
| **Sprint 2+ sprite atlas & VRAM** | Max atlas `≤ 2048×2048`, `320×320` cell, `≤ 7` solo / `≤ 12` duo sheets (legacy `michele`/`antonio-idle` bounded by 3-slot LRU) | Codified in `docs/SPRITE-STANDARD.md` |
| **Godot `index.pck` base shell** | **≤ 3 MB** (currently **2.24 MB**; Lossy WebP `0.88` on `arena-atlas.png.import` + 11 `maps/*.png.import`, fonts, scripts, lightweight JSONs) | Verified on every Godot export |
| **Godot engine `index.wasm`** | Content-addressed `/battle-2d/engine/<wasmSha16>/index.wasm` (deduplicated across releases) | Enforced by `package_core.mjs` + `publish_gh_pages.mjs` |
| **Git `main` binary hygiene** | `public/battle-2d/**/*.{wasm,pck}` gitignored (only `manifest.json` + 0.32 MB shell tracked); `npm run battle2d:pull` fetches verified CDN binaries locally | Enforced by `.gitignore` + `tools/godot/pull_cdn.mjs` |
| **Illustrated fighter `.import` mode** | `compress/mode=1`, `compress/lossy_quality=0.85`, `vram_texture=false`, `mipmaps/generate=false`, `process/fix_alpha_border=true` | Audited on every new fighter pack |
| **Battle stage maps** | Raw `godot/assets/battle/maps/*.png` bytes stay byte-identical (`.import` uses Lossy WebP `0.88`) | Locked by `tests/battle-maps.test.ts` (SHA-256) |
| **Raw art workspace hygiene** | `art/*/raw/`, `art/*/higgsfield/`, `art/*/frames*/`, `art/*/renders/`, `art/*/work/`, `art/*/tmp/`, and `art/**/*.{mp4,mov,webm,gif}` ignored locally | Enforced by `.gitignore` (existing tracked files preserved) |

---

## 5. Milestone Release Workflow

Deploy only at verified milestones (never per tiny sprite tweak) to keep Vercel Hobby deployment count and GitHub Pages churn minimal:

### 1. Re-import & Export Godot Runtime + On-Demand Packs (Local)
```powershell
# Re-import modified .import textures cleanly
.\.tools\godot-4.7.2\Godot_v4.7.2-stable_win64.exe --headless --path godot --import

# Export thin Integrated Web shell (index.html, index.js, index.wasm, index.pck)
.\.tools\godot-4.7.2\Godot_v4.7.2-stable_win64.exe --headless --path godot --export-release "Integrated Web" build/integrated/index.html

# Export every on-demand fighter/enemy pack into godot/build/integrated/packs/
foreach ($preset in @(
  @{ Name="Pack Michele";       Out="build/integrated/packs/michele.pck" },
  @{ Name="Pack Ugo";           Out="build/integrated/packs/ugo.pck" },
  @{ Name="Pack Antonio";       Out="build/integrated/packs/antonio.pck" },
  @{ Name="Pack Michele Bruno"; Out="build/integrated/packs/michele_bruno.pck" },
  @{ Name="Pack Marco";         Out="build/integrated/packs/marco.pck" },
  @{ Name="Pack Mario";         Out="build/integrated/packs/mario.pck" },
  @{ Name="Pack Matteo";        Out="build/integrated/packs/matteo.pck" },
  @{ Name="Pack Dummy";         Out="build/integrated/packs/dummy.pck" },
  @{ Name="Pack Ugo Solo";      Out="build/integrated/packs/ugo_solo.pck" },
  @{ Name="Pack Cesarini Solo"; Out="build/integrated/packs/cesarini_solo.pck" },
  @{ Name="Pack Bruno Solo";    Out="build/integrated/packs/bruno_solo.pck" }
)) {
  .\.tools\godot-4.7.2\Godot_v4.7.2-stable_win64.exe --headless --path godot --export-pack $preset.Name $preset.Out
}

# Hash and package into public/battle-2d/<new-hash>/ + manifest.json
npx tsx tools/godot/package_web.mts
```
*(Prune superseded `public/battle-2d/<old-hash>/` directories locally once the new hash is verified so `public/` never accumulates stale builds.)*

### 2. Local Verification Gate
```powershell
npm run typecheck
npm test
npm run assets:check
npm run build
.\.tools\godot-4.7.2\Godot_v4.7.2-stable_win64.exe --headless --path godot --script res://tests/run.gd
```

### 3. Publish CDN Binaries & Deploy to Vercel
```powershell
# 1. Push hashed .wasm and packs/*.pck to orphan gh-pages branch (keeps current + 1 rollback hash)
npm run battle2d:publish

# 2. Wait ~30-60s for GitHub Pages to serve the new hash, then deploy lightweight app to Vercel
vercel --prod
```
`next.config.mjs` automatically runs `checkWeb()` with `HEAD` verification against `NEXT_PUBLIC_BATTLE_2D_CDN_URL` during `vercel --prod`, guaranteeing zero broken asset URLs in production.
