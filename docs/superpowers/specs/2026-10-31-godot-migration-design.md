# CardGameAmici — full Godot web migration

> **Aggiornamento utente 2026-11-05:** le carte duo avranno entrambi i personaggi visibili in arena. Questa decisione sostituisce ovunque il precedente fighter unico; sprite e animazioni distinti verranno prodotti personaggio per personaggio nella fase successiva. La carta conserva le regole di combattimento esistenti.

Status: design and milestone-1 plan approved by the user on 2026-10-31; Native implementation in progress. Pixel-art target frame/representative duo fighter also approved; device validation pending.
Date: 2026-10-31. Inspected source baseline: `4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f`.

Milestone 1 implementation plan: [first Godot browser battle](../plans/2026-10-31-godot-first-battle.md), approved for Native execution.

## Intent and confirmed decisions

Move the whole game to Godot while preserving turn-based card combat and existing progression. Deliver it as a browser game that works well on phones, with landscape combat, detailed pixel fighters, cinematic card effects and a changing arena.

The user selected Godot for the whole game, not only battles embedded in React. There is one fighter per card, including duos. Portraits/cards and fighters are separate visual representations. The user's mockup is the authority for the combat composition, not a finished visual style: player panel left, arena/fighters centre, enemy panel right, actions below. Mobile panels may collapse to preserve the arena; that responsive arrangement is a proposal, not a separately approved comp.

Current enemies have no domains. Only specifically defined arena-changing abilities affect the arena; future rare enemy domains are outside this migration's initial scope. New enemy passives, runes, skill trees and classes require their own rules/design. Do not infer approved mechanics from labels in the sketch.

## Approaches

| Approach | Tradeoff | Decision |
| --- | --- | --- |
| Keep React and add Phaser/PixiJS | More direct TypeScript reuse and a smaller visual port; retains the current web-oriented workflow | Earlier alternative; user chose Godot instead |
| Godot battles with existing React menus | Preserves menus and progression UI, but splits the game between two application systems | Explicitly declined in favour of the whole game in Godot |
| Whole game in Godot | Consistent scene/editor workflow; requires porting rules and rebuilding screens, with early mobile browser validation | User-selected destination |

Within the selected destination, staged replacement was proposed by the author and the design/first milestone were approved by the user on 2026-10-31. Keep the current app intact during development, prove one complete battle, then port persistence and the remaining game systems through their own plans. Current authorization is to plan milestone 1.

## Proposed technical direction

Use a pinned stable Godot 4 release, typed GDScript, the Compatibility renderer and single-threaded web export initially. Select and verify the exact release/export templates at implementation start. Godot owns all gameplay, UI and progression; a minimal HTML/JavaScript host may bridge browser APIs such as file upload/download, visibility and time-zone formatting. That host is not a retained React game UI.

Godot's official web documentation currently requires WebAssembly/WebGL 2.0, describes mobile/Safari caveats and does not support Godot 4 C# web export. Native-app performance is not evidence of browser performance. A PWA/offline mode is a separate future decision, not implied by “web app”.

## Behaviour and presentation boundaries

| Part | Responsibility |
| --- | --- |
| Data catalogue | Cards, skills, passives, equipment, enemies, zones, descriptions and asset references; preserve canonical identifiers/save references |
| Combat resolver | Authoritative turn state, damage, cooldowns, status effects, passive order, arena state and outcome; no dependence on sprite animation timing |
| Presentation sequence | Consume ordered combat events to animate fighter, card, arena, sound and HUD; block duplicate input while a committed action is presented |
| Application state | Collection, currency, inventory, equipment ownership, dailies and progression, with validated persistence boundaries |
| Godot scenes | Hub, summoning, gallery, collection, equipment, battle, results and save/recovery controls |

Model the combat resolver as state + command + controlled random inputs -> next state + ordered events. Port the actual action orchestration in `components/Battle.tsx`, not only the pure helpers: it currently coordinates multiple passive systems, action counts, shields, traps, defeat checks and timing. Establish the existing trigger order with fixtures before designing any extensible passive registry. No simultaneous rebalance.

Presentation examples: attack announced, fighter attacks, hit/status shown, passive card cut-in, transformation, arena transition, input restored. This is an event vocabulary proposal, not a newly agreed rule sequence. Player and future enemy abilities should use the same event/trigger machinery. Cancelling or shortening presentation must not replay damage, rewards or random rolls. Mandatory phase timing that is part of an existing rule remains explicit in combat state; purely visual timing stays in presentation. Pause/resume and navigation cleanup must not duplicate callbacks or consume hidden turns.

Treat arena state as explicit data linked to defined combat effects. A domain can alter background layers, lighting, particles and audio while its existing mechanics remain authoritative. Restore the correct scene when its rule-defined state ends. Preserve the existing Ugo domain/jackpot/rest state distinctions; do not invent domain clashes or generic “latest domain wins” rules.

## Visual and interaction direction

- Use one pixel fighter per side for the initial battle, with readable silhouettes and consistent pixel scale. Approximately 96–128 source pixels in height is an initial art experiment, not a quality guarantee or approved size.
- Produce a style frame before a full animation set. The user approves the representative single fighter for Ugo e Cesarini, the enemy fighter, arena and card/HUD relationship. Match the existing character identities with supported reference artwork.
- Initial animation coverage: idle, attack, skill, hit reaction, defeat and the necessary Ugo domain/jackpot presentation. Distinct timing and poses must read clearly at actual phone size. A final asset schedule depends on the approved style frame.
- Keep card portraits/UI readable independently of pixel fighters. Separate world rendering scale from UI text scaling; handle wide phone ratios, browser bars and safe areas. Maintain touch targets of at least 44 logical pixels as an author-proposed baseline.
- Preserve input/mute/volume settings, support reduced effects and avoid presenting every routine passive as a long unskippable interruption. Exact cinematic durations and skip controls are builder proposals for review; existing rule outcomes must stay unchanged.
- Provide a rotate-to-landscape prompt in portrait when needed. Browser orientation/fullscreen controls are enhancements; essential controls must work without assuming an orientation lock succeeds.

## Source map and reuse

| Existing source | Migration use |
| --- | --- |
| `lib/data/{cards,skills,passives,enemies,zones,equipment}.ts` | Convert data into validated Godot resources or generated JSON; no new identifiers or values by inference |
| `lib/game/battle.ts`, `player-actions.ts`, `shield.ts`, `trap.ts`, `*-passives.ts`, `components/Battle.tsx` | Port formulae plus orchestration; translate meaningful test vectors and ordering cases |
| `lib/game/gacha.ts`, `banner-rates.ts`, `store.ts`, `state.ts` | Preserve pull costs/rates, atomic currency/reward behaviour and progression semantics |
| `lib/game/equipment*.ts`, `daily-tasks.ts` | Preserve ownership/usable assignments and Europe/Rome daily reset/claim rules |
| `lib/save.ts`, `storage.ts`, `backup.ts`, `migrate.ts`, `tab-lock.ts` | Specify compatible import, recovery, persistence failure and multi-tab behaviour |
| `public/images`, `public/audio`, `public/sounds`, `public/video` | Reuse supported media, build pixel fighter art separately and audit video conversion |
| `tests/ugo-cesarini-passives.test.ts`, `battle*.test.ts`, `gacha.test.ts`, `save.test.ts`, `backup.test.ts`, `equipment-ownership.test.ts`, `daily-tasks.test.ts` | Behavioural references; the JavaScript test runner itself is not portable to Godot |

The current Ugo cinematics include `public/video/ugo-domain-hands.mp4` and `ugo-hakari-reference.mp4`. Godot's built-in video player supports Ogg Theora rather than MP4. Prototype playback/quality/loading on mobile before selecting conversion, a sprite sequence or a small browser video bridge. Keep original media untouched. Do not assume the previously upscaled/interpolated video gains new native detail in the port.

## Salvataggio preservation

The current canonical save is version-1 JSON under browser localStorage key `cardGame`, with backup import/export and recovery keys. It includes player progress, currency, collection, equipment, inventory, daily claims/progress and welcome-bonus state. Audio/browser preferences may live outside this payload and need an explicit inventory during the persistence stage.

The first combat milestone uses synthetic in-memory data only, with no real-save writes, reward settlement or production origin. For the later persistence port, the proposed initial handoff is explicit JSON backup export/import. Do not assume Godot's IndexedDB-backed `user://` files can automatically read the old app's localStorage, especially on another origin.

Validate format/version/size and preserve numeric/identifier semantics before importing. Create and verify a recoverable copy before replacing an existing Godot save; rejected or unsupported input leaves current data intact. Retain the source backup and old browser keys. Persistence failure must prevent paid pulls/equipment transactions from committing visible economic changes, matching current safeguards. Test browser reload durability, async filesystem synchronization and two-tab conflict behaviour explicitly. Do not permit the old and new apps to mutate a shared save concurrently.

Keep the version-1 interchange schema initially where compatible. A future schema change requires separate approval, recovery and round-trip tests. Test the Europe/Rome day boundary and daylight-saving cases using a browser time-zone bridge or an equally verified solution; Godot local device time alone is not the existing rule.

## Proposed milestones and acceptance

1. **Prove the hardest representative battle.** An isolated Godot web build with Ugo e Cesarini represented by one fighter against Matteo Iazzetta, as in the sketch. Use the existing Foresta enemy/rule data, not new enemy passives. Include turn controls, a readable enemy panel, attack/hit/defeat, card cut-in, domain/arena transition, relevant Ugo phases and repeatable replay/reset. A test-only deterministic fixture exercises domain/jackpot without changing normal odds. No production salvataggi or economy writes. Approve a style frame before production animation work.
2. **Port data and persistence foundations.** Validate catalogue export, save import/export/recovery, currency atomicity, equipment ownership, clock/day behaviour and cross-tab protection against synthetic fixtures. This is a separate lot from the combat/UI port.
3. **Rebuild the application screens and remaining parity.** Port Hub, summoning x1/x10 and reveals, gallery, collection, equipment, progression, dailies, zones, training, results and remaining existing character rules. Preserve currently available behaviour before proposing new runes/classes/skill trees or enemy mechanics. Load content by scene/encounter rather than preloading the entire catalogue's heavy media.
4. **Validate a replacement candidate.** Complete parity checks, real-device browser QA, content/asset review and recoverable save transfer rehearsal. A public switch or deployment is a separate authorization; retain the old app/source for recovery.

For milestone 1, passing means an exported web build runs complete battles on physical iPhone Safari and Android Chrome in landscape, not only the Godot editor/desktop emulation. Record device/OS/browser and the actual available viewport. Check load-to-play, responsive touch controls, text legibility, sound unlock/mute, scene transitions, background/resume, repeated battles and visibility/input cleanup. If devices are unavailable, mark mobile validation pending; do not declare this milestone accepted.

Target smooth 60-fps presentation with measured frame timing during the heaviest domain sequence; allow a proposed reduced-effects 30-fps mode that preserves clarity and timing. These are draft targets pending named test devices and baseline measurement. Record download size, cold-load time and peak memory as well as frame pacing; set numerical loading/memory budgets after the first measured export, not by claiming untested guarantees. A reduced-effects mode must not change battle results. Deterministic action/random-input fixtures must yield the same combat state/outcome with full, reduced or shortened visual playback.

## Boundaries, remaining decisions and approval

This is the whole-game destination design, not an executable implementation plan. The next deliverable after design approval is a plan for milestone 1 only. Confirm the exact engine version, working Godot/export tooling and current source revision then. If the source has advanced, record which changes enter the parity baseline; do not silently port a stale or moving target.

The builder may choose internal filenames, node organisation, data conversion format and test harness within these boundaries. The user still approves the pixel-art style frame, the representative duo fighter design and any new gameplay rules. Final menu styling, exact sprite dimensions, cinematic lengths and device budgets remain staged decisions, not blockers to planning the first milestone. New enemy passives do not need to be invented to validate the port.

No dependency installation, Godot project scaffolding, product code, schema change, merge, push or deploy is included in this documentation task. Existing dirty files in the Desktop checkout are preserved. Design work is isolated on `work/godot-migration-design`.

## Official references checked on 2026-10-31

- [Godot web export and mobile limitations](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html).
- [Godot supported scripting languages](https://docs.godotengine.org/en/stable/getting_started/step_by_step/scripting_languages.html).
- [Godot animation tools](https://docs.godotengine.org/en/stable/tutorials/animation/introduction.html).
- [Godot built-in video formats](https://docs.godotengine.org/en/stable/tutorials/animation/playing_videos.html).
