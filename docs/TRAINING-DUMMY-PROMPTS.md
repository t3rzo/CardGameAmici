# Manichino di Allenamento Dojo — Set Definitivo 6 Fogli + Ricette FFmpeg/QA

Standard **Sprint 2+ Web + Mobile** sincronizzato con [`docs/SPRITE-STANDARD.md`](SPRITE-STANDARD.md):
- Cattura nativa **`720p`** (`1280×720`, `16:9`, `x1`, **`3s`** — `Omni 1.2 Flash` / Veo Fast), sfondo **`#FF00FF`** piatto, camera fissa, zero ombre a terra, cremisi scuro.
- **Ancora master:** `dummy_base.jpg` bloccata su **`Inizio` e `Fine`** per `dummy-idle.mp4` così le due code corte della fascia cremisi coincidono al pixel con `idle_alt`, `attack` e `defeat`.
- Griglia **`6×4`** (24 frame pieni, celle **`320×320`** → foglio **`1920×1280`**).
- Import Godot: **`compress/mode=1`** (Lossy WebP), **`compress/lossy_quality=0.85`**, `mipmaps/generate=false`, `process/fix_alpha_border=true`, `vram_texture: false`.
- **6 fogli totali** nel pack on-demand `packs/dummy.pck` (esclusi da `index.pck`).
- Tutti i `.mp4` grezzi, ancore `.jpg` e snapshot QA restano **fuori da Git** in `C:\Users\Admin\Desktop\sprite-pipeline\dummy\` e `C:\Users\Admin\Desktop\sprite-pipeline\_qa\dummy\`.

---

## Mappa Opzioni Sandbox → Animazioni & FX Procedurali

| Opzione Laboratorio / Stato | Animazione Sprite | Effetti Godot Procedurali (`tactical_fx.gd`) |
|---|---|---|
| **Attivo (`dummyMode: 'attack'`)** | `dummy-idle.png` (`v4`, `13+11=24` molla elastica, `12 FPS`, loop) | — |
| **Fidget di personalità (`idle_alts`)** | `dummy-idle-alt.png` (`v3`, one-shot `16 FPS`, ogni 2–4 loop `idle` a Frame 0) | Scintilla metallica 2 frame (`glints`) sul catch `f15` |
| **Dormiente (`dummyMode: 'stand'`)** | `dummy-sleep.png` (`v2`, `13+11=24`, `9 FPS`, loop) | `Zzz` fumetto bordati di nero fluttuanti (`sleeps`) |
| **Attacco / Fatti colpire ora / Carica Letale** | `dummy-attack.png` (`v2`, `19 FPS`, **stationary**, zero dash) | Muzzle flash + tracciante + impatto al **frame 9** (`ranged_shots`), aura cremisi + `⚠️` |
| **Colpo subito (da `idle` o `sleep`)** | `dummy-hit.png` (`v2`, `23 FPS`, torna a `_rest_action`) | `Zzz` nascosti durante il colpo e ripristinati al rientro in `sleep` |
| **KO (`0 HP` / Prova KO)** | `dummy-defeat.png` (`v3`, `15 FPS`, `scale_multiplier: 1.1111`, freeze `f23`) | Cancella `Zzz` e aura pericolo |

---

## Ancore di Riferimento (`dummy/anchors/` — Solo Riferimento)
- `dummy_base.jpg` — posa base eretta, fascia cremisi corta, blaster in fondina
- `dummy_idle_peak.jpg` — picco compressione molla
- `dummy_aim.jpg` — braccio in avanti verso sinistra, fondina vuota
- `dummy_spin_catch.jpg` — presa di rotazione blaster
- `dummy_sleep.jpg` — posa dormiente afflosciata
- `dummy_defeat.jpg` — atterramento a terra

---

## Ricette FFmpeg + Despill Esatte (Versioni Attive Verified 6/6 PASS)

1. **`dummy-idle.png` (`v4`, `13+11=24` molla elastica nativa 24 fps, `Inizio+Fine=dummy_base`):**
   ```bash
   ffmpeg -y -ss 0.333 -t 0.55 -i "<DUMMY_DIR>\dummy-idle.mp4" \
     -filter_complex "[0:v]fps=24.00,trim=end_frame=13,setpts=PTS-STARTPTS,split=2[fwd][r];[r]trim=start_frame=1:end_frame=12,setpts=PTS-STARTPTS,reverse[rev];[fwd][rev]concat=n=2:v=1:a=0,crop=ih:ih,scale=320:320:flags=lanczos,colorkey=0xFF00FF:0.18:0.06,tile=6x4[out]" \
     -map "[out]" -frames:v 1 -update 1 raw.png
   python tools/sprite_despill.py --in raw.png --out godot/assets/illustrated-cast/dummy/dummy-idle.png --largest-only
   ```
2. **`dummy-idle-alt.png` (`v3`, 24 frame esatti `f02..f68` estrazione → spin 360° → catch `f15` → fondina):**
   ```bash
   ffmpeg -y -i "<DUMMY_DIR>\dummy-idle-alt.mp4" \
     -vf "select='eq(n,2)+eq(n,5)+eq(n,8)+eq(n,11)+eq(n,13)+eq(n,16)+eq(n,19)+eq(n,22)+eq(n,25)+eq(n,28)+eq(n,31)+eq(n,34)+eq(n,36)+eq(n,39)+eq(n,42)+eq(n,45)+eq(n,48)+eq(n,51)+eq(n,54)+eq(n,57)+eq(n,59)+eq(n,62)+eq(n,65)+eq(n,68)',crop=ih:ih,scale=320:320:flags=lanczos,colorkey=0xFF00FF:0.22:0.04,tile=6x4" \
     -fps_mode passthrough -frames:v 1 -update 1 raw.png
   python tools/sprite_despill.py --in raw.png --out godot/assets/illustrated-cast/dummy/dummy-idle-alt.png --largest-only
   ```
3. **`dummy-sleep.png` (`v2`, wipe `drawbox` sugli `Zzz` AI + `13+11=24` ping-pong):**
   ```bash
   ffmpeg -y -ss 0.50 -t 0.92 -i "<DUMMY_DIR>\dummy-sleep.mp4" \
     -filter_complex "[0:v]drawbox=x=320:y=0:w=224:h=215:color=0xFF00FF:t=fill,fps=14.60,trim=end_frame=13,setpts=PTS-STARTPTS,split=2[fwd][r];[r]trim=start_frame=1:end_frame=12,setpts=PTS-STARTPTS,reverse[rev];[fwd][rev]concat=n=2:v=1:a=0,crop=ih:ih,scale=320:320:flags=lanczos,colorkey=0xFF00FF:0.18:0.06,tile=6x4[out]" \
     -map "[out]" -frames:v 1 -update 1 raw.png
   python tools/sprite_despill.py --in raw.png --out godot/assets/illustrated-cast/dummy/dummy-sleep.png --largest-only
   ```
4. **`dummy-attack.png` (`v2`, wipe flash/fumo salva-canna + splice `[0.25..2.37] + rev[0.25..1.30]`, fuoco al frame 9):**
   ```bash
   ffmpeg -y -i "<DUMMY_DIR>\dummy-attack.mp4" \
     -filter_complex "[0:v]drawbox=x=0:y=0:w=370:h=340:color=0xFF00FF:t=fill:enable='between(t,1.43,1.48)',drawbox=x=0:y=0:w=404:h=340:color=0xFF00FF:t=fill:enable='between(t,1.48,1.52)',drawbox=x=0:y=0:w=426:h=340:color=0xFF00FF:t=fill:enable='between(t,1.52,1.56)',drawbox=x=0:y=0:w=444:h=340:color=0xFF00FF:t=fill:enable='between(t,1.56,1.94)',drawbox=x=0:y=0:w=396:h=280:color=0xFF00FF:t=fill:enable='between(t,1.94,2.20)',split=2[s1][s2];[s1]trim=start=0.25:end=2.37,setpts=PTS-STARTPTS[fwd];[s2]trim=start=0.25:end=1.30,setpts=PTS-STARTPTS,reverse,setpts=PTS-STARTPTS[rev];[fwd][rev]concat=n=2:v=1:a=0,fps=7.58,crop=ih:ih,scale=320:320:flags=lanczos,colorkey=0xFF00FF:0.18:0.06,tile=6x4[out]" \
     -map "[out]" -frames:v 1 -update 1 raw.png
   python tools/sprite_despill.py --in raw.png --out godot/assets/illustrated-cast/dummy/dummy-attack.png --largest-only
   ```
5. **`dummy-hit.png` (`v2`, taglia pugno AI iniziale, rientro pulito su `idle` Frame 0):**
   ```bash
   ffmpeg -y -ss 0.55 -t 1.65 -i "<DUMMY_DIR>\dummy-hit.mp4" \
     -vf "fps=14.60,crop=ih:ih,scale=320:320:flags=lanczos,colorkey=0xFF00FF:0.18:0.06,tile=6x4" \
     -frames:v 1 -update 1 raw.png
   python tools/sprite_despill.py --in raw.png --out godot/assets/illustrated-cast/dummy/dummy-hit.png --largest-only
   ```
6. **`dummy-defeat.png` (`v3`, splice `[0.00..0.05] + [0.38..2.62]`, coda ferma `f22→f23 = 1.34`, crop `800×800` anti-clipping + scrub polvere `f11..f13`):**
   ```bash
   ffmpeg -y -i "<DUMMY_DIR>\dummy-defeat.mp4" \
     -filter_complex "[0:v]drawbox=x=1030:y=480:w=160:h=240:color=0xFF00FF:t=fill:enable='between(t,1.40,2.05)',split=2[s1][s2];[s1]trim=start=0.00:end=0.05,setpts=PTS-STARTPTS[st];[s2]trim=start=0.38:end=2.62,setpts=PTS-STARTPTS[fall];[st][fall]concat=n=2:v=1:a=0,fps=10.52,trim=end_frame=24,crop=800:720:284:0,pad=800:800:0:80:0xFF00FF,scale=320:320:flags=lanczos,colorkey=0xFF00FF:0.18:0.06,tile=6x4[out]" \
     -map "[out]" -frames:v 1 -update 1 raw.png
   python tools/sprite_despill.py --in raw.png --out godot/assets/illustrated-cast/dummy/dummy-defeat.png --largest-only
   ```
   *(In `dummy.json`, `defeat` applica `scale_multiplier: 1.1111` e `offset: [-142, -302]` così il frame 0 coincide al sub-pixel con `idle`.)*

---

## Verifica QA & Pubblicazione Pack
```bash
python tools/sprite_qa.py --sheets-dir godot/assets/illustrated-cast/dummy --prefix dummy --out-dir "C:\Users\Admin\Desktop\sprite-pipeline\_qa\dummy" --loops idle,sleep --base idle
python tools/build_qa_dashboard.py --qa-dir "C:\Users\Admin\Desktop\sprite-pipeline\_qa\dummy"
```
Poi in Godot 4.7.2: riesportare `Integrated Web` + `Pack Dummy`, eseguire `node --experimental-strip-types tools/godot/package_web.mts`, `npm run assets:check` e `npm run battle2d:publish`.
