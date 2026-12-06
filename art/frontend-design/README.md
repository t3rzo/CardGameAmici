# Native Godot battle design — review preview

2026-11-16. **Visual prototype for user review; not integrated gameplay.**

The user approved proceeding with the full native battle-screen design and rejected the Wish Simulator reference. The retained studies are OpenRPG, Mindustry and Wesnoth. The new preview uses Amici's portraits, existing detailed pixel fighters and arena art; no external artwork or dependencies were added.

## Review

Open [the screenshot gallery](preview/index.html), or inspect [desktop](preview/battle-ready.png), [phone composition](preview/mobile-ready.png), [passive](preview/battle-passive.png), [transformation](preview/battle-transformation.png) and [victory](preview/battle-victory.png).

The captures are **rendered by Godot 4.7.2 Compatibility/OpenGL**, not HTML mockups. The HTML file is only a viewer for the native captures. Desktop 1600×900 and compact 900×1600 canvases each include 11 states: ready, passive trigger, transformation, enemy turn, preparation, details, escape confirmation, pause, loading, victory and defeat. Preparation is a summary placeholder, not the completed preparation screen.

## What changed visually

- One illustrated arena framed by portrait/stat cards, with fighters kept visible.
- Ink/teal backplates, ivory type, mint HP, coral action and restrained gold highlights.
- Persistent turn badge, HP numbers, comparable stats and readable automatic passive progress.
- A distinct common-rarity badge on Michele; gold is used for selection/passive emphasis, not a claim that the card is legendary.
- A primary normal attack command with secondary passive inspection and escape.
- Separate compact composition with essential controls preserved.
- Result, pause, details and passive/transformation presentation studies.

## Run locally

From the repository root (use the installed Godot executable path):

```powershell
rtk proxy .tools/godot-4.7.2/Godot_v4.7.2-stable_win64_console.exe --path godot res://design/battle_preview.tscn
```

Add `-- --compact` for the compact layout. The desktop footer switches review states and forest/city scenarios; Attacca shows a synthetic passive state with the command disabled during resolution. All 11 states are available in the screenshot gallery. This is a visual demonstration, not an encounter simulation. The actual project startup/main scene is unchanged.

For deterministic PNG output add `-- --capture-all --output=<absolute-existing-directory>`; add `--compact` to capture the compact set. The capture path must be a writable existing directory. Fixed-resolution SubViewports ensure phone captures are not limited by desktop monitor height.

## Verification and limits

- Native import/render completed and both sets of 11 PNG captures were produced. The first captures exposed a TextureRect minimum-size problem and desktop-window clamping; both were corrected and captures rerun.
- Visually inspected desktop/compact ready, passive and result compositions; corrected enemy portrait crop to retain the face.
- No gameplay resolver, economy, reward or save access exists in this preview; sample HP/stats/rewards are explicitly synthetic.
- Existing fighter/arena files and main/live scenes remain untouched. The Michele portrait is an unchanged copy of `public/images/Michele Castaldo.png`; enemy portrait uses a nondestructive AtlasTexture crop.
- This prototype uses the local Segoe UI/system font for body text and the existing Anton asset for display. A bundled body font is still needed for cross-platform typography parity.
- Sandbox blocks the default Godot user shader-cache/editor-settings directory. Rendering succeeds without shader caching; logs retain this environment warning. No security settings were changed.
- Interactive pointer/keyboard routing, focus order, phone touch/safe areas, web export/performance and real combat/event parity remain unverified. The capture loop verifies renders, not these behaviors.
- No merge, push, deploy, new character generation or next migration step was performed. Review the visual result before integrating it.
