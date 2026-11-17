# CardGameAmici — isolated Godot web prototype

Godot **4.7.2 standard edition**, typed GDScript, Compatibility renderer, single-threaded web templates. This project uses synthetic encounter data. It never reads/writes the Next.js game's salvataggi or grants rewards.

## Local tooling

The executable and templates are ignored local tools, not committed application dependencies. Obtain the matching standard release and export templates from [Godot's official downloads](https://godotengine.org/download/macos/).

Expected local paths:

- `.tools/godot/Godot.app/Contents/MacOS/Godot` (or point `GODOT_BIN` at your own matching executable).
- `.tools/godot/templates/web_nothreads_debug.zip` and `web_nothreads_release.zip`, extracted from the official matching template package.

From the repository root:

```sh
GODOT_BIN="$PWD/.tools/godot/Godot.app/Contents/MacOS/Godot"
node --import tsx tools/godot/export_reference.mts
"$GODOT_BIN" --headless --path godot --editor --import
"$GODOT_BIN" --headless --path godot --script res://tests/run.gd -- --suite shell
node --import tsx --test tests/godot-reference.test.ts
mkdir -p godot/build/web
"$GODOT_BIN" --headless --path godot --export-release Web build/web/index.html
python3 tools/godot/serve_local.py --directory godot/build/web --port 3180
```

Open [the local prototype](http://127.0.0.1:3180). Export does not hot reload: rebuild and reload the browser after changes. On sandboxed macOS, the Godot executable may require permission for normal runtime/editor cache locations. The `node --import tsx` form avoids the tsx CLI's IPC listener; it uses the same installed TypeScript loader.

For physical devices, use a reachable LAN address with `--host` and, if needed, `--cert`/`--key` for an already trusted local HTTPS certificate. Keep certificate/key files outside the export directory. Do not bypass browser security warnings or use remote previews as a substitute for authorized local testing.

## Media provenance

- `ugo-card.jpg` is the **unchanged JPEG content** of the original misleadingly named `public/images/Ugo e Cesarini.png` (only provenance metadata was added to the copy).
- `matteo-card.jpg` is copied from `public/images/Matteo Iazzetta.jpg`.
- `domain-hands.ogv` is a silent Ogg Theora conversion of `public/video/ugo-domain-hands.mp4`, preserving its 2.5-second sequence. Original files remain unchanged.
- Two approved fighters each contain eight frames for idle, attack, skill, hit and defeat. `manifest.json` records decoded regions, foot pivots, FPS and loop flags; `prompts.json` and `smooth-prompts.json` record generation/edit prompts. Embedded image metadata preserves provenance. The current8-frame sheets are1448×1086, with standing source height recorded per fighter in the manifest. Original4-frame sheets remain as source references. Idle uses10fps, attacks20fps, and other actions16fps; doubling frame counts and rates preserves the previous action durations. The arena is two1182×665 regions.
- Existing Ugo audio and licensed Anton/Bangers font files were copied into this isolated project. No new runtime dependency or new enemy ability was added.

## Playing and verifying

Choose **Scontro naturale** for normal rule/RNG play. The four labelled **Prova** scenarios use controlled synthetic starting states and RNG to inspect domain, slot, jackpot/rest and Ultima. They are presentation fixtures, not normal odds or balance changes. Tap either summary for details; Options controls mute, volume, reduced effects and double-speed presentation. Rotation/details pause playback; visibility resume requires a tap to resume audio. Reset retains mute within this running session.

Run all Godot suites with `--suite all`. They compare1043 source-derived rule/turn vectors and exercise command locking, hidden-time freeze, reset cancellation, HP reveal timing, normal victory, Ultima defeat, controlled flee, reduced/fast parity, ten reset cycles and safe-area geometry. `--force-error` deliberately fails the runner, guarding against swallowed script errors.

Physical iPhone Safari and Android Chrome remain required for acceptance. Desktop responsive captures prove layout only; they do not establish physical touch, sound or performance.

The phase/status of each implementation task is tracked in the plan and `PROGRESS.md`. A running desktop shell does not constitute mobile milestone acceptance.

## Live site integration

The approved illustrated Ugo/Cesarini profile is now used by the real-battle renderer: one card, two allied bodies, alternating contact poses and shared passive/result/defeat presentation. `battle/illustrated_duo.gd` adapts source pixels once; combat rules remain in the host. See [integration evidence](../docs/DUO-LIVE-INTEGRATION-2026-11-17.md). On restricted Windows checkouts, point `APPDATA`, `TEMP`, and `TMP` to writable subfolders inside `.tools/` before importing/exporting with the official4.7.2 binary. The matched Web templates live in `.tools/godot/templates/`.

The optional real-battle renderer is a separate `Integrated Web` export using the `live_battle` feature. The site remains authoritative for ownership, stats, RNG, actions and reward settlement; the renderer accepts presentation snapshots only. Export then run `node --import tsx tools/godot/package_web.mts` to materialize the content-addressed `public/battle-2d` package. The Next production config verifies its hashes even when npm lifecycle scripts are bypassed. Do not publish a standalone synthetic scene as a real encounter. See the approved2026-11-03live-progression design/plan and release evidence for first supported pairs and remaining physical-device checks.
