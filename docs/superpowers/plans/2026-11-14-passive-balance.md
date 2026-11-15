# Five-character passive balance pass

User authorizes playtesting and tuning the five existing passive characters, normal attacks only. Preserve Michele's approved values/animations, character identities, saves/economy and turn-based resolution. No active commands, new passives, sprite production, publishing or dependencies.

Core loop remains choose character/equipment, attack once when ready, read automatic effects, retry another matchup. This pass targets readable differences: Michele comeback/third hit, duo steady recovery/preparation, Stepan risky opening, Antonio alternating pressure/low-life burst, Ugo variable ramp/gambling. Scripted outcomes measure pacing and dominance, not human fun or PvP fairness.

- [x] Offline diagnostic imports production helpers and follows main event order. Three controlled profiles, both initiative orders, dispersed seeds; collection sensitivity plus four actual early-zone encounters. Five completed browser traces match the diagnostic with zero crits and controlled RNG.
- [x] Baseline16,000fights; three kit corrections: Brezza40%/cap10%, Stepanopening50%/heal30%, caninethreshold40%. Three regressions observed RED→GREEN; Michele/Ugo rows unchanged.
- [x] After16,000fights,120focused tests and typecheck PASS; added browser-parity test and diagnostic4/4PASS. All five main-component fights completed with in-memory save; independent review noP1/P2. [Results, raw data and human play links](../../PASSIVE-BALANCE-PLAYTEST-2026-11-14.md). No human/PvP balance acceptance claimed.
