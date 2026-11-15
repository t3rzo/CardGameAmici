# Michele Castaldo / Bruno Silvati: prototype playtest

> ARCHIVED / SUPERSEDED, 2026-11-14. The user chose ONLY PASSIVES with a simple normal attack and polished 2D animations/effects. Counter tuning stopped; do not integrate this lab into the main game. The observations below describe the original baseline, not all intermediate local tuning. Before interruption, the latest candidate passed 25 focused tests, typecheck and prototype build; scripted pressure lost 27/100 (Michele starts) and 16/100 (Bruno starts) with Michele passives on. This candidate was not visually rechecked: automatic browser approval review failed due to a usage limit. These results do not validate fun or PvP balance. See [current direction](DIREZIONE-GIOCO.md).

User selected the playable Bruno Silvati with experimental Immobile/Riposta. This is a local rules/decision lab, using existing portraits and current TypeScript damage/passive helpers. It is not a new Godot sprite integration or a replacement of production combat. It never creates a GameProvider, reads/writes storage, or awards rewards.

## Run and play

Run `rtk npm run prototype:build`, then a local Next development server on port3210. The tested direct server command is `rtk proxy node node_modules/next/dist/bin/next dev --port 3210 --hostname 127.0.0.1`. Open http://127.0.0.1:3210/combat-lab/index.html . The lab's standalone HTML bypasses the normal page/save wrapper. Generated lab.js is ignored and must be rebuilt after source changes.

Start with “Il Terzo 2/3 contro Immobile”. Compare Furia, Finta and Scudo, resetting the scenario between choices. Try both seats and the hot-seat mode. Scripted opponents advance only when the dedicated action button is pressed: there are no automatic damage timers. The three script profiles are deliberately simple public-state policies, not competitive AI.

Base fixtures have identical HP300/ATK52/DEF20/SPD40. Michele's existing passives can be toggled separately; equal base statistics do not mean equally strong kits. Criticals are off by default and can be enabled at10% with a repeatable seed, including0. These are not the real collection/gear statistics and are not PvP normalization rules.

## Observations

Browser checks at desktop and390×844 confirmed:

- Furia into Immobile at Il Terzo2/3:51 damage and a Bruno Riposta token.
- Finta from the same start:42 damage, consumes the third hit, removes the stance and grants no token.
- Scudo from the same start: no damage, preserves Il Terzo2/3 and lets the stance expire without a token.
- Earned Riposta in hot-seat:60 damage and one paid action; choosing another action forfeits it.
- Near-KO scenario: Fondatore leaves1HP, SS3 heals189 to190HP, with existing ATK/DEF bonuses.
- Scenario/reset, hot-seat and side controls worked; no captured browser error logs. No physical phone tested.

These demonstrate different consequences and functioning counterplay. They do not establish that people find all three choices fun or that every branch is equally viable.

## Policy diagnostics

[Raw results](combat-lab-policy-results.json):2,400 scripted duels,100 seeds per row, both starting seats, passive toggle on/off, criticals enabled. All completed before the120-action cap.

Important imbalance: Michele's pressure policy won100/100 against each Bruno profile from either starting seat, even without Michele's passives. With Michele's passives enabled, both tested Michele policies won all samples. Mean duration across rows was about10–29 total actions. These deterministic profiles explore only a small slice of legal play, so the results are not human win-rate estimates or proof of a solved game.

Interpretation: the pilot exposes an offense advantage; Bruno's scripted counter setup is readily answered by Feint and costs tempo. Next tuning should examine when Bruno commits to Immobile and whether the earned payoff justifies giving up an attack, rather than changing approved Michele passives by default. Human pacing against the2–4minute goal remains unmeasured.

## Verification

- New combat-lab tests:12 passed, including seed0, stale-version rejection with criticals enabled, immutable input, action ownership, Guard/Feint, Scudo duration, token expiry, lethal hits and Michele passives. Observed initial missing-feature RED, then GREEN; seed regression also RED→GREEN.
- `rtk npm run typecheck`:PASS.
- `rtk npm run prototype:build`:PASS.
- Full `rtk npm test`:492 tests,481 pass,11 fail. Existing checkout failure groups remain in card-access.test.ts (six tests: unowned detail, owned fight button, direct URL ownership, unknown card, ready/zone gate, equipment detail), daily-tasks-ui.test.ts (hub, summon, victory reward notice, claim-button state), and godot-web-package.test.ts (production-phase fixture symlink EPERM). None is in the new lab tests; runtime files involved in those groups are unchanged.
- Full production build not rerun: the previously recorded Godot runtime integrity problem is outside this local lab and no merge/deploy is being attempted.
- Final independent review found no Critical/Important issue. Seed0 parsing was corrected and the requested stale-command/RNG case added. Generic action descriptions were also corrected so Bruno's buttons do not claim Michele's Il Terzo.

No commit, push, merge or deployment. Existing uncommitted strategy/proposal notes preserved. Next: human playtest feedback, then one bounded counter/tempo tuning pass; no claim of ranked balance or proven fun.
