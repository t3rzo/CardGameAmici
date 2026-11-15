# Michele / Bruno Silvati combat lab

> SUPERSEDED / stopped by the user's final 2026-11-14 decision: normal attack + ONLY PASSIVES with dedicated 2D animations/FX. Do not continue counter tuning or integrate this experiment. See ../../DIREZIONE-GIOCO.md.

Goal: locally playable, disposable-state turn-based pilot of the approved shared Guard/Feint and experimental Bruno Silvati counter kit.

Spec: docs/COMBAT-SYSTEM-PROPOSAL-2026-11-14.md. User explicitly selected Bruno Silvati with experimental Immobile/Riposta.

Architecture: pure TypeScript state/command reducer reusing current damage, Scudo and Michele passive helpers; a standalone browser lab under public/combat-lab bypasses the normal save provider. Current production authority is TypeScript; no second Godot rules implementation, sprite generation or production-combat replacement in this slice. Existing portraits provide the temporary 2D presentation.

Files: lib/game/combat-lab.ts (rules), tests/combat-lab.test.ts, prototype/combat-lab.ts (DOM controls), public/combat-lab/index.html and lab.css, tools/build-combat-lab.mjs. Generated lab.js is rebuilt locally. PROGRESS records outcomes.

Constraints: no storage, rewards, collection or network mutation; no new dependencies; all Bruno labels say Bruno Silvati and experimental signatures are marked. Default equal stat fixtures; separate toggle uses Michele's approved passives. One action per turn; no Rapidità in the pilot. Candidate guard35%, feint80%, riposte150%, Furia150%, Scudo+30%/two hits, heal20%, cooldowns2/3/4. Clear no-critical fixture mode and optional seeded10% criticals. AI is explicitly stepped and has pressure/counter/support profiles; hot-seat enables human playtesting. No claim of proven fun from bot simulations.

Review focus: reject stale/out-of-turn/dead actions without RNG mutation; stance and token expiry; Feint versus an already earned token; lethal hits/SS3; reset and scenario changes must never touch salvataggi.

- [x] Add failing interaction tests for turn ownership, guard/feint, counter token and cooldowns.
- [x] Implement immutable createLab/actLab/legalLabMoves/chooseLabMove with explicit actor states and seeded RNG.
- [x] Add tests for Michele third-hit/Fondatore/SS3 and deterministic policy matchups; run targeted tests and typecheck.
- [x] Build browser controls with presets (opening, third-hit versus stance, earned riposte, low HP), side switch, last-action explanation, visible cooldowns, history and reset.
- [x] Verify browser desktop/mobile, run policy comparisons and record evidence/limits. Do not merge/push/deploy this prototype automatically.

Result: local prototype and browser interactions verified;12 new tests pass, full suite481/492 with11 existing checkout failures, typecheck/bundle PASS.2,400 policy duels expose a strong Michele offense advantage; human fun/pacing remains to be tested. See docs/COMBAT-LAB-PLAYTEST-2026-11-14.md.

Ruling: use the current checkout on a new work branch, preserving existing uncommitted review/proposal notes. User authorized a prototype and execution; proceed inline without an additional plan-approval round.
