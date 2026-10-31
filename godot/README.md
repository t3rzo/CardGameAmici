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

- `ugo-card.jpg` is the **unchanged JPEG content** of the original misleadingly named `public/images/Ugo e Cesarini.png`.
- `matteo-card.jpg` is copied from `public/images/Matteo Iazzetta.jpg`.
- `domain-hands.ogv` is a silent Ogg Theora conversion of `public/video/ugo-domain-hands.mp4`, preserving its 2.5-second sequence. Original files remain unchanged.
- The build initially exposes a cinematic playback check; the shell's fighter slots are explicitly temporary until approved production assets are integrated.

The phase/status of each implementation task is tracked in the plan and `PROGRESS.md`. A running desktop shell does not constitute mobile milestone acceptance.
