# CDN & Storage Architecture (Vercel Hobby + Free Assets CDN)

This guide explains how **CardGameAmici** stays comfortably inside **Vercel Hobby's free limits** (10 GB Deployment Storage, 100 GB Fast Data Transfer) forever — with **zero payment method required** — even as you add many more animated Godot fighters.

---

## Architecture Overview

- **Vercel Hobby (\$0/mo, no card):** Hosts the Next.js app, multiplayer API (`@vercel/functions` Runtime Cache), core card portraits/UI media (`public/` ≈ **15.9 MB**), and the tiny Godot HTML/JS shell (`index.html`, `index.js`, `AudioWorklet` ≈ **0.32 MB**).
- **External Static CDN (\$0/mo):** Hosts:
  - Content-addressed Godot engine WASM (`battle-2d/engine/<wasmSha16>/index.wasm`, deduplicated across releases so players never re-download 37.7 MB on sprite updates),
  - Versioned Godot `.pck` packs (`battle-2d/<id>/index.pck` + `battle-2d/<id>/packs/<fighter>.pck`),
  - Heavy non-critical media (`sounds/*.mp3`, `gif/*.mp4`, `images/hub/*-hover.mp4`, ≈ **25.7 MB**).
  - **Option 1 (Zero Payment Method — Active Default): GitHub Pages (`gh-pages` branch)** — 100% free on your public repo, sends `Access-Control-Allow-Origin: *` automatically, supports files up to 100 MB, keeps a flat single-commit orphan branch so git history never grows.
  - **Option 2 (Optional Later Upgrade): Cloudflare R2** — 10 GB free storage + unlimited \$0 egress (requires a payment method on file to activate).
- **Same-Origin Security Preserved:** The `<iframe src="/battle-2d/<id>/index.html?cdn=...#token">` stays same-origin with Vercel so `postMessage`, `isGodotReply`, and `AudioWorklet` keep working identically, while `web_shell.html` routes `.wasm` and `.pck` `fetch()` calls directly to the CDN (`credentials: 'omit'`).
- **Zero Git Bloat in `main`:** `/public/battle-2d/**/*.wasm` and `/public/battle-2d/**/*.pck` are gitignored in `main` (only `manifest.json` + the ~0.32 MB HTML/JS shell are committed), freezing future `.git` binary growth at **0 MB/release**.
- **Local Development (Fresh Clone):** After `git clone`, run `npm run battle2d:pull` once to download and SHA-256-verify the active `.wasm`/`.pck` files from GitHub Pages into `public/battle-2d/<id>/` (or set `NEXT_PUBLIC_BATTLE_2D_CDN_URL=https://t3rzo.github.io/CardGameAmici` in `.env.local`). Supports `--dry-run`, `--force`, and `--cdn <url>`.

---

## Option 1: GitHub Pages Setup (Zero Payment Method)

### One-Time Setup (30 seconds)
1. Publish your current `battle-2d` binaries to the orphan `gh-pages` branch:
   ```bash
   npm run battle2d:publish
   ```
2. Open **GitHub → `t3rzo/CardGameAmici` → Settings → Pages**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `gh-pages` / `/ (root)` → click **Save**.
3. Wait ~30 seconds for GitHub Pages to go live at `https://t3rzo.github.io/CardGameAmici`.
4. Set `NEXT_PUBLIC_BATTLE_2D_CDN_URL=https://t3rzo.github.io/CardGameAmici` in **Vercel → `gachamico` → Settings → Environment Variables** (Production).

### Standard Release Workflow (Zero Payment Method)
```bash
# 1. Verify tests & public/ asset budgets
npm test
npm run assets:check

# 2. Publish active battle-2d binaries to GitHub Pages (orphan branch, keeps 1 previous hash for rollout safety)
npm run battle2d:publish

# 3. Deploy lightweight (~41 MB) build to Vercel
vercel --prod
```

*(Note: After pushing `gh-pages`, wait ~30–60s for GitHub Pages to finish publishing before running `vercel --prod` — `next.config.mjs` automatically verifies via `HEAD` that the exact matching hash is live before allowing the Vercel build to pass!)*

---

## Option 2: Cloudflare R2 Setup (Optional — for 40+ fighters / >1 GB total)

### 1. Create a Cloudflare R2 Bucket
1. Sign in to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **R2 Object Storage** → **Create bucket**.
2. Name it e.g. `gachamico-assets` (Automatic location).
3. Open the bucket → **Settings**:
   - Enable **Public Development URL** (gives you `https://pub-xxxxxxxxxxxxxxxx.r2.dev`) **or** connect a custom domain (e.g., `https://assets.yourdomain.com`).
   - Under **CORS Policy**, paste:

```json
[
  {
    "AllowedOrigins": [
      "https://gachamico.vercel.app",
      "https://*.vercel.app",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["Content-Length", "ETag"],
    "MaxAgeSeconds": 86400
  }
]
```

### 2. Create an R2 API Token (for uploads)
1. In **R2 Object Storage → Overview → Manage R2 API Tokens → Create API token**.
2. Permission: **Object Read & Write**, scoped to your `gachamico-assets` bucket.
3. Copy **Account ID**, **Access Key ID**, and **Secret Access Key**.

### 3. Configure `.env.local` (local machine, gitignored)
Add to `CardGameAmici/.env.local`:

```env
R2_ACCOUNT_ID=your_cloudflare_account_id
R2_ACCESS_KEY_ID=your_r2_access_key_id
R2_SECRET_ACCESS_KEY=your_r2_secret_access_key
R2_BUCKET=gachamico-assets
NEXT_PUBLIC_BATTLE_2D_CDN_URL=https://pub-xxxxxxxxxxxxxxxx.r2.dev
```

### 4. Configure Vercel Environment Variable
In **Vercel Dashboard → `gachamico` → Settings → Environment Variables**:
- Name: `NEXT_PUBLIC_BATTLE_2D_CDN_URL`
- Value: `https://pub-xxxxxxxxxxxxxxxx.r2.dev` (same public URL as above)
- Environments: **Production** (and Preview if desired).

*(Do **not** add the secret `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` to Vercel — only your local release script needs upload credentials.)*

---

## Standard Release Workflow

Whenever you update sprites, fighters, or site code:

```bash
# 1. Verify tests & public/ asset budgets
npm test
npm run assets:check

# 2. Upload the active battle-2d/*.wasm and packs/*.pck to R2 (and prune old hashes, keeping current + 1 rollback)
npm run battle2d:upload:prune

# 3. Deploy lightweight (~37 MB) build to Vercel
vercel --prod
```

During `vercel --prod`:
- `.vercelignore` excludes `/public/battle-2d/**/*.wasm`, `/public/battle-2d/**/*.pck`, `/public/sounds/*.mp3`, `/public/gif/*.mp4`, and `/public/images/hub/*-hover.mp4`.
- `next.config.mjs` runs `checkWeb()` with `NEXT_PUBLIC_BATTLE_2D_CDN_URL`, automatically issuing `HEAD` requests to confirm `battle-2d/engine/<wasmSha16>/index.wasm` and every `.pck` in `manifest.json` are already live on the CDN with exact byte lengths before the build succeeds.

---

## Long-Term Growth Rules for Future Sprites & Fighters

1. **Always create a dedicated `packs/<fighter>.pck` preset for every new fighter:**
   - Add a new `[preset.N]` in `godot/export_presets.cfg` exporting to `build/integrated/packs/<fighter>.pck`.
   - Exclude that fighter's asset folder and manifest from `[preset.1]` (`Integrated Web`) so `index.pck` stays small (~24 MB) and players only download the fighters in their current match.
2. **Keep per-fighter `.pck` within Sprint 2+ budgets (`docs/SPRITE-STANDARD.md`):**
   - Lossy WebP (`compress/mode=1`, `quality=0.85`), max atlas `≤ 2048×2048`, `320×320` cells (`≤ 3.5 MB` solo / `≤ 6.5 MB` duo; `10 MB` hard warning in `npm run assets:check`).
   - At ~1–6 MB per fighter pack, GitHub Pages (1 GB limit) holds the full 25-card + 8-enemy roster with `current + 1 prev` retention (~250–280 MB), while Cloudflare R2's 10 GB free tier holds **1,000+ fighters**.
   - Because `battle-2d/engine/<wasmSha16>/index.wasm` is content-addressed and deduplicated, sprite releases never force clients to re-download the 37.7 MB WASM engine.
   - Because `public/battle-2d/**/*.{wasm,pck}` are gitignored in `main`, committing new Godot builds adds **0 MB** of binary bloat to Git history (`npm run battle2d:pull` restores local binaries from CDN on fresh clones).
3. **Keep non-Godot `public/` media lean (enforced by `npm run assets:check`):**
   - Total Vercel `public/` payload budget: **≤ 25 MB** (currently **~15.9 MB** after offloading `sounds/*.mp3`, `gif/*.mp4`, and `images/hub/*-hover.mp4` to CDN).
   - No single non-Godot file > **4 MB**.
   - Never commit raw animated `.gif` files — encode as muted looping H.264 `.mp4` (`-crf 25 -movflags +faststart`).
   - Resize card portraits to max **960px** and optimize PNG/WebP; encode card `.mp3` tracks at **96 kbps**.
4. **Vercel Retention Discipline:**
   - Keep **Settings → Build and Deployment → Deployment Retention** at minimum durations.
   - Test locally (`npm run dev` / `npm run build`) and batch production deploys instead of deploying every minor sprite tweak.
