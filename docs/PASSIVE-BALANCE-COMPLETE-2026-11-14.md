# Local passive balance passes completed

The user delegated the remaining passes. Used rpg for damage/threshold analysis, game-design-core for kit differentiation and trade-offs, and game-feel for presentation boundaries. Combat remains turn-based: normal attacks and automatic passives for the five current passive identities. This is completed local PvE balance work; it is not a claim of human enjoyment, device acceptance or ranked fairness.

## Final roster

| Character | Retained identity and final rule |
| --- | --- |
| Michele Castaldo | Third-hit rhythm, Fondatore and SS3; approved numbers and sprite animations untouched. |
| Michele e Bruno | Steady preparation; Compiti after3attacks, +20%ATK/DEF; Brezza40% actual loss capped10%maxHP next turn. |
| Stepan e Cesarini | Risky short opening: first3hits+50%, self-cost15%actual enemyHP removed; one30%maxHP recovery below50%. Long-fight weakness retained. |
| Antonio Marino | Alternating15/30%ATK, canine comeback below40%HP, two-turn buff/first-turn extra attack and bleeding. |
| Ugo e Cesarini | Variable dice/ramp/domain/slots/jackpot. Ultima keeps its50/50coin,40%maxHP cost, curse and two-turn deadline, but waits until a feasible finishing window. |

No further blanket buffs were justified by the later sweeps. Common unequipped cards are not expected to match mythic stats or clear late bosses. Preserving differences in rarity and intended matchup strengths is deliberate; economy, equipment bonuses and enemy stats were not retuned.

## Ugo's automatic-wager correction

The old HP-only automatic gate could force heads while the enemy was too healthy to defeat before the deadline. It now also requires enemyHP within two estimated jackpot hits, and skips an already active jackpot. The estimate uses equipped base ATK plus accumulated ATK and jackpot80%, the real enemy defense and production damage formula, neutral dice and no criticals. It excludes domain/pair/die buffs that heads replaces. No RNG, state or actions are consumed by checking it. The HUD and resolver use the same calculation. Negative dice, retaliation and tails still carry risk: the estimate is not a guaranteed victory. No new command was added.

Same200-seed equal-stat endurance samples:

| Initiative | Wins before→after | Ultima deadline losses before→after |
| --- | ---: | ---: |
| Player first |148→158/200|11→0|
| Enemy first |144→153/200|8→0|

The other four characters' rows in the 80-row comparison are exactly unchanged. Earlier tuned values are documented in [the first pass](PASSIVE-BALANCE-PLAYTEST-2026-11-14.md).

## Final checks

- 16,000 comparison fights before and 16,000 after this correction, plus 60,500 holdout fights: 540 synthetic rows and 65 actual zone/character rows, 100 seeds each. Synthetic scales 0.5/1/2; starting HP 15/40/100%; player critical chance 10/25%; both initiative orders; three controlled opponents. Enemy crits remain the production default 10%.
- Actual encounter sweep includes every enemy/boss combination in all five real zones, natural initiative, current unequipped collection stats. Scaling fixtures are sensitivity tests, not verified equipment builds or normalized PvP.
- No unfinished matches within120turns, invalid numeric outcomes, negative returned HP or HP above maximum in holdout cases. The holdout produced74heads activations and zero deadline losses; this observed sample does not eliminate the mechanic's risk.
- 126 focused tests PASS, including original passive behavior, new projection boundaries, cost/life/KO gates, shared HUD estimate, five previous complete browser-trace regressions, stress coverage, feedback accessibility and Godot cue preservation. Typecheck PASS. Independent review: no P1/P2; reviewer also ran 12 focused tests independently.
- Real Battle component with in-memory save: far target5000/96window remained unused and normal attack dealt21; close target70/96 started coin once despite double-click, resumed attack53, returned turn at99HP/enemy17, then a negative-die attack28 won with99HP before the deadline. Console errors empty. Main game saves were not touched.
- Existing900ms event feedback and reduced-motion behavior retained; no further shake/flash added. Missing Godot fighter sprite sets remain separate asset work. Physical devices and human comfort/enjoyment are unverified.

Data: [final comparison and holdout summary](passive-balance-final.json); full holdout matrix is reproducible with `rtk proxy node --import tsx scripts/passive-stress.ts`. Comparison: `rtk proxy node --import tsx scripts/passive-balance.ts`. Prior comparison before finisher gate: [data](passive-balance-after.json).

## State of delivery

Publishing verification,2026-11-15: full suite525/525, typecheck and production build PASS. Windows fixture path matching and the obsolete Antonio HUD expectation were corrected. The packaging test now resolves dependencies through its workspace parent without privileged symlinks. Godot runtime LF bytes are pinned in `.gitattributes`; integrity hashes remain unchanged. GitHub-only publication authorized, Vercel Git deployments disabled. Superseded playable Guard/Feint lab source is excluded. Remote SHA/status verification follows the single push. The next authorized work is the remaining roster, in a separate batch.

Code, tests and project memory updated locally. No commit, push, deployment, new paid media or schema migration. No production build/full suite was run for this unmerged batch; the focused checks above cover the change. No further numerical pass is queued without a concrete regression or new playtest finding. Future multiplayer, market/trading and ranked remain separate projects.

To inspect the main component safely, run `rtk proxy node -e "process.env.QA_PORT='3216';require('./scripts/qa-michele.cjs')"` and open [the in-memory fixture](http://127.0.0.1:3216/?card=Ugo%20e%20Cesarini). In QA controls, “QA Ugo Testa” tests the far-target wait; “QA Ugo finale automatico” tests the new finishing window. These are synthetic QA controls, not gameplay commands.
