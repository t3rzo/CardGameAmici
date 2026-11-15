# Passive-only roster: first measured balance pass

The main combat still offers normal attacks and automatic passives. No active moves, new passives, save/economy changes, paid assets or publication. The three underperforming kits received targeted adjustments; Michele's approved rules and Ugo's gambling mechanics remain unchanged.

## Changes and intended identity

| Character | Decision | Identity |
| --- | --- | --- |
| Michele Castaldo | No numerical change | Third-hit rhythm and SS3 comeback; reference kit, not a target every other kit must copy. |
| Michele e Bruno | Brezza40% of actual HP lost, cap10% max HP (was25%/8%). Compiti stays3attacks and+20%ATK/DEF. | Steady preparation and recovery; still cannot heal a lethal hit or bank recovery. |
| Stepan e Cesarini | First3hits+50% (was30%); Rimpatriata heals30% max HP once (was20%). Same15% self-damage on actual enemy HP removed. | Faster risky opener, then ordinary attacks; retains weakness in long fights. |
| Antonio Marino | Canine activation strictly below40% HP (was30%). Other values unchanged. | Alternating pressure and a usable earlier comeback window; no invulnerability. |
| Ugo e Cesarini | No numerical change | Variable dice/ramp/domain/slot/jackpot. Automatic Ultima retains its survivable-cost gate and dangerous deadline. |

## Measured outcomes

Two runs of16,000 fights each:80rows ×200dispersed deterministic seeds. The offline diagnostic imports production helpers and follows main combat order; it is not runtime authority or another playable laboratory. The same helper output is deterministic. Three controlled opponents, equal-stat and unequipped collection-stat tests with both starting seats, plus one selected normal enemy and boss in each of the first two real zones using natural initiative. Raw data: [before](passive-balance-before.json), [after](passive-balance-after.json).

Selected comparisons, not human win-rate estimates:

| Fixture | Before | After |
| --- | ---: | ---: |
| Equal stats, duo starts against pressure: wins/200 |0|102|
| Equal stats, duo starts against endurance: wins/200 |0|70|
| Equal stats, Stepan starts short fight: average attacks |6.72|5.91|
| Real Forest boss, unequipped Stepan, enemy starts: wins/200 |83|200|
| Equal stats, Antonio starts against pressure: wins/200 |38|78|

All sampled fights finished within120turns. Michele/Ugo rows are identical before/after. With the opponent starting, tuned duo pressure wins20/200 and Antonio8/200: initiative remains consequential. Stepan still loses the equal-stat pressure/endurance samples; his strength is a faster short opening, not universal endurance. Ugo's long equal-stat trials include11automatic Ultima deadline losses/200; its risk is preserved and needs player feedback. Unequipped common cards still struggle in City, while mythic Ugo's real base stats are much stronger. These fixtures do not establish progression tuning, gear fairness, normalized 1v1 balance, or a universal winning kit.

## Real-component playthroughs

Existing QA server with exclusively in-memory storage, equal300HP/52ATK/20DEF and controlled RNG. Zero-critical fixtures intentionally differ from the statistical report. Added a regression comparing the five complete browser outcomes to diagnostic traces with `crit:false,random:()=>.99`:

| Character / fixture | Complete observed result |
| --- | --- |
| Michele / pressure |9attacks, victory117HP; third-hit and SS3 sequences preserved. |
| Duo / short |7attacks, victory206HP; first reply300→272, Brezza→283; Compiti on third attack. |
| Stepan / short |6attacks, victory223HP; first3hits60 with9self-damage each, later90HP Rimpatriata once. Preview60–90 agrees with actual60. |
| Antonio / pressure |8attacks, defeat by simultaneous KO; canine at108/300HP, extra action, bleed and expiry observed. |
| Ugo / pressure |7attacks, defeat, enemy33HP; positive dice/ramp but failed opening checks, no invented guaranteed jackpot. |

No personal save was read or modified by these tests. These are agent-operated playthroughs; no human fun, accessibility comfort or physical-device acceptance is claimed. Existing animations/FX were exercised, not replaced.

## Reproduce and play

Diagnostic: `rtk proxy node --import tsx scripts/passive-balance.ts`.

In-memory main-component QA: `rtk proxy node -e "process.env.QA_PORT='3215';require('./scripts/qa-michele.cjs')"`.

Play each complete fixture: [Michele](http://127.0.0.1:3215/?card=Michele%20Castaldo&balance=pressure), [duo](http://127.0.0.1:3215/?card=Michele%20e%20Bruno&balance=sparring), [Stepan](http://127.0.0.1:3215/?card=Stepan%20e%20Cesarini&balance=sparring), [Antonio](http://127.0.0.1:3215/?card=Antonio%20Marino&balance=pressure), [Ugo](http://127.0.0.1:3215/?card=Ugo%20e%20Cesarini&balance=pressure). Reload resets only the fixture. Optional balance=endurance supplies the third controlled matchup. The server must be running locally.

Verification: three targeted tuning regressions observed RED→GREEN;120focused tests passed, then the new fifth-browser-parity regression plus the other3diagnostic checks passed (4/4); typecheck passed. Independent scoped review: no P1/P2. No full suite/production build/merge in this local balance batch. Notes and previews updated with the new values.

Next human playtest: try short and pressure fights for each kit, then report whether the duo's preparation feels rewarding, Stepan's opening is worth its HP cost, Antonio gets a useful comeback, and Ugo's automatic wager feels exciting or unfair. Depth currently comes from character/equipment choice and passive interactions, not additional combat commands.
