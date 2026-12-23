# Google Flow Move Blueprint & Card Artwork Checklist (25 Personaggi)

> Guida completa generata da `lib/data/flow-move-blueprint.ts` per produrre le nuove animazioni **Google Flow / Veo** (5 slot per personaggio: `attack_1`, `attack_2`, `stance`, `support`, `ultimate`) e inserire le **immagini delle 4 carte + Ultima** in `public/assets/skill-cards/<slug>/`.

## Regole di Produzione (`amici-2d-fighter-pipeline`)
- **Riferimento stile:** Mario Postongino (`godot/assets/illustrated-cast/mario-idle.png`) — 2D fighting-game / Neo-Geo cel-shading, contorni neri netti, 2-3 toni hard cel.
- **Cattura Google Flow:** `720p` (`1280×720`, `16:9`, `x1`), camera **100% fissa**, durata **2s** per `attack_1` (colpi rapidi) e **3s** per `attack_2`, `stance`, `support`, `ultimate`.
- **Sfondo chroma:** magenta puro piatto `#FF00FF` (zero rosa/magenta su personaggio o effetti — usa cremisi profondo).
- **Foglio Godot finale:** `6×4` (24 frame, `384×384` stile Marco Manna o `320×320`, Lossy WebP `0.85`). I nuovi slot (`attack_1`, `attack_2`, `stance`, `support`, `ultimate`) si agganciano automaticamente in `godot/battle/fighter.gd` appena aggiunti al JSON del personaggio (fino ad allora usano fallback automatico su `attack`/`idle`).
- **Immagini Carte Abilità:** salva le immagini `.webp` nei percorsi elencati sotto e aggiungi il percorso ad `AVAILABLE_SKILL_CARD_ART` in `components/BattleCardTray.tsx` (fino ad allora viene mostrato il ritratto stilizzato senza 404).

### Blocco Style-Lock da incollare in ogni prompt Google Flow
```text
Clean bold dark ink outlines, vibrant hand-inked 2D modern fighting-game / Neo-Geo comic cel-shaded art style (matching Mario Postongino reference: 2-3 tone hard cel shadows, constant warm flat lighting, crisp silhouette, zero 3D render, zero photorealism, zero pixel art). Full body completely inside the center 1:1 square (x = 21.9%..78.1%) with generous margin on all sides. Locked static camera: no zoom, no pan, no tilt, no camera shake. Ground/base completely planted with zero sliding. Background is flat, solid, pure magenta #FF00FF: no gradient, no floor line, no cast shadow, no vignette, no bloom, no extra props. Use deep crimson instead of pink; zero magenta or pink anywhere on the character or props.
```

---

## Antonio e Bruno (VARIANT) (`antonio-e-bruno-variant` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/antonio-e-bruno-variant/`
- **Pack Godot collegati:** `antonio_e_bruno_variant`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Taglio di Vento** | 2s | Special Variant wind-and-fang duo with luminous emerald-cyan cel accents. Rapid twin crescent wind slashes with glowing emerald-cyan trails, planted recovery. | `public/assets/skill-cards/antonio-e-bruno-variant/attack_a.webp` |
| `attack_2` | `attack_b` | **Brezza Variante** | 3s | Special Variant wind-and-fang duo with luminous emerald-cyan cel accents. Variant gust wave combining a sharp forward claw arc with a rising wind barrier. | `public/assets/skill-cards/antonio-e-bruno-variant/attack_b.webp` |
| `stance` | `tactical_a` | **Vortice Difensivo** | 3s | Special Variant wind-and-fang duo with luminous emerald-cyan cel accents. Swirling twin wind-vortex stance circling closely around both grounded silhouettes. | `public/assets/skill-cards/antonio-e-bruno-variant/tactical_a.webp` |
| `support` | `tactical_b` | **Corrente Rigenerante** | 3s | Special Variant wind-and-fang duo with luminous emerald-cyan cel accents. Synchronized breeze swirl lifting emerald-cyan wind ribbons cleanly around shoulders. | `public/assets/skill-cards/antonio-e-bruno-variant/tactical_b.webp` |
| `ultimate` | `ultimate` | **Urgano Variante** | 3s | Special Variant wind-and-fang duo with luminous emerald-cyan cel accents. Variant Hurricane double-slam with intense turquoise-emerald spiral burst inside safe box. | `public/assets/skill-cards/antonio-e-bruno-variant/ultimate.webp` |

---

## Antonio e Cesarini (`antonio-e-cesarini` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/antonio-e-cesarini/`
- **Pack Godot collegati:** `antonio_e_cesarini`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Colpo Disciplinato** | 2s | Stern disciplined duo with sharp emerald-gold authoritative strikes. Crisp single authoritative chop strike with clean emerald-gold motion smear. | `public/assets/skill-cards/antonio-e-cesarini/attack_a.webp` |
| `attack_2` | `attack_b` | **Ordine di Destra** | 3s | Stern disciplined duo with sharp emerald-gold authoritative strikes. Heavy coordinated overhead decree smash cracking an imaginary shield emblem forward. | `public/assets/skill-cards/antonio-e-cesarini/attack_b.webp` |
| `stance` | `tactical_a` | **Scudo d’Ordinanza** | 3s | Stern disciplined duo with sharp emerald-gold authoritative strikes. Rigid formation guard with lead arm raised in an emerald-gold ward. | `public/assets/skill-cards/antonio-e-cesarini/tactical_a.webp` |
| `support` | `tactical_b` | **Editto Tattico** | 3s | Stern disciplined duo with sharp emerald-gold authoritative strikes. Commanding forward point unleashing a crisp gold-emerald tactical aura pulse. | `public/assets/skill-cards/antonio-e-cesarini/tactical_b.webp` |
| `ultimate` | `ultimate` | **Decreto Finale** | 3s | Stern disciplined duo with sharp emerald-gold authoritative strikes. Final Decree: focused twin-strike impact with dramatic golden-emerald justice flash. | `public/assets/skill-cards/antonio-e-cesarini/ultimate.webp` |

---

## Antonio Marino (`antonio-marino` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/antonio-marino/`
- **Pack Godot collegati:** `antonio`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Artiglio Feroce** | 2s | Fierce Casoria street-pack striker with deep crimson slash energy. Fast double cross-claw lunge strike from tight boxer posture, sharp deep-crimson slash ribbons, snaps straight back to neutral. | `public/assets/skill-cards/antonio-marino/attack_a.webp` |
| `attack_2` | `attack_b` | **Morso di Casoria** | 3s | Fierce Casoria street-pack striker with deep crimson slash energy. Low crouched predator leap-bite lunge staying within center 1:1 safe bounds, fierce forward slash follow-through. | `public/assets/skill-cards/antonio-marino/attack_b.webp` |
| `stance` | `tactical_a` | **Istinto da Predatore** | 3s | Fierce Casoria street-pack striker with deep crimson slash energy. Predatory crouched counter stance with shoulders hunched and forearms up, taut spring tension ready to retaliate. | `public/assets/skill-cards/antonio-marino/tactical_a.webp` |
| `support` | `tactical_b` | **Ululato del Branco** | 3s | Fierce Casoria street-pack striker with deep crimson slash energy. Head tilted back in a fierce pack howl with fists clenched low, pulsing deep-crimson aura ring around feet. | `public/assets/skill-cards/antonio-marino/tactical_b.webp` |
| `ultimate` | `ultimate` | **Assalto del Branco** | 3s | Fierce Casoria street-pack striker with deep crimson slash energy. Three-beat savage cross-slash combo finishing in a dramatic twin-arm rippose, deep crimson cel highlights (never pink/magenta). | `public/assets/skill-cards/antonio-marino/ultimate.webp` |

---

## Antonio e Bruno (`antonio-e-bruno` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/antonio-e-bruno/`
- **Pack Godot collegati:** `antonio`, `bruno_solo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Soffio Tagliente** | 2s | Classic breeze duo blending swift strikes and cool defensive poise. Quick twin breeze jabs with soft cyan-emerald arc streaks. | `public/assets/skill-cards/antonio-e-bruno/attack_a.webp` |
| `attack_2` | `attack_b` | **Folata Doppia** | 3s | Classic breeze duo blending swift strikes and cool defensive poise. Coordinated double gust push creating a crisp protective frost-wind ring. | `public/assets/skill-cards/antonio-e-bruno/attack_b.webp` |
| `stance` | `tactical_a` | **Barriera Brezza** | 3s | Classic breeze duo blending swift strikes and cool defensive poise. Low defensive wall posture surrounded by cool emerald-blue breeze lines. | `public/assets/skill-cards/antonio-e-bruno/tactical_a.webp` |
| `support` | `tactical_b` | **Respiro del Duo** | 3s | Classic breeze duo blending swift strikes and cool defensive poise. Calm synchronized inhale-exhale radiating a clean green-cyan healing pulse. | `public/assets/skill-cards/antonio-e-bruno/tactical_b.webp` |
| `ultimate` | `ultimate` | **Tempesta Gelida** | 3s | Classic breeze duo blending swift strikes and cool defensive poise. Freezing Tempest: grounded twin-palm ice-wind surge erupting forward in crisp cel shards. | `public/assets/skill-cards/antonio-e-bruno/ultimate.webp` |

---

## Antonio e Stepan (`antonio-e-stepan` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/antonio-e-stepan/`
- **Pack Godot collegati:** `antonio_e_stepan`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Assalto Coordinato** | 2s | Unbreakable crimson-gold brotherhood alliance ready for heavy frontline combat. Twin synchronized cross-punches driving forward from anchored warrior stances. | `public/assets/skill-cards/antonio-e-stepan/attack_a.webp` |
| `attack_2` | `attack_b` | **Ita Fasc Comporta Bini** | 3s | Unbreakable crimson-gold brotherhood alliance ready for heavy frontline combat. Fierce double-team charging slash with bold deep-crimson impact arcs. | `public/assets/skill-cards/antonio-e-stepan/attack_b.webp` |
| `stance` | `tactical_a` | **Muro dei Fratelli** | 3s | Unbreakable crimson-gold brotherhood alliance ready for heavy frontline combat. Shoulder-to-shoulder iron counter stance bracing firmly on planted feet. | `public/assets/skill-cards/antonio-e-stepan/tactical_a.webp` |
| `support` | `tactical_b` | **Eco di Matteo** | 3s | Unbreakable crimson-gold brotherhood alliance ready for heavy frontline combat. Brotherly fist-clash igniting a blazing crimson-gold battle aura. | `public/assets/skill-cards/antonio-e-stepan/tactical_b.webp` |
| `ultimate` | `ultimate` | **Patto Indissolubile** | 3s | Unbreakable crimson-gold brotherhood alliance ready for heavy frontline combat. Unbreakable Pact: three-beat relay assault culminating in a double-fisted ground breaker. | `public/assets/skill-cards/antonio-e-stepan/ultimate.webp` |

---

## Marco e Antonio (`marco-e-antonio` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/marco-e-antonio/`
- **Pack Godot collegati:** `marco_e_antonio`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Uno-Due sul Ring** | 2s | Rocky & Apollo boxing duo with fiery orange-crimson glove trails. Snappy boxing one-two jab-cross combo with tight shoulder roll and orange-red streaks. | `public/assets/skill-cards/marco-e-antonio/attack_a.webp` |
| `attack_2` | `attack_b` | **Gancio Rocky & Apollo** | 3s | Rocky & Apollo boxing duo with fiery orange-crimson glove trails. Synchronized twin power hooks swinging across center frame with heavy cel spark. | `public/assets/skill-cards/marco-e-antonio/attack_b.webp` |
| `stance` | `tactical_a` | **Guardia da Ring** | 3s | Rocky & Apollo boxing duo with fiery orange-crimson glove trails. High peek-a-boo boxing guard bobbing lightly in place, primed for counter punch. | `public/assets/skill-cards/marco-e-antonio/tactical_a.webp` |
| `support` | `tactical_b` | **Campana del Round** | 3s | Rocky & Apollo boxing duo with fiery orange-crimson glove trails. Glove-tap rally spark with warm fiery aura rising around both boxers. | `public/assets/skill-cards/marco-e-antonio/tactical_b.webp` |
| `ultimate` | `ultimate` | **KO al Dodicesimo Round** | 3s | Rocky & Apollo boxing duo with fiery orange-crimson glove trails. 12th Round KO: explosive three-beat uppercut, body-hook, and cross finisher. | `public/assets/skill-cards/marco-e-antonio/ultimate.webp` |

---

## Marco e Cesarini (`marco-e-cesarini` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/marco-e-cesarini/`
- **Pack Godot collegati:** `marco_e_cesarini`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Lama nell’Ombra** | 2s | Razor-sharp thriller duo with cold deep-crimson precision slashes. Lightning-fast horizontal precision slash with crisp dark-crimson arc. | `public/assets/skill-cards/marco-e-cesarini/attack_a.webp` |
| `attack_2` | `attack_b` | **Colpo del Killer** | 3s | Razor-sharp thriller duo with cold deep-crimson precision slashes. Cold lunging finisher slash leaving a stark crimson X-glint across center. | `public/assets/skill-cards/marco-e-cesarini/attack_b.webp` |
| `stance` | `tactical_a` | **Contromossa Fredda** | 3s | Razor-sharp thriller duo with cold deep-crimson precision slashes. Still coiled counter stance with keen glare and weapon/hand tucked low. | `public/assets/skill-cards/marco-e-cesarini/tactical_a.webp` |
| `support` | `tactical_b` | **Marchio della Vittima** | 3s | Razor-sharp thriller duo with cold deep-crimson precision slashes. Sinister target-mark gesture snapping a sharp crimson hex rune forward. | `public/assets/skill-cards/marco-e-cesarini/tactical_b.webp` |
| `ultimate` | `ultimate` | **Esecuzione Silenziosa** | 3s | Razor-sharp thriller duo with cold deep-crimson precision slashes. Silent Execution: sudden flash-step single lethal bisecting cut with bold ink contrast. | `public/assets/skill-cards/marco-e-cesarini/ultimate.webp` |

---

## Marco e Stepan (`marco-e-stepan` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/marco-e-stepan/`
- **Pack Godot collegati:** `marco_e_stepan`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Impulso Fusione** | 2s | Explosive fusion duo crackling with fiery deep-crimson and gold sparks. Dual palm fusion blast launching fiery orange-crimson energy pulses forward. | `public/assets/skill-cards/marco-e-stepan/attack_a.webp` |
| `attack_2` | `attack_b` | **Onda Fusione** | 3s | Explosive fusion duo crackling with fiery deep-crimson and gold sparks. Synchronized blazing slam strike trailing bright gold-crimson flame arcs. | `public/assets/skill-cards/marco-e-stepan/attack_b.webp` |
| `stance` | `tactical_a` | **Aura Sincronizzata** | 3s | Explosive fusion duo crackling with fiery deep-crimson and gold sparks. Mirrored fusion coil stance surrounded by orbiting fire-gold energy rings. | `public/assets/skill-cards/marco-e-stepan/tactical_a.webp` |
| `support` | `tactical_b` | **Danza della Fusione** | 3s | Explosive fusion duo crackling with fiery deep-crimson and gold sparks. Brief iconic fusion-pose flourish igniting a radiant golden-orange power wave. | `public/assets/skill-cards/marco-e-stepan/tactical_b.webp` |
| `ultimate` | `ultimate` | **Big Bang Fusione** | 3s | Explosive fusion duo crackling with fiery deep-crimson and gold sparks. Big Bang Fusion: two-handed combined crimson-gold supernova sphere thrust forward. | `public/assets/skill-cards/marco-e-stepan/ultimate.webp` |

---

## Marco e Bruno (`marco-e-bruno` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/marco-e-bruno/`
- **Pack Godot collegati:** `marco`, `bruno_solo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Getto di Vapore** | 2s | Fire-and-ice steam contrast duo pairing Murcia heat with Penguin frost. Pressurized steam-jet thrust mixing crisp white-cyan mist and warm amber sparks. | `public/assets/skill-cards/marco-e-bruno/attack_a.webp` |
| `attack_2` | `attack_b` | **Contrasto Termico** | 3s | Fire-and-ice steam contrast duo pairing Murcia heat with Penguin frost. Thermal clash slam alternating a frosty shield brace and fiery follow-through. | `public/assets/skill-cards/marco-e-bruno/attack_b.webp` |
| `stance` | `tactical_a` | **Guscio Termico** | 3s | Fire-and-ice steam contrast duo pairing Murcia heat with Penguin frost. Dual-tone thermal shell guard with emerald-blue ice and warm amber rim lighting. | `public/assets/skill-cards/marco-e-bruno/tactical_a.webp` |
| `support` | `tactical_b` | **Equilibrio Fuoco-Ghiaccio** | 3s | Fire-and-ice steam contrast duo pairing Murcia heat with Penguin frost. Balanced steam-release meditation clearing status with serene swirling rings. | `public/assets/skill-cards/marco-e-bruno/tactical_b.webp` |
| `ultimate` | `ultimate` | **Vapore Bollente** | 3s | Fire-and-ice steam contrast duo pairing Murcia heat with Penguin frost. Boiling Vapor Wave: pressurized twin surge of frost shards and fiery steam bursts. | `public/assets/skill-cards/marco-e-bruno/ultimate.webp` |

---

## Marco Manna (`marco-manna` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/marco-manna/`
- **Pack Godot collegati:** `marco`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Schianto di Padella** | 2s | Fiery Murcia chef-brawler wielding heavy cookware with deep crimson flame accents. Snappy horizontal skillet swing across the torso with grounded pivot step, warm orange-crimson motion arc, immediate recovery to base pose. | `public/assets/skill-cards/marco-manna/attack_a.webp` |
| `attack_2` | `attack_b` | **Mestolata Bollente** | 3s | Fiery Murcia chef-brawler wielding heavy cookware with deep crimson flame accents. Two-handed overhead boiling-ladle slam downward with heavy squash-and-stretch recoil, fiery ember burst kept strictly inside center square. | `public/assets/skill-cards/marco-manna/attack_b.webp` |
| `stance` | `tactical_a` | **Guardia del Cuoco** | 3s | Fiery Murcia chef-brawler wielding heavy cookware with deep crimson flame accents. Holds heavy pan diagonally like a buckler shield, knees bent low and planted, braced forearm guard. | `public/assets/skill-cards/marco-manna/tactical_a.webp` |
| `support` | `tactical_b` | **Soffritto Rigenerante** | 3s | Fiery Murcia chef-brawler wielding heavy cookware with deep crimson flame accents. Quick one-handed stir-and-steam flourish creating a warm golden rising swirl around shoulders, returns pan neatly to side. | `public/assets/skill-cards/marco-manna/tactical_b.webp` |
| `ultimate` | `ultimate` | **Pentola del Murcia** | 3s | Fiery Murcia chef-brawler wielding heavy cookware with deep crimson flame accents. Deep crouch coil hoisting the giant Murcia pot before a crushing downward smash shockwave, bold comic impact lines, zero camera shake. | `public/assets/skill-cards/marco-manna/ultimate.webp` |

---

## Michele Castaldo (`michele-castaldo` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-castaldo/`
- **Pack Godot collegati:** `michele`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Raffica Lampo** | 2s | Martial brawler with golden electric aura and spiky SS3 flair. Rapid two-beat jab-kick flurry leaning forward from grounded stance, crisp amber kinetic arcs, snapping cleanly back to idle Frame 0. | `public/assets/skill-cards/michele-castaldo/attack_a.webp` |
| `attack_2` | `attack_b` | **Onda del Terzo** | 3s | Martial brawler with golden electric aura and spiky SS3 flair. Two-handed forward ki blast recoil from planted feet, golden-amber energy lance surge forward, clean return to neutral guard. | `public/assets/skill-cards/michele-castaldo/attack_b.webp` |
| `stance` | `tactical_a` | **Postura Elettrica** | 3s | Martial brawler with golden electric aura and spiky SS3 flair. Low martial parry coil with arms crossed in front of torso, tight golden lightning crackle orbiting chest, zero foot slide. | `public/assets/skill-cards/michele-castaldo/tactical_a.webp` |
| `support` | `tactical_b` | **Carica Aura SS3** | 3s | Martial brawler with golden electric aura and spiky SS3 flair. Clenched fists pulled to ribs in a grounded power-up roar, spiky hair lifts slightly with brief golden aura ring, settles back to idle. | `public/assets/skill-cards/michele-castaldo/tactical_b.webp` |
| `ultimate` | `ultimate` | **Furia Super Saiyan 3** | 3s | Martial brawler with golden electric aura and spiky SS3 flair. Aggressive forward coil into explosive three-beat golden lightning uppercut-and-beam climax, high-contrast cel rim highlights, crisp recovery. | `public/assets/skill-cards/michele-castaldo/ultimate.webp` |

---

## Michele e Antonio (`michele-e-antonio` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-e-antonio/`
- **Pack Godot collegati:** `michele`, `antonio`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Scatto Gasato** | 2s | High-voltage hype duo bursting with gold-violet speed energy. Energetic double-dash strike flurry with zippy golden sparks. | `public/assets/skill-cards/michele-e-antonio/attack_a.webp` |
| `attack_2` | `attack_b` | **Carica che Gasa** | 3s | High-voltage hype duo bursting with gold-violet speed energy. High-momentum dual uppercut charge sending violet-gold arcs skyward. | `public/assets/skill-cards/michele-e-antonio/attack_b.webp` |
| `stance` | `tactical_a` | **Sguardo di Sfida** | 3s | High-voltage hype duo bursting with gold-violet speed energy. Confident smirk counter stance with cracking gold-violet static around fists. | `public/assets/skill-cards/michele-e-antonio/tactical_a.webp` |
| `support` | `tactical_b` | **Carica Hype** | 3s | High-voltage hype duo bursting with gold-violet speed energy. Hype chest-bump / fist-pump igniting an electric gold aura pulse. | `public/assets/skill-cards/michele-e-antonio/tactical_b.webp` |
| `ultimate` | `ultimate` | **Overdrive Assoluto** | 3s | High-voltage hype duo bursting with gold-violet speed energy. Absolute Overdrive: blistering three-hit combo with blazing gold-violet speedlines. | `public/assets/skill-cards/michele-e-antonio/ultimate.webp` |

---

## Michele e Bruno (`michele-e-bruno` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-e-bruno/`
- **Pack Godot collegati:** `michele_bruno`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Folata di Classe** | 2s | Disciplined breeze duo pairing nimble guard gestures with calm glacial poise. Clean synchronized forearm gust thrust forward with emerald-cyan wind ribbon, zero foot drift. | `public/assets/skill-cards/michele-e-bruno/attack_a.webp` |
| `attack_2` | `attack_b` | **Brezza Protettiva** | 3s | Disciplined breeze duo pairing nimble guard gestures with calm glacial poise. Twin-palm wind wave push from anchored stance, crisp turquoise-emerald breeze crescent. | `public/assets/skill-cards/michele-e-bruno/attack_b.webp` |
| `stance` | `tactical_a` | **Banco Fortificato** | 3s | Disciplined breeze duo pairing nimble guard gestures with calm glacial poise. Front fighter drops into low shield block while partner reinforces from behind with serene crossed arms. | `public/assets/skill-cards/michele-e-bruno/tactical_a.webp` |
| `support` | `tactical_b` | **Ripasso Curativo** | 3s | Disciplined breeze duo pairing nimble guard gestures with calm glacial poise. Calm synchronized breath exhale raising a soft emerald-cyan restorative ring around both silhouettes. | `public/assets/skill-cards/michele-e-bruno/tactical_b.webp` |
| `ultimate` | `ultimate` | **Compiti Consegnati** | 3s | Disciplined breeze duo pairing nimble guard gestures with calm glacial poise. Coordinated freezing-gale slam locking feet firmly on ground with crystalline emerald-blue cel burst. | `public/assets/skill-cards/michele-e-bruno/ultimate.webp` |

---

## Michele e Marco (`michele-e-marco` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-e-marco/`
- **Pack Godot collegati:** `michele_e_marco`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Colpo da Farmer** | 2s | Relentless farming duo with amber-violet loot glow and energetic swings. Brisk synchronized pickaxe-style swing and palm strike with amber sparks. | `public/assets/skill-cards/michele-e-marco/attack_a.webp` |
| `attack_2` | `attack_b` | **Grind Infinito** | 3s | Relentless farming duo with amber-violet loot glow and energetic swings. Heavy siphoning harvest smash pulling bright golden-emerald motes inward. | `public/assets/skill-cards/michele-e-marco/attack_b.webp` |
| `stance` | `tactical_a` | **Rifugio del Grind** | 3s | Relentless farming duo with amber-violet loot glow and energetic swings. Back-to-back shelter guard surrounded by a warm gold-violet protective arc. | `public/assets/skill-cards/michele-e-marco/tactical_a.webp` |
| `support` | `tactical_b` | **Drop Leggendario** | 3s | Relentless farming duo with amber-violet loot glow and energetic swings. Celebratory rare-drop flourish tossing a glowing golden prism star overhead. | `public/assets/skill-cards/michele-e-marco/tactical_b.webp` |
| `ultimate` | `ultimate` | **Raccolto Scoppiato** | 3s | Relentless farming duo with amber-violet loot glow and energetic swings. Overcharged Harvest: dramatic twin cleave finisher bursting with golden loot sparks. | `public/assets/skill-cards/michele-e-marco/ultimate.webp` |

---

## Michele e Stepan (`michele-e-stepan` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-e-stepan/`
- **Pack Godot collegati:** `michele_e_stepan`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Distorsione 11m55** | 2s | Surreal Casa 11m55 mystic duo bending reality with gold-violet astral waves. Reality-warp palm wave rippling with sharp violet-gold geometric distortion arcs. | `public/assets/skill-cards/michele-e-stepan/attack_a.webp` |
| `attack_2` | `attack_b` | **Pasta e Piselli Astrali** | 3s | Surreal Casa 11m55 mystic duo bending reality with gold-violet astral waves. Astral Pasta e Piselli surge crashing forward as golden-violet mystic shock rings. | `public/assets/skill-cards/michele-e-stepan/attack_b.webp` |
| `stance` | `tactical_a` | **Mura dei Cantini** | 3s | Surreal Casa 11m55 mystic duo bending reality with gold-violet astral waves. Architectural Cantini barrier: translucent gold-violet pillars framing both grounded stances. | `public/assets/skill-cards/michele-e-stepan/tactical_a.webp` |
| `support` | `tactical_b` | **Piegare la Realtà** | 3s | Surreal Casa 11m55 mystic duo bending reality with gold-violet astral waves. Mystic double hand-seal bending a glowing golden-violet halo around the duo. | `public/assets/skill-cards/michele-e-stepan/tactical_b.webp` |
| `ultimate` | `ultimate` | **Crollo delle Mura dell’Anima** | 3s | Surreal Casa 11m55 mystic duo bending reality with gold-violet astral waves. Collapse of the Soul Walls: monumental downward shatter strike cracking reality shards. | `public/assets/skill-cards/michele-e-stepan/ultimate.webp` |

---

## Michele e Ugo (`michele-e-ugo` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-e-ugo/`
- **Pack Godot collegati:** `michele`, `ugo_solo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Light String Combo** | 2s | Competitive Brawlhalla rivals chaining rapid violet-gold signature strings. Blistering three-hit light-string combo with crisp violet-gold slash trails. | `public/assets/skill-cards/michele-e-ugo/attack_a.webp` |
| `attack_2` | `attack_b` | **Sig Spam Brawlhalla** | 3s | Competitive Brawlhalla rivals chaining rapid violet-gold signature strings. Charged heavy signature spam surge bursting forward in three electric beats. | `public/assets/skill-cards/michele-e-ugo/attack_b.webp` |
| `stance` | `tactical_a` | **Spot Dodge & Read** | 3s | Competitive Brawlhalla rivals chaining rapid violet-gold signature strings. Crisp spot-dodge phase crouch with sharp violet silhouette rim ready to punish. | `public/assets/skill-cards/michele-e-ugo/tactical_a.webp` |
| `support` | `tactical_b` | **Salt Boost 1v1** | 3s | Competitive Brawlhalla rivals chaining rapid violet-gold signature strings. Competitive controller-grip rally igniting a bright gold-violet aura spark. | `public/assets/skill-cards/michele-e-ugo/tactical_b.webp` |
| `ultimate` | `ultimate` | **Zero-to-Death Combo** | 3s | Competitive Brawlhalla rivals chaining rapid violet-gold signature strings. Zero-to-Death Combo: relentless four-beat aerial-style juggle strike kept cleanly inside 1:1 box. | `public/assets/skill-cards/michele-e-ugo/ultimate.webp` |

---

## Stepan Maksyimiv (`stepan-maksyimiv` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/stepan-maksyimiv/`
- **Pack Godot collegati:** `stepan_maksyimiv`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Slancio del Guerriero** | 2s | Powerhouse warrior with bold deep-crimson and steel-blue strike trails. Heavy forward shoulder-punch lunge with crisp steel-crimson impact blur, grounded return. | `public/assets/skill-cards/stepan-maksyimiv/attack_a.webp` |
| `attack_2` | `attack_b` | **Carica di Kiev** | 3s | Powerhouse warrior with bold deep-crimson and steel-blue strike trails. Charging cleave strike with both hands driving downward in a blazing crimson-blue arc. | `public/assets/skill-cards/stepan-maksyimiv/attack_b.webp` |
| `stance` | `tactical_a` | **Guardia d’Acciaio** | 3s | Powerhouse warrior with bold deep-crimson and steel-blue strike trails. Planted iron-guard posture with forearms locked tight and subtle metallic glint. | `public/assets/skill-cards/stepan-maksyimiv/tactical_a.webp` |
| `support` | `tactical_b` | **Grido di Guerra** | 3s | Powerhouse warrior with bold deep-crimson and steel-blue strike trails. Chest-thumping war cry raising a sharp fiery-crimson aura column around shoulders. | `public/assets/skill-cards/stepan-maksyimiv/tactical_b.webp` |
| `ultimate` | `ultimate` | **Tempesta Partenopea** | 3s | Powerhouse warrior with bold deep-crimson and steel-blue strike trails. Three-hit Parthenopean storm rush: rising strike, spinning cleave, and ground-shattering slam. | `public/assets/skill-cards/stepan-maksyimiv/ultimate.webp` |

---

## Ugo e Cesarini (`ugo-e-cesarini` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/ugo-e-cesarini/`
- **Pack Godot collegati:** `ugo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Doppia Puntata** | 2s | High-roller Hakari-inspired duo with emerald-gold casino energy and confident swagger. Synchronized quick finger-snap and dash-palm strike with crisp gold-emerald spark accents, instant snap back to dual idle. | `public/assets/skill-cards/ugo-e-cesarini/attack_a.webp` |
| `attack_2` | `attack_b` | **Rullata Jackpot** | 3s | High-roller Hakari-inspired duo with emerald-gold casino energy and confident swagger. Dynamic side-by-side jackpot uppercut punch with emerald energy ring bursting at the fist peak. | `public/assets/skill-cards/ugo-e-cesarini/attack_b.webp` |
| `stance` | `tactical_a` | **Barriera del Casinò** | 3s | High-roller Hakari-inspired duo with emerald-gold casino energy and confident swagger. Back-to-back cool defensive posture projecting a sharp emerald-gold geometric dice barrier arc in front. | `public/assets/skill-cards/ugo-e-cesarini/tactical_a.webp` |
| `support` | `tactical_b` | **Rilancio Febbre** | 3s | High-roller Hakari-inspired duo with emerald-gold casino energy and confident swagger. Playful coin-toss and casino-snap flourish between both fighters, glowing gold prism glint above raised palm. | `public/assets/skill-cards/ugo-e-cesarini/tactical_b.webp` |
| `ultimate` | `ultimate` | **All-In Febbre Pura** | 3s | High-roller Hakari-inspired duo with emerald-gold casino energy and confident swagger. All-in fever rush: synchronized three-hit emerald-gold barrage ending in a triumphant double-point pose inside center 1:1 box. | `public/assets/skill-cards/ugo-e-cesarini/ultimate.webp` |

---

## Umberto Cesarini (`umberto-cesarini` · Essenza: `CAOS`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/umberto-cesarini/`
- **Pack Godot collegati:** `cesarini_solo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Jab Frame-Perfect** | 2s | Tekken God martial master with crisp electric wind god fist crimson-gold lightning. Frame-perfect left-right boxing jab-hook string with tight footwork and sharp electric sparks. | `public/assets/skill-cards/umberto-cesarini/attack_a.webp` |
| `attack_2` | `attack_b` | **Electric Wind God Fist** | 3s | Tekken God martial master with crisp electric wind god fist crimson-gold lightning. Iconic crouching dash into explosive Electric Wind God Fist rising uppercut with jagged golden-crimson lightning. | `public/assets/skill-cards/umberto-cesarini/attack_b.webp` |
| `stance` | `tactical_a` | **Low Parry Divino** | 3s | Tekken God martial master with crisp electric wind god fist crimson-gold lightning. Crisp martial low-parry sweep stance with lead hand open and weight coiled on back heel. | `public/assets/skill-cards/umberto-cesarini/tactical_a.webp` |
| `support` | `tactical_b` | **Soffio del Conflitto** | 3s | Tekken God martial master with crisp electric wind god fist crimson-gold lightning. Sharp martial kata exhale slamming fist into open palm, sparking golden-crimson lightning ring. | `public/assets/skill-cards/umberto-cesarini/tactical_b.webp` |
| `ultimate` | `ultimate` | **Giudizio del Tekken God** | 3s | Tekken God martial master with crisp electric wind god fist crimson-gold lightning. Three-beat Tekken God rising-fist, spinning-kick, and thunder-slam combo strictly inside center 1:1 square. | `public/assets/skill-cards/umberto-cesarini/ultimate.webp` |

---

## Bruno Silvati (`bruno-silvati` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/bruno-silvati/`
- **Pack Godot collegati:** `bruno_solo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Spinta Glaciale** | 2s | Stoic Penguin guardian, ultra-calm grounded posture, glacial emerald-blue ice aura. Minimalist heavy palm shove forward without losing stoic calm, sharp frost shock ring. | `public/assets/skill-cards/bruno-silvati/attack_a.webp` |
| `attack_2` | `attack_b` | **Muro Polare** | 3s | Stoic Penguin guardian, ultra-calm grounded posture, glacial emerald-blue ice aura. Single deliberate foot-stomp raising a jagged glacial ice wall slab straight up in front, zero sliding. | `public/assets/skill-cards/bruno-silvati/attack_b.webp` |
| `stance` | `tactical_a` | **Immobilità del Custode** | 3s | Stoic Penguin guardian, ultra-calm grounded posture, glacial emerald-blue ice aura. Completely immovable crossed-arm guardian posture wrapped in a crisp hexagonal ice barrier. | `public/assets/skill-cards/bruno-silvati/tactical_a.webp` |
| `support` | `tactical_b` | **Indifferenza Suprema** | 3s | Stoic Penguin guardian, ultra-calm grounded posture, glacial emerald-blue ice aura. Slow unbothered exhale dispersing dark sparks into a serene cyan-emerald crystal halo. | `public/assets/skill-cards/bruno-silvati/tactical_b.webp` |
| `ultimate` | `ultimate` | **Calma Eterna del Pinguino** | 3s | Stoic Penguin guardian, ultra-calm grounded posture, glacial emerald-blue ice aura. Absolute calm aura surge: arms open slightly as a towering glacial ring expands and shatters forward. | `public/assets/skill-cards/bruno-silvati/ultimate.webp` |

---

## Il Trio Tarallo (`il-trio-tarallo` · Essenza: `ASSOLUTO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/il-trio-tarallo/`
- **Pack Godot collegati:** `il_trio_tarallo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Raffica del Tarallo** | 2s | Forbidden Astral Triad of Michele, Antonio, and Marco with obsidian-gold prismatic aura. Three-beat staggered relay strike in tight formation with prismatic gold-crimson slash arcs. | `public/assets/skill-cards/il-trio-tarallo/attack_a.webp` |
| `attack_2` | `attack_b` | **Triplo Assalto** | 3s | Forbidden Astral Triad of Michele, Antonio, and Marco with obsidian-gold prismatic aura. Triangular astral beam burst launched simultaneously from all three planted stances. | `public/assets/skill-cards/il-trio-tarallo/attack_b.webp` |
| `stance` | `tactical_a` | **Triade d’Ossidiana** | 3s | Forbidden Astral Triad of Michele, Antonio, and Marco with obsidian-gold prismatic aura. Tight triangle formation projecting an obsidian-gold geometric ward around the trio. | `public/assets/skill-cards/il-trio-tarallo/tactical_a.webp` |
| `support` | `tactical_b` | **Cazzeggio Supremo** | 3s | Forbidden Astral Triad of Michele, Antonio, and Marco with obsidian-gold prismatic aura. Synchronized triad pose igniting an eclipse-gold cosmic halo above the group. | `public/assets/skill-cards/il-trio-tarallo/tactical_b.webp` |
| `ultimate` | `ultimate` | **Allineamento Astrale** | 3s | Forbidden Astral Triad of Michele, Antonio, and Marco with obsidian-gold prismatic aura. Astral Alignment overdrive: converging golden-obsidian star flare into three crisp shockwave impacts. | `public/assets/skill-cards/il-trio-tarallo/ultimate.webp` |

---

## Michele e Cesarini (`michele-e-cesarini` · Essenza: `ASSOLUTO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/michele-e-cesarini/`
- **Pack Godot collegati:** `michele_e_cesarini`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Packet Slice** | 2s | Cyberpunk kernel-glitch duo with sharp obsidian-gold and cyan digital scanlines. Glitch-step double digital slice with crisp cyan-gold angular data shards. | `public/assets/skill-cards/michele-e-cesarini/attack_a.webp` |
| `attack_2` | `attack_b` | **Kernel Breach** | 3s | Cyberpunk kernel-glitch duo with sharp obsidian-gold and cyan digital scanlines. Dual hand-hack gesture firing a jagged cyan-gold hex breach spike forward. | `public/assets/skill-cards/michele-e-cesarini/attack_b.webp` |
| `stance` | `tactical_a` | **Firewall Neurale** | 3s | Cyberpunk kernel-glitch duo with sharp obsidian-gold and cyan digital scanlines. Geometric wireframe cyber-firewall shield projected cleanly in front of crossed forearms. | `public/assets/skill-cards/michele-e-cesarini/tactical_a.webp` |
| `support` | `tactical_b` | **Overclock Glitch** | 3s | Cyberpunk kernel-glitch duo with sharp obsidian-gold and cyan digital scanlines. Rapid terminal-swipe hand motion upgrading a floating golden-cyan holo-rune. | `public/assets/skill-cards/michele-e-cesarini/tactical_b.webp` |
| `ultimate` | `ultimate` | **SYSTEM OVERRIDE** | 3s | Cyberpunk kernel-glitch duo with sharp obsidian-gold and cyan digital scanlines. SYSTEM OVERRIDE: rapid three-beat glitch-blink strike barrage with obsidian-gold impact rings. | `public/assets/skill-cards/michele-e-cesarini/ultimate.webp` |

---

## Bruno e Stepan (`bruno-e-stepan` · Essenza: `ASSOLUTO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/bruno-e-stepan/`
- **Pack Godot collegati:** `bruno_e_stepan`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Pressa di Ghisa** | 2s | Exotic iron-and-sweat titan duo with obsidian-gold raw strength aura. Crushing heavy iron-press punch forward with dense golden-obsidian shock ring. | `public/assets/skill-cards/bruno-e-stepan/attack_a.webp` |
| `attack_2` | `attack_b` | **Ferro e Sudore** | 3s | Exotic iron-and-sweat titan duo with obsidian-gold raw strength aura. Titan overhead barbell-slam strike shaking dust around planted boots. | `public/assets/skill-cards/bruno-e-stepan/attack_b.webp` |
| `stance` | `tactical_a` | **Assetto da Sollevamento** | 3s | Exotic iron-and-sweat titan duo with obsidian-gold raw strength aura. Unshakeable powerlifter brace locked solidly on the ground with obsidian-gold shield glow. | `public/assets/skill-cards/bruno-e-stepan/tactical_a.webp` |
| `support` | `tactical_b` | **Serie Massimale** | 3s | Exotic iron-and-sweat titan duo with obsidian-gold raw strength aura. Max-rep chalk-clap power surge erupting in a sharp golden-obsidian aura ring. | `public/assets/skill-cards/bruno-e-stepan/tactical_b.webp` |
| `ultimate` | `ultimate` | **Oltre Ogni Limite** | 3s | Exotic iron-and-sweat titan duo with obsidian-gold raw strength aura. Beyond Every Limit: earth-splitting twin titan slam with blinding obsidian-gold starburst. | `public/assets/skill-cards/bruno-e-stepan/ultimate.webp` |

---

## Ugo Verola (`ugo-verola` · Essenza: `BREZZA`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/ugo-verola/`
- **Pack Godot collegati:** `ugo_solo`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Click Autofarm** | 2s | Relentless Anime Eternal grinder with sleek emerald-teal speed slashes. Ultra-fast triple-tap speed jab flurry with teal afterimage streaks, crisp return to idle. | `public/assets/skill-cards/ugo-verola/attack_a.webp` |
| `attack_2` | `attack_b` | **Sessione di Farm** | 3s | Relentless Anime Eternal grinder with sleek emerald-teal speed slashes. Siphoning forward thrust drawing teal energy ribbons back toward chest. | `public/assets/skill-cards/ugo-verola/attack_b.webp` |
| `stance` | `tactical_a` | **Scudo AFK Notturno** | 3s | Relentless Anime Eternal grinder with sleek emerald-teal speed slashes. Focused meditative guard with teal aura ring circulating steadily around planted feet. | `public/assets/skill-cards/ugo-verola/tactical_a.webp` |
| `support` | `tactical_b` | **Scala Classifica** | 3s | Relentless Anime Eternal grinder with sleek emerald-teal speed slashes. Quick triumphant rank-up gesture raising a glowing emerald-teal emblem spark above palm. | `public/assets/skill-cards/ugo-verola/tactical_b.webp` |
| `ultimate` | `ultimate` | **Rank 1 Anime Eternal** | 3s | Relentless Anime Eternal grinder with sleek emerald-teal speed slashes. Blinding three-beat speed-blade combo ending in a sharp Rank #1 finger-raise pose. | `public/assets/skill-cards/ugo-verola/ultimate.webp` |

---

## Stepan e Cesarini (`stepan-e-cesarini` · Essenza: `ESTRO`)
- **Cartella immagini carte:** `CardGameAmici/public/assets/skill-cards/stepan-e-cesarini/`
- **Pack Godot collegati:** `stepan_e_cesarini`

| Slot Godot | Carta | Nome Mossa | Durata | Direzione Animazione Google Flow | Percorso Immagine Carta |
|---|---|---|---:|---|---|
| `attack_1` | `attack_a` | **Finta Improvvisa** | 2s | Chaotic trickster duo with sharp violet-gold cross-slashes. Unpredictable feint step into rapid double cross-cut with golden-violet blade arcs, snaps to neutral. | `public/assets/skill-cards/stepan-e-cesarini/attack_a.webp` |
| `attack_2` | `attack_b` | **Fendente Confuso** | 3s | Chaotic trickster duo with sharp violet-gold cross-slashes. Staggered twin diagonal slash smashing downward to shatter enemy guard, crisp violet-amber sparks. | `public/assets/skill-cards/stepan-e-cesarini/attack_b.webp` |
| `stance` | `tactical_a` | **Parata Inaspettata** | 3s | Chaotic trickster duo with sharp violet-gold cross-slashes. Off-beat relaxed parry stance with tilted chin and angled forearms ready for a sharp counter. | `public/assets/skill-cards/stepan-e-cesarini/tactical_a.webp` |
| `support` | `tactical_b` | **Intesa Assurda** | 3s | Chaotic trickster duo with sharp violet-gold cross-slashes. Confused shrug turning into a sudden synchronized fist-bump flash of violet-gold sparks. | `public/assets/skill-cards/stepan-e-cesarini/tactical_b.webp` |
| `ultimate` | `ultimate` | **Rimpatriata Caotica** | 3s | Chaotic trickster duo with sharp violet-gold cross-slashes. Whirlwind double-team cross-slash frenzy culminating in a clean grounded finisher pose. | `public/assets/skill-cards/stepan-e-cesarini/ultimate.webp` |
