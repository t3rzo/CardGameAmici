# Prompt per Generare il Manichino di Allenamento (Google Flow / Veo / Image-to-Video)

Questi prompt seguono lo stesso standard confermato in `docs/SPRITE-STANDARD.md` e `marco_prompts/*.txt` (`#FF00FF` puro, camera fissa, stile 2D shonen cel-shaded, griglia `6×4` a 24 frame, `compress/mode=0` lossless).

> **Orientamento importante:** il Manichino è un **nemico** (lato destro dell'arena), quindi nei prompt è rivolto verso **SINISTRA** (`character facing left`), esattamente come Mario Postongino e Matteo Iazzetta.

---

## 0. Immagine Master (Primo Frame di Riferimento)

Usa questo prompt per generare l'immagine master (`dummy_first_frame.png`) da fornire come riferimento a tutte le clip video:

```text
Full-body side-view 2D fighting game sprite of a martial arts training dummy (dojo sparring mannequin) facing left, standing upright on a heavy octagonal dark-wood weighted base connected to a coiled steel spring. The dummy has a padded beige canvas torso bound with thick hemp rope and a painted red-and-white bullseye target on its chest, sturdy jointed wooden arms wrapped at the forearms with red cloth bands, and a stitched canvas head wearing a red martial arts headband with two short tails fluttering behind, with two bold painted black X-eyes and a stitched mouth line. Clean dark ink outlines, vibrant 2D shonen anime cel-shaded fighting-game art style, no photorealism, no 3D render, no pixel art. Full body completely inside the frame with generous margin on all sides. Flat, solid, pure magenta #FF00FF background, perfectly uniform: no gradient, no floor line, no cast shadow, no vignette, no props. No magenta or pink anywhere on the dummy, headband, target, rope, or base.
```

---

## A. Clip `dummy-idle.mp4` (Loop Idle — 6 secondi)

```text
Character: Dojo Training Dummy. Match the supplied reference dummy sprite exactly: octagonal dark-wood base, coiled steel spring, padded beige canvas torso with hemp rope wraps and painted red-and-white chest bullseye, jointed wooden arms with red forearm wraps, stitched canvas head with painted black X-eyes and red headband with two fluttering tails. Preserve the exact proportions, palette, and clean outlined 2D shonen cel-shaded fighting-game style. No magenta or pink anywhere on the dummy.
Clip: seamless idle loop, 6 seconds.
The training dummy stands in a steady sparring stance facing left. Its torso rocks very gently forward and back on the steel spring in a subtle elastic rhythm, its wooden arms bob slightly in guard, and the two red headband tails flutter softly behind its head. The last frame matches the first frame so the animation loops seamlessly.
Side view, character facing left, full body always fully inside the frame with margin on all sides. Locked static camera: no zoom, no pan, no tilt, no camera shake. Background is flat, solid, pure magenta #FF00FF, perfectly uniform: no gradient, floor line, ground, cast shadow, vignette, background objects, or light bloom. No motion blur, smoke, sparks, speed lines, or particles. The base stays planted in the exact same spot.
```

---

## B. Clip `dummy-hit.mp4` (Reazione al Colpo — 6 secondi)

```text
Character: Dojo Training Dummy. Match the supplied reference dummy sprite exactly (wood base, steel spring, canvas torso with red-and-white chest bullseye, jointed wooden arms with red wraps, stitched head with X-eyes and red headband). Preserve exact design, palette, proportions, and clean 2D shonen cel-shaded style. No magenta or pink anywhere on the dummy.
Clip: hit reaction on impact and elastic spring rebound, 6 seconds.
Starting from its neutral idle stance facing left, the dummy is struck forcefully in the chest target: its torso snaps sharply backward to the right on the steel spring while its arms and head whip back, then it springs forward and wobbles back and forth in a damped elastic oscillation until it settles cleanly back into its starting idle stance. Keep the wooden base planted on the same spot.
Side view, character facing left, full body always fully inside the frame with margin on all sides. Locked static camera: no zoom, no pan, no tilt, no camera shake. Background is flat, solid, pure magenta #FF00FF, perfectly uniform: no gradient, floor line, ground, cast shadow, vignette, or light bloom. No extra attacker on screen, no smoke or particles overlapping the silhouette.
```

---

## C. Clip `dummy-attack.mp4` (Attacco del Manichino — 6 secondi)

```text
Character: Dojo Training Dummy. Match the supplied reference dummy sprite exactly (wood base, steel spring, canvas torso with red-and-white chest bullseye, jointed wooden arms with red wraps, stitched head with X-eyes and red headband). Preserve exact design, palette, proportions, and clean 2D shonen cel-shaded style. No magenta or pink anywhere on the dummy.
Clip: mechanical spring-loaded melee strike facing left, 6 seconds.
Starting from its neutral idle stance facing left, the dummy coils backward on its steel spring, pulling its foreground wooden arm back, then snaps forward violently to deliver a wide sweeping wooden-arm punch/slap to the left with full reach, followed by a brief springy follow-through wobble as it returns smoothly to its starting idle stance.
Side view, character facing left, full body always fully inside the frame with margin on all sides. Locked static camera: no zoom, no pan, no tilt, no camera shake. Background is flat, solid, pure magenta #FF00FF, perfectly uniform: no gradient, floor line, ground, cast shadow, vignette, or light bloom. No motion blur, smoke, sparks, or speed lines overlapping the silhouette. The base stays planted in the same spot.
```

---

## D. Clip `dummy-defeat.mp4` (KO / Abbattimento — 6 secondi)

```text
Character: Dojo Training Dummy. Match the supplied reference dummy sprite exactly (wood base, steel spring, canvas torso with red-and-white chest bullseye, jointed wooden arms with red wraps, stitched head with X-eyes and red headband). Preserve exact design, palette, proportions, and clean 2D shonen cel-shaded style. No magenta or pink anywhere on the dummy.
Clip: knockdown defeat animation, 6 seconds.
Starting from its neutral idle stance facing left, the dummy takes a decisive blow, tilts heavily backward to the right as its weighted wooden base tips over, topples sideways onto the floor with a brief bounce of its wooden arms and headband, and remains completely motionless lying flat on the ground for the final frames.
Side view, character facing left, full body always fully inside the frame with margin on all sides even while lying down. Locked static camera: no zoom, no pan, no tilt, no camera shake. Background is flat, solid, pure magenta #FF00FF, perfectly uniform: no gradient, floor line, ground, cast shadow, vignette, or light bloom. No smoke or particles overlapping the silhouette.
```

---

## Come sostituire gli sprite in futuro

Il gioco include già un set completo procedurale `6×4` pronto all'uso in `godot/assets/illustrated-cast/dummy/`.
Quando generi le clip con Google Flow / Veo, esportale con la stessa pipeline `6×4` (`despill` magenta + `compress/mode=0` lossless) sovrascrivendo i 4 file:

- `godot/assets/illustrated-cast/dummy/dummy-idle.png`
- `godot/assets/illustrated-cast/dummy/dummy-hit.png`
- `godot/assets/illustrated-cast/dummy/dummy-attack.png`
- `godot/assets/illustrated-cast/dummy/dummy-defeat.png`

Poi riesporta `Integrated Web` con Godot 4.7.2 e `node --experimental-strip-types tools/godot/package_web.mts`.
