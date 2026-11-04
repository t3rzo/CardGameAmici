# Godot real-progression integration — evidence

Status2026-11-04: design/plan approved, Native execution in progress. Live integration implemented and local QA running; no public change yet.

- User explicitly stopped further animation refinement, requested integration with the active site, and selected real progression before a separate public demo.
- Approved design: `docs/superpowers/specs/2026-11-03-godot-live-progression-design.md`. Independent read-only builder check: nothing important left. Executable plan: `docs/superpowers/plans/2026-11-03-godot-live-progression.md`.
- Graphify index4f7b06e was consulted for routing/save boundary; owning `components/Battle.tsx`, `lib/game/battle.ts`, active timeline and data were checked in the current checkout. Ownership/zones and equipment snapshot already run in `Battle`; `finish` guards the single `applyBattleOutcome` call. This remains the authority for the first live2D renderer.
- GitHub connector fetched `main` at `4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f` (Merge Vercel Web Analytics integration). Desktop `main` matches that baseline and has existing dirty files; those were only inventoried, not modified.
- Read-only `vercel inspect https://gachamico.vercel.app` with CLI64.7.0: production `dpl_HP8Q6wH4KLKjW7dDMMfunGsm9GF4`, Ready, project `gachamico`, existing team `gacha-card-game-friends`; alias points to `https://gachamico-q6fwrldbl-gacha-card-game-friends.vercel.app`. This command did not deploy or change settings.
- `vercel.json` still has `git.deploymentEnabled:false`. Existing projectId/orgId were verified from the original checkout's non-secret project link, not altered. No credentials or personal save data were read.
- Design/plan/progress checkpoint commit: `4be077c`; prototype code/art remains uncommitted in the isolated worktree, preserved for the next execution checkpoint. `git diff --check` passed for documentation.

Pending: user plan review, implementation/test evidence, release review and public verification. Physical iPhone/Android evidence is still unavailable; do not label the earlier synthetic mobile milestone accepted.

## Local execution2026-11-04

- Task1 adapter/reply guards and lifecycle: RED missing implementation, then GREEN. Real stats are selected explicitly without save/currency objects; cue coin/slot masking uses the source300/1500/2100/2700ms beats. Renderer cannot submit commands or settlements.
- Task2 live scene: RED missing renderer and malformed slot, then GREEN. Empty/silent startup, own-parent/window/origin/session guard, monotone revisions, actual arbitrary HP/stats, hidden suspension, and no rewind on mid-domain join. All Godot suites PASS (1043rule vectors plus shell/presentation/live). Packaging tests missing/corrupt/traversal RED→GREEN; public runtime verifies9files and the build checks hashes without a server Godot install.
- Task3 targeted Node84/84 and typecheck PASS. Synthetic-store observation around settlement matches classic win/defeat/training outcomes. New lifecycle duplicate-ready/stale-attempt/disposal test RED→GREEN. The browser host is a disposable copy at3193; real Battle.tsx and the renderer component are copied from this branch, with a separate visible QA toolbar/gate. Synthetic level20 save owns Ugo and equips Corazza da Combattimento; QA-only catalogue ATK1 prolongs passive traces.
- Browser real-data proof: parent and Godot both425maxHP with the30HP armor bonus, Matteo160HP in Foresta and260HP in Città. Repeated taps delivered one3damage hit. Switching classic→2D retained419/425HP and151/160HP with no progression change. Source auto-scroll was disabled only in active2D after a double tap moved the view toggle under the pointer; subsequent repeat input kept2D active.
- Controlled unsupported-WebGL branch exercised in the QA export only: fallback unlocked classic action with425/425 and260/260 unchanged, then retry restored the same scene. No production capability flags modified. Browser warning/error log was empty in the successful view check.
- Real victory in2D: XP0→60, Fragment100→126 and daily win0→1 exactly once; result displayed base35XP+25boss and16FF+10boss, one potion/no equipment. Next naturally selected Mario encounter retained classic mode. Weak35HP QA fixture then lost via the normal response: XP60→54, currency126 and daily win1 unchanged. Successful flee returned to summoning with126FF.
- Reward capture: `/Users/afppar017/.codex/visualizations/2026/10/31/01a19200-49a2-7073-9bfe-134e7bb5011f/godot-live-victory-20261104.png`.

## Final review and verification

One fresh whole-branch review (gpt-6-astra) identified four Important cases; all fixed in one pass with RED→GREEN tests: authoritative Trappola simultaneous-KO result, active WebGL context loss, direct Next build bypassing npm prebuild, and elapsed-pose/domain replay on first synchronization. Shared build verification moved into the Next production phase; no server Godot installation is needed. Copied Bangers license line endings and generated HTML EOF normalized to satisfy whole-range whitespace checks.

Actual browser after fixes: Trappola0/35 and0/5 correctly announces defeat; `WEBGL_lose_context` returns classic with no alert, unchanged progression and ready action. Responsive844×390 and740×360 inspected; landscape frame cap240px, flee measured44px after correcting42.6px. Portrait390×844 retains425/425 vs160/160. Card-not-owned and City level1 locks show no renderer frame. Real five-attack Ultima trace:413/425HP, enemy145, Fortuna75; Testa cost170/heal182 reaches425/425 and jackpot in Godot.

The IAB browser reports document.hidden=false even when another tab is selected; no native background/resume pass is claimed. Active-time pause, independent loading/visibility reasons and frame suspension pass automated tests. Physical iPhone Safari/Android remain pending.

Final code checks: `npm test`468/468, `npm run typecheck`, `npm run build`, Godot `--suite all` (shell/rules1043vectors/presentation/live),9file package integrity and whole-range `git diff --check` PASS. Runtime id `a6286413ce769b5a`, raw total approximately48MiB. Hub/summon generated HTML contains no runtime URL/preload. No publication performed before these checks.

Production upload preparation found147MiB source and119MiB gzip versus the existing Hobby100MiB CLI upload cap. Existing Vercel GitHub link verified: t3rzo/CardGameAmici, repo1307016462, branchmain. Release will use manual API deployment from pinned verified GitHub SHA on the existing project, leaving automatic Git deployments disabled and billing unchanged. Public API schema confirms GitHub gitSource supports ref/repoId/sha.

Screenshots: `godot-live-victory-20261104.png` and `godot-live-arena-844x390.png` under the task visualization directory recorded above. Public rollout verification follows after the single push; no second notes-only push.
