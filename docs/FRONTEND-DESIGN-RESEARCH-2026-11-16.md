# Frontend redesign research — 2026-11-16

Status: research and proposed art direction. No production UI has been redesigned in this step.

## Brief and decisions from the user

Study strong public GitHub game frontend examples, apply the lessons to CardGameAmici, and completely replace the current visual design through successive steps. The user has no particular reference game and delegates the visual direction: it should feel appropriate to a gacha card game.

This is a presentation redesign. The current turn based game, normal attacks, automatic passives, roster identities, save data, costs and probabilities remain the foundation. Existing asset approval and separate-body requirements for duos/trios still apply.

The previously approved destination is the **whole game in Godot**, including Hub, collection, equipment and summoning. The current React/Godot integration is transitional. See [PRODUCT.md](../PRODUCT.md) and the [approved migration design](superpowers/specs/2026-10-31-godot-migration-design.md); its later duo-body correction supersedes the historical single-fighter wording.

Research acceptance: identify the best-fit implementation reference, inspect actual source rather than star counts, explain useful patterns and unsuitable borrowings, audit the existing frontend, and define a concrete first design slice. This document is a research handoff, not an approved implementation specification.

## Recommendation

**Study GDQuest OpenRPG first for Godot battle presentation.** Supplement it with Mindustry for event feedback, Wesnoth for fighter/passive inspection, for feedback and inspection. The user rejected the Wish Simulator reference on 2026-11-16; it is excluded from the design. No single repository supplies both the architecture and the visual identity this game needs.

The proposed identity is **an illustrated collection of the Amici, with a bold anime battle presentation**. Large recognizable portraits, collectible frames, distinct rarity treatments, a generous arena, and short character-specific passive reveals should make the game recognizable. The UI should communicate ownership, readiness, anticipation and reward with very little explanatory reading.

This is a new composition and visual grammar, rather than a palette adjustment to Risonanza. Keep useful existing portraits, arenas and approved fighters; change how the player sees and uses them.

## GitHub source study

Sources were inspected on 2026-11-16. Branch links are live and can change. Descriptions below distinguish source behavior from proposed applications to Amici.

| Priority | Repository | Why study it | Boundary |
|---|---|---|---|
| 1 | [GDQuest OpenRPG](https://github.com/gdquest-demos/godot-open-rpg) | Godot 4 turn based battle UI and scene composition | Teaching demo/work in progress, not a finished gacha product |
| 2 | [Mindustry](https://github.com/Anuken/Mindustry) | Serialized feedback and primary game actions | Different engine, genre and information density |
| 3 | [Battle for Wesnoth](https://github.com/wesnoth/wesnoth) | Comparable fighter summaries and passive inspection | Learn hierarchy, not its tactical/modal interaction model |

### OpenRPG: presentation components and responsive feedback

The [combat scene](https://github.com/gdquest-demos/godot-open-rpg/blob/main/src/combat/ui/ui_combat.tscn#L117) separates effect labels, battler entries, descriptions and action menus. Its [battler entry](https://github.com/gdquest-demos/godot-open-rpg/blob/main/src/combat/ui/battler_entry/ui_battler_entry.gd#L7) responds to stat changes; its [life bar](https://github.com/gdquest-demos/godot-open-rpg/blob/main/src/combat/ui/battler_entry/ui_life_bar.gd#L15) cancels the prior tween before animating to the new HP target. [Hover and keyboard focus](https://github.com/gdquest-demos/godot-open-rpg/blob/main/src/combat/ui/action_menu/ui_action_menu.gd#L57) share feedback.

Apply: independently reusable fighter summaries, passive indicators and action controls; animate resolved host state; give every input method equivalent focus/inspection. Keep one normal attack action and automatic passive feedback. Its active action menus and combat rules do not fit Amici. [MIT source license](https://github.com/gdquest-demos/godot-open-rpg/blob/main/LICENSE); check [asset credits](https://github.com/gdquest-demos/godot-open-rpg/blob/main/CREDITS.md) separately. Its [README](https://github.com/gdquest-demos/godot-open-rpg/blob/main/README.md) currently requires Godot 4.7.2+.

### Mindustry: give each event a readable moment

[HudFragment](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/ui/fragments/HudFragment.java#L729) serializes icon/text notifications and removes them when the relevant state disappears. [MenuFragment](https://github.com/Anuken/Mindustry/blob/master/core/src/mindustry/ui/fragments/MenuFragment.java#L196) gives Play a primary position and groups secondary choices.

Apply: avoid simultaneous passive banners; show cause, effect and consequence in a controlled presentation sequence. Clear transient UI on encounter exit/reset. Keep the next game action dominant. Do not adopt its industrial look, RTS density or long toast interval. [GPL v3 source](https://github.com/Anuken/Mindustry/blob/master/LICENSE): study the pattern and implement Amici's presentation independently.

### Wesnoth: compare combatants and inspect details on demand

The [attack dialog](https://github.com/wesnoth/wesnoth/blob/master/data/gui/themes/default/dialogs/unit_attack.cfg#L8) uses opposing fighter previews and [linked size groups](https://github.com/wesnoth/wesnoth/blob/master/data/gui/themes/default/dialogs/unit_attack.cfg#L266). Its [preview pane](https://github.com/wesnoth/wesnoth/blob/master/src/gui/widgets/unit_preview_pane.cpp#L282) exposes compact special names with descriptions in tooltips.

Apply: mirrored portrait/name/HP/status regions with comparable sizes. A passive gets a recognizable icon, short state and counter; tap, click or focus reveals the trigger and effect. Do not reproduce weapon-selection dialogs or probability tables. [License information](https://github.com/wesnoth/wesnoth/blob/master/README.md#license) distinguishes GPL v2+ source and media licensing.

### Considered but not selected as the main reference

[db0/godot-card-game-framework](https://github.com/db0/godot-card-game-framework) has a useful [enlarged card viewer](https://github.com/db0/godot-card-game-framework/blob/main/src/core/CardViewer/CVPreviewPopup.gd), but the inspected source uses Godot 3 syntax and centers on hand/deck interactions. Amici is a character collection and turn based duel game. Importing a deckbuilder framework would add the wrong interaction model. Its [AGPL v3 license](https://github.com/db0/godot-card-game-framework/blob/main/LICENSE) is another reason to study rather than import it casually.

## What exists in this project

These findings come from source inspection, plus direct viewing of the forest arena and Mario art. A rendered live UI inspection was not completed: the local browser preview attempts failed. Layout criticism below is therefore source-based, not a claim of screenshot/playtest validation.

| Surface | Current owner and evidence | Redesign implication |
|---|---|---|
| Hub/summon | [Risonanza.tsx](../components/redesign/Risonanza.tsx), header/rail/featured carousel | Recompose around the selected Amico and next activity; remove duplicate navigation choices |
| Collection/gallery | [CollectionView.tsx](../components/CollectionView.tsx), [CatalogFrame.tsx](../components/redesign/CatalogFrame.tsx) | Make collectible portraits and selection dominant; put detailed comparisons in inspection |
| Battle HUD/commands/results | [Battle.tsx](../components/Battle.tsx), [BattleCommands.tsx](../components/BattleCommands.tsx), [BattleRewards.tsx](../components/BattleRewards.tsx) | Arena, HP, turn, passive state and command need one composition |
| Godot live view | [live/main.gd](../godot/live/main.gd), [GodotBattleView.tsx](../components/GodotBattleView.tsx) | Godot currently presents arena/fighters/cues; host owns rules, commands, rewards and saves |
| Godot prototype | [main.gd](../godot/main.gd), [battle_scene.gd](../godot/battle/battle_scene.gd) | Old standalone prototype still exposes obsolete active commands; do not treat it as the current gameplay spec |

The real battle HUD currently follows the iframe in a long vertical sequence. The iframe also introduces a separate wrapper treatment in [godot-battle.css](../components/redesign/godot-battle.css). Risonanza's web typography/panels and the live Godot labels do not share one component/theme system. Changing only Godot colors will leave most of the frontend untouched.

The [live allowlist](../lib/godot-battle.ts) currently supports Ugo e Cesarini/Michele against Matteo/Mario in Foresta/Città. The 25-card gameplay roster does not imply 25 integrated Godot animation sets. The [cast coverage](../art/passive-cast/README.md) records unfinished master/animation work; five native passive FX families are not yet connected to the live bridge. Do not make visual redesign acceptance depend on finishing every sprite first.

Reusable material: photographic card portraits; existing rarity identities; approved fighters/footwork; six illustrated arena environments and boss variants; transformation/beam effects; Anton/Bangers fonts. The viewed forest is bright, detailed pixel artwork: let it occupy space and keep controls on opaque, quiet backplates so the scenery cannot erase text.

## Game design lessons applied to Amici

The existing loop is collect → prepare owned card/equipment → choose an unlocked zone → press Attacca each turn → observe automatic passives and enemy response → understand result/rewards → collect or fight again. **This is not an autobattler.**

Most preparation decisions concern card identity/passives, effective equipment stats and zone difficulty. During battle, the UI should explain the player's current action, next passive threshold and the result of the last exchange. Do not imply a new action-selection system with empty skill slots.

Three design pillars:

1. **The Amici are the stars.** Portrait identity leads collection and summons; existing separate fighter bodies and character-specific effects lead combat.
2. **Every effect has a readable cause.** Condition → trigger → effect → HP/status consequence → next turn. Animation makes the approved rules legible.
3. **Every screen makes the next step obvious.** Prepare, fight, inspect a result, use a reward. Present existing progression accurately.

The five playable zones unlock by player level, not campaign-node completion. Boss chance is independent; do not draw a guaranteed boss track. Training has no rewards/penalty/daily progress. Player XP progression is distinct from card statistics. Results must distinguish awarded rewards, potential drops and save failure. These are information requirements, not changes to game rules.

## Proposed art direction — designer's recommendation

### Composition, material and color

- Treat cards as collectible objects: deliberate frame hierarchy, portrait crop, nameplate, rarity emblem and a clear selected/owned/new state. Reserve highly animated treatment for a reveal or meaningful rarity moment.
- Use compact illustrated menu controls with firm silhouettes, inset highlights and selected-state depth. Avoid repeating a generic rounded panel around every item.
- Keep a quiet ink frame around saturated arena art. Use warm ivory for high-priority text/panels, coral for the main action, and sky blue for focus/selection. Gold belongs to meaningful rarity/reward accents rather than every border.
- Proposed base tokens: ink `#14213B`, warm ivory `#F3EAD3`, action coral `#ED624D`, focus sky `#54B8E8`, secondary slate `#526681`, reward gold `#EDC35A`. These are a concept palette; contrast still needs checking in actual screens.
- Preserve all eight existing rarity names and their established color associations from [rarity.ts](../lib/rarity.ts). Add emblem/frame-shape differences and written names so color is never the only cue. Do not replace them with imported star tiers.

### Type, icons and motion

- Proposed type pair: Anton for short names/headlines/actions, Figtree for readable body text, stats and passive explanations. Anton already exists in Godot; Figtree is already used by the web shell. Verify the Godot font asset/import when implementing; no font has been added here.
- Use a small consistent icon family for battle, collection, summon, HP and passive conditions. A passive icon must be supported by a name/state rather than requiring memorization.
- Keep idle UI calm. Use motion for selection, attack impact, a passive becoming ready, a reveal and a reward. Respect reduced effects and presentation speed; do not change authoritative combat timings to accommodate decoration.
- Never require hover. Details must work with tap and keyboard focus. Keep a visible focus state and legible disabled/busy states.

### Screen targets

| Screen | Desired composition | Information that must remain honest |
|---|---|---|
| Hub | Featured/selected Amico, prominent Combatti, clear Evoca/Collezione destinations, compact account resources | Show the real available zone/player progress, not a permanently hardcoded forest message |
| Collection | Portrait-led card grid, rarity/ownership filters, generous selected-card inspection, equipment comparison | Owned/locked/new/duplicate states; actual effective stats and passive conditions |
| Summon | One featured-art stage, permanent-pool details, exact currency/cost controls, reveal followed by results | Featured artwork does not mean boosted odds; skip changes presentation only |
| Battle | Mirrored fighter summaries framing one large arena; compact passive progress; prominent Attacca; secondary escape/options | Real turn/lock state, current/max HP, exact counters and no active-skill menu |
| Results | Clear outcome, earned XP/Fragment/items, saving status and one prominent continue action | Rewards already credited vs pending/failed; distinguish training and defeat |

Proposed battle layout for the first design study:

```text
┌ Zone / boss identity ───────────── Turn state ─────────── Options ┐
│ Portrait · name · HP                           HP · name · enemy │
│ Passive counter                              Current status     │
│                                                                 │
│                  LARGE ILLUSTRATED ARENA                         │
│          player fighter                  enemy fighter          │
│                 brief passive/impact feedback                    │
│                                                                 │
│ Inspect passive              ATTACCA               Fuggi         │
└─────────────────────────────────────────────────────────────────┘
```

This is a hierarchy sketch, not pixel geometry. On a narrow portrait viewport, retain HP/turn/action without shrinking the entire desktop layout; establish a separate compact composition. Keep the full landscape arena where appropriate. Safe areas, visible detail overlays and physical touch behavior require actual device checks.

## Native Godot destination and transitional implementation

**Selected destination, already approved:** native Godot Hub, collection, equipment, summons, battle HUD and results. Build the first visual benchmark around reusable Godot Control scenes and a shared Theme. The current frontend audit identifies what content and states must survive; it is not a recommendation to build another permanent React skin.

**First playable transition:** the native battle HUD may initially consume the existing host-authoritative snapshots while the approved migration advances. Real native commands/passive indicators need an explicitly designed input/event bridge and accessible equivalent; existing live Godot has neither a command HUD nor complete passive state. Define that small boundary before implementation. The renderer must never infer triggers from HP deltas, run a competing resolver or duplicate reward/save authority. Label any synthetic visual fixture clearly and keep it separate from real progression.

**Alternatives considered:** a composed HTML HUD over the current arena is a smaller immediate change but retains the split frontend the user already chose to leave behind; do not make it the finished redesign. Rebuilding every native screen and porting persistence/rules simultaneously would create unnecessary migration risk; use the approved staged replacement. The visual design targets the full native destination while each gameplay/save port remains its own verified lot.

For later native UI work use reusable Control scenes, Containers and a shared Theme resource rather than per-label overrides. See official Godot guidance for [themes](https://docs.godotengine.org/en/stable/tutorials/ui/gui_using_theme_editor.html), [focus/navigation](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html) and [multiple resolutions](https://docs.godotengine.org/en/stable/tutorials/rendering/multiple_resolutions.html). Maintain Compatibility/web constraints and existing safe-area handling.

## Proposed sequence

1. **Visual benchmark:** show a concrete battle-screen design for Michele versus Matteo in Foresta, using existing portraits/fighters/map. Establish card/HUD/action/passive states and a compact layout. Review the composition before extending it.
2. **Playable native battle slice:** apply that composition to the existing supported encounter with Godot HUD components and an explicitly scoped transition bridge. Cover ready, resolving, passive trigger, transformation, victory/defeat, pause/details, loading and fallback states. Preserve current rules and timings; do not reuse the obsolete active-command prototype as the gameplay model.
3. **Preparation and result:** connect the selected card/equipment/zone screen and reward screen to the same visual system. Prove one complete prepare → battle → result loop.
4. **Hub and collection:** extend the proven hierarchy to the wider shell and portrait-led card browsing. Keep navigational destinations faithful to existing features.
5. **Summon:** rebuild banner, x1/x10 actions, skippable reveal and result summary in that visual language. Preserve odds, cost and one-time reward settlement.
6. **Coverage and polish:** extend across rarities/roster/support fallbacks, integrate completed approved cast assets in their own lot, and check desktop/mobile/device behavior and reduced effects.

Each step is a bounded reviewable lot. The total redesign is the destination; this list is not permission to add game systems or silently finish every later lot in one session.

## Acceptance for the first playable slice

- The arena, HP, turn, passive progress and primary action form one coherent viewport at the agreed desktop and phone-landscape sizes.
- A new player can identify whose turn it is, whether Attacca is available, and why a shown passive activated. This needs human observation, not only automated tests.
- Damage/heal feedback agrees with the resolved host events and existing contact/reveal timing; reset/exit cannot leave stale banners.
- Tap/keyboard details, reduced effects, pause/resume, loading and fallback remain usable. Narrow portrait layout has no clipped critical controls; physical phones remain a separate acceptance check.
- No save, roster, economy, odds or combat rule changes. No unsupported fighter is shown as a different character.
- Run targeted checks appropriate to the changed files plus visual inspection. Documentation-only research needs no runtime test suite.

## Work completed and limits

Completed: source study of three retained principal references and one excluded framework; focused frontend/game-loop audits; direct review of existing arena and fighter art; proposed gacha identity and phased application.

Historical research-stage limits (superseded for the preview by art/frontend-design/README.md): new mockup, product code, native UI migration, cast-wide animation integration, runtime visual/device verification, merge, push or deploy. The working tree already contained unrelated user changes; they were not included in this research. No repositories/assets/dependencies were imported and no paid generation was started.
