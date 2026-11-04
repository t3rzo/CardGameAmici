# Godot Live Progression Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Native execution was already selected; preserve that choice. Steps use checkbox syntax for tracking.

**Goal:** Present real Ugo e Cesarini–Matteo battles in Godot while keeping the existing site's commands, progression and reward settlement authoritative.

**Architecture:** React `Fight` retains the natural encounter, real equipment-derived stats, RNG, active timeline, controls and result dialog. A one-way typed presentation adapter streams visible snapshots/cues to a dedicated silent Godot renderer; the frame can report readiness/failure only. The player opts into2D, with a recoverable return to the same classic encounter.

**Tech Stack:** Existing Next15/React19/TypeScript, Godot4.7.2 standard single-threaded Compatibility web export, current Node/Godot test runners. No new dependency.

**Spec:** `docs/superpowers/specs/2026-11-03-godot-live-progression-design.md` (user approved2026-11-03).

## Global Constraints

- Existing canonical application/GitHub `main` verified at `4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f`. Work in the existing isolated `work/godot-migration-design`; preserve Desktop dirty files and existing uncommitted approved prototype work.
- Only Ugo e Cesarini against naturally selected Matteo in Foresta/Città is supported initially; preserve actual ownership, level/zone checks, real stats, skill pair and encounter probabilities. Never force the5% boss draw.
- `Fight` and `applyBattleOutcome` remain authoritative. No persistent-schema change, real-save QA writes, RNG use or reward/command submission from the frame. Audio remains owned by the site.
- Do not create/refine animation art; reuse the approved8-frame sheets and arena. Final whole-game Godot migration remains a later stage.
- User approved preparing/publicly integrating this verified lot on the existing site. Keep `git.deploymentEnabled:false`; no project/domain/credential changes. A single final merge/push/manual release follows verification. Physical-device/mobile acceptance remains pending without actual device evidence.
- Copy uses «salvataggio»; touch controls remain at least44px. Godot assets load only after opting into2D.

## Review Focus

1. Late frame readiness, stale snapshots and StrictMode remounts must not restart the encounter, advance hidden turns or settle twice.
2. Coin/slot information must appear at the source reveal beats; the renderer must never reveal future HP/results or replay old effects after reconnect.
3. Switching view/failing WebGL while hidden must retain pause reasons, HP, RNG draw count and eventual normal reward settlement.
4. Equipment and zone-specific Matteo stats must reach the scene from the current real encounter, never the prototype's fixed395/160 fixture.
5. A public build missing/bypassing its integrated package must fail verification, while a runtime loading failure allows the player to keep the same classic encounter.

## File map and contracts

- `lib/godot-battle.ts`: pure support predicate, typed presentation selection and envelope validation; imports data/types and cosmetic helpers only, never a store or save writer.
- `components/GodotBattleView.tsx` and `components/redesign/godot-battle.css`: lazy frame lifecycle, readiness/timeout/return controls, same-origin/source checks and active snapshot streaming. No battle commands or rewards.
- `components/Battle.tsx`: local wiring around existing action/impact/render points; retains all authority and existing controls/result. No unrelated refactor.
- `godot/live/main.gd`, `godot/live/main.tscn`: dedicated read-only renderer, reusing fighter/arena and manifest; never starts the synthetic resolver or plays its audio.
- `godot/main.gd`, `godot/export_presets.cfg`: integrated export feature selects the live entry without changing the standalone prototype.
- `tools/godot/package_web.mts`, `public/battle-2d/<content-id>/` and an asset manifest: package exactly the release runtime files and integrity hashes. Build verification checks presence/consistency; production build does not require Godot installation.
- Tests: `tests/godot-battle.test.ts`, `tests/godot-web-package.test.ts`, `godot/tests/test_live.gd`, existing battle/reference/reward/training suites; runner includes live suite. Plan/progress/review notes travel with their owning commit.

## Task 1: Define a presentation-only real-battle adapter

**Interfaces:** `supportsGodotBattle(cardName:string, enemyName:string, zoneId:string):boolean`; `selectGodotSnapshot(input:LiveBattleInput, nowMs:number):LiveBattleSnapshot`. Input contains the actual player/enemy metadata/stats, visible HP/turn/phase, current skill/cooldown, active pause/outcome and a bounded cue list. `LiveBattleSnapshot` carries only those presentation fields and displayed cue payloads. `GodotPacket` has `protocol:1`, `session:string`, `revision:number`, `type:'snapshot'`, `snapshot`; frame replies are `ready` or `error`. Define discriminated cue payloads for attack/skill/hit/dice/domain/slot/jackpot/coin/death; no arbitrary data/store object.

- [x] Write `tests/godot-battle.test.ts`: support exact pair/zones, reject unsupported pairs; supplied upgraded HP/ATK and Città Matteo260HP are retained; input is immutable; coin heads and changed HP are not selected before the source300ms reveal, slot digits stop only at1500/2100/2700ms; adapters consume no RNG/write no store. Message guard rejects wrong origin/window/session/protocol/type, negative/nonmonotone revisions, unbounded/malformed payloads and any `victory`/reward/command message.
- [x] Run `node --import tsx --test tests/godot-battle.test.ts`, observe failure for missing adapter/contract, then implement the declared types/functions and bounded guards in `lib/godot-battle.ts`.
- [x] Run the new suite plus `tests/godot-reference.test.ts`; expected PASS. Run `npm run typecheck`. Record exact results and commit `feat: define real battle Godot presentation protocol` together with the approved prototype checkpoint required by the adapter's renderer assets; describe checkpoint contents separately in progress.

## Task 2: Render host-owned battles and package the web runtime

**Interfaces:** live scene `accept_packet(packet:Dictionary)->bool` rejects stale/wrong sessions/revisions and updates cosmetic state only; `set_host_hidden(value:bool)->void` freezes visual time. It uses host `nowMs` and cue start/duration for visual progress. The session is supplied in the iframe URL fragment (ephemeral identifier, no player data). It reports `{protocol:1,session,type:'ready'|'error'}` to its parent, never an outcome. `package_web.mts --source godot/build/integrated --destination public/battle-2d` copies only exported HTML/JS/WASM/PCK and needed runtime files into a content-addressed directory; `--check` validates the public manifest and file hashes without Godot. Export preset `Integrated Web` adds `live_battle` feature; the main entry chooses the live scene before any synthetic scene initialisation.

- [x] Write failing Godot live tests: scene starts empty/silent, accepts the real encounter snapshot, reflects arbitrary player HP and Matteo260HP, exactly two correctly identified fighters; stale/session-mismatched packets cannot replay a punch/domain; hidden snapshots freeze motion; reconnect in the middle of a cinematic uses current progress without restarting it. No resolver/RNG/save/audio is created. `--suite live` must fail before the scene exists.
- [x] Implement the live entry using existing fighter/arena assets and a safe web callback. Hide standalone menus/HUD/reset. Parent owns HUD/actions; use source phase and cosmetic cue progress for movement/arena/card/video. Start the silent clip only for a newly arriving domain cue; when joining mid-clip show its current static domain/title state rather than rewinding combat or pretending video seek works.
- [x] Write packaging tests using a temporary fake export: missing required file, altered hash and path traversal fail; complete runtime packages and validates; package exposes no test files and the live runtime exposes no prototype demo controls. Implement packaging and a build verification script wired before `next build`, keeping Godot an offline tool. Run tests RED→GREEN, then import/export using the known local Godot binary and matching templates.
- [x] Run `--suite all`, the packaging/adapter tests and `--check`; expected PASS. Review package size and paths; commit `feat: render and package host-owned Godot battles`.

## Task 3: Connect the existing combat flow without a second progression path

**Interfaces:** `GodotBattleView` receives `getSnapshot:()=>LiveBattleSnapshot`, `getNow:()=>number`, an encounter session ID and `onPauseChange:(reason:'godot-loading',paused:boolean)=>void`; it validates only ready/error responses from its own frame. `Fight` emits bounded monotone presentation cues at existing action/hit points and selects visible snapshots from `b.current`/source visual events. A set of pause reasons coordinates document visibility and optional2D loading with the existing `BattleTimeline`; final disposal still cancels the original clock. No imperative renderer command can call attack/skill/finish.

- [x] Add tests to the pure lifecycle/adapter harness: duplicate ready/old-frame error cannot unpause or submit anything; loading timeout or switching classic preserves encounter/session and state; visibility plus loading resumes only when both reasons clear; exit clears pending frame callbacks. Test the existing settlement through a synthetic `BattleProgress` store for victory/defeat/flee/training and compare with the classic path—one result and unchanged counters/RNG.
- [x] Implement lazy opt-in2D/loading/retry/classic controls, sandboxed same-origin frame and typed window-message validation. Stream latest visible snapshot at a bounded rate (20Hz suffices), with revision/session checks; unmount stops streaming/listeners. No frame before opt-in. Keep the ordinary React controls and result dialog outside the frame.
- [x] Wire only the supported natural pair in `Battle.tsx`; actual equipment-derived stats and zone-selected enemy are passed through. Suppress duplicate legacy visual effects while2D is active, keeping source audio/timers authoritative. Restore classic on runtime failure without remounting `Fight` or consuming RNG. Add CSS for landscape/readable load states and44px controls; preserve unsupported encounters.
- [x] Run targeted adapter/lifecycle, battle, equipment-ownership, rewards, training and Ugo tests plus typecheck. Browser QA uses a disposable host/copy with synthetic save/RNG, not personal data: ownership locks, zone stats, victory, defeat, flee, double tap, Ultima/slot reveal, hide/resume, failure/retry, classic↔2D and navigation. Record observed state/reward parity; commit `feat: connect Godot scenes to live combat progression`.

## Task 4: Review, verify and integrate the working release

**Interfaces:** release evidence lives in `docs/superpowers/reviews/2026-11-03-godot-live-progression.md`; public main/production alias is the existing CardGameAmici/gachamico project, not a new preview project. Deployment must include the verified packaged runtime.

- [ ] Verify no real save API call in renderer/adapter, exported standalone menus are absent in live mode, and cold Hub contains no eager WASM/PCK request. Inspect desktop and844×390/740×360 landscape plus failure/visibility cases. Physical iPhone Safari/Android tests are pending unless a named device is actually available; document this and keep2D optional.
- [ ] Finish the entire branch's fresh-context review under Native execution, including the pre-existing standalone rule port/assets. Give the reviewer both designs, this plan, original plan's Review Focus and all ledger rulings. Fix Important/Critical findings with failing regression first, one fix pass, then green affected suites. Do not spend the review on further animation polish.
- [ ] Stop local Next dev servers before one final repository suite/typecheck/build plus all Godot suites/package check and `git diff --check`. Use `node --import tsx --test tests/*.test.ts` only if the equivalent `npm test` CLI remains blocked by sandbox IPC; record the exact command. Ensure existing production features and user Desktop edits are preserved.
- [ ] Commit code/tests/progress together. Reconfirm GitHub main and disabled Git deploys; merge `--no-ff` preserving history, push main once and publish manually to the existing Vercel project using its verified configuration. This integration was requested/approved; no extra publication question unless new consequential scope/approval rejection requires it.
- [ ] Verify remote SHA, READY/production alias and actual public runtime HTTP/MIME/hash checks; perform public read-only load and return/classic check without writing personal saves. Record limitations, local recovery/reference and no claim of complete whole-game migration. Report the active site link and how to reach the first supported real encounter.

## Self-review and handoff

Spec coverage: Task1 defines one-way visible data; Task2 prevents synthetic authority and ships verifiable assets; Task3 retains the real ownership/stats/skills/reward path and lifecycle; Task4 supplies release/recovery evidence and an independent review. Shared interfaces match between tasks. Later catalogue expansion, save-porting and full Godot menus are outside this lot.

Native method is preserved from the user's prior selection. User continued on2026-11-04 after the plan review request; Native execution proceeds without another method choice.
