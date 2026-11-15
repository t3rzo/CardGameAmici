# Turn-based combat: strategic review — 2026-11-14

> Historical review. The user's final 2026-11-14 direction is a 2D turn-based game with a normal attack and ONLY PASSIVES, with polished animations/FX. Active move kits and combo/counter proposals here are superseded; retain useful observations about existing passives. See [current direction](DIREZIONE-GIOCO.md).

Status: review and proposals only. No combat rules, code, salvataggi or economy changed. Uses the installed `rpg` and `godot-gdscript-patterns` skills; the creative exploration below also uses the newly installed `game-design-core`. Future multiplayer, auctions/trading and ranked remain goals; this review does not implement them.

## What the current game actually offers

- Most characters receive two random skills per encounter; four cards have fixed pairs. Only the current skill is selectable. Using it rotates to the other, and a shared cooldown locks both: [selection](../components/Battle.tsx#L133), [current skill](../components/Battle.tsx#L284), [rotation](../components/Battle.tsx#L849), [fixed pairs](../lib/data/skills.ts#L24).
- Generic commands are Attack, the current skill and Flee. There is no universal Guard or separate special-move command. Ugo has the additional conditional Ultima Puntata; Michele's Il Terzo/Kamehameha remains a passive-triggered empowered attack, not another freely selectable button.
- The six shared skills are Furia, Scudo, Rapidità, Colpo Critico, Rigenerazione and Trappola. Cooldown decreases after a basic attack and an enemy response, despite the UI describing it in turns. Scudo intentionally counts enemy responses; Ugo effects count owner turns. These are distinct existing rules, not interchangeable units.
- Enemies currently auto-attack using their statistics. They do not choose from tactical attack/support/debuff kits: [enemyTurn](../components/Battle.tsx#L615).
- Existing character identities are worth preserving: Michele times every third direct hit; Antonio alternates offensive-skill bonuses and has a low-HP window; Michele/Bruno mixes action categories; Stepan/Cesarini trades early damage for self-damage; Ugo manages escalating luck, risk and temporary forms. Antonio can currently roll a pair without the offensive Furia required to use Popolano.

## Measured action costs

Illustration using the real damage helpers and current unmodified Michele/Mario statistics. No equipment, passives, random criticals, transformations or other effects. These are local comparisons, not complete-duel win rates.

| Sequence/effect | Current result | Strategic implication |
| --- | --- | --- |
| Two basic attacks | 38 total damage | Baseline for two actions. |
| Colpo Critico, then attack | 29 total damage | Setup sacrifices damage and still exposes the player to responses. It needs a useful timing window or additional payoff. |
| One Furia | 28 damage, versus 19 for a basic | Immediate offensive value; compare with the defensive opportunity being given up. |
| Rapidità setup, then two basics | 38 across two owner turns, like two ordinary basics | Does not increase the number of basic attacks across those two turns; its payoff is burst timing and passive synergies. The setup is an additional support action that can advance skill-use counters. |
| Scudo across two noncritical responses | 8 damage per hit instead of 14; 12 prevented | Defense value depends on the matchup, not just its advertised percentage. |
| Rigenerazione / Trappola | 31 HP before overheal / 7 reflected from the 14-damage response | Healing and reflection must be valued against the action spent and incoming threat. Trappola does not absorb damage. |

The ordinary Colpo Critico → Furia preparation is also blocked by the shared cooldown: the intervening basic attack needed to recover consumes the guaranteed critical. Furia's damage helper supports that charge, but that does not mean the normal command flow can reach the combination.

## Recommended improvements, in order

1. **Make the small kit a real choice.** Expose both skills and let the player choose their order. Start with fixed pairs that support the character's passive identity; a customizable pre-fight pool can be evaluated later. Use per-skill cooldowns with one explicit unit, proposed as owner-turn starts. Recalculate cooldown values: copying the current numbers into a once-per-turn clock would change their effective waiting times. Keep the normal one-action budget and explicit Rapidità exception. This is the highest-value first improvement; newly reachable combinations need balance checks.

2. **Give each action category a clear job.** Basic attacks provide reliable pressure and advance existing counters. Character specials should have a distinct earned opportunity, cost or risk, with readable counterplay; they should do more than rename a larger attack. Skills provide preparation, defense, recovery or soft control. Preserve the established passive mechanics and cinematic triggers. Consider one common Guard action later if encounters demonstrate a need for it; do not add several new resources, stances or stun chains at once. Review Colpo Critico's two-action payoff and Rapidità's burst utility before increasing percentages.

3. **Create one enemy that asks a tactical question.** Announce a heavy attack or a debuff before the choice. Ensure at least two nonconsumable responses can work: defend and delay the combo, or accept the penalty and spend a less important attack before the payoff. A consumable cleanse must remain optional. In PvE, scripted next-action intent can be public. In PvP, show public cooldowns, counters and charges already committed; do not reveal an opponent's unchosen next move.

4. **Measure decisions and matchups.** Retain the agreed 2–4 minute normal-fight goal, but measure meaningful turns and player decision time rather than padding animations. Compare aggressive, defensive and setup play across equal-power kits and both starting positions. Look for an always-best rotation, healing stalemates, first-turn burst kills, and long-fight scaling such as Ugo's uncapped attack accumulation. These require measurements before any change to approved passives. Existing offline balance simulation models Ugo but omits other characters' full passive systems, so its aggregate output is not a complete balance verdict for the roster.

## Future 1v1: decisions to preserve now

- **Symmetric rules:** both fighters need the same action/state model and validation. Today skills/passives belong to the player while the enemy auto-attacks. Speed ties favor the local player, and double KO is the player's defeat; PvP needs explicitly agreed neutral rules for both cases.
- **One authoritative resolution:** aim for state + validated command → next state + events. Current real-game orchestration is in React's Battle component; live Godot consumes presentation snapshots. The Godot battle resolver is a limited prototype, not a second complete authority. Preserve existing pure helpers while moving rules out of animation callbacks incrementally.
- **Explicit timing and information:** the authority should own random rolls and logical turns. Rejected commands must not consume actions/RNG. Animation speed, a hidden browser tab or the length of a transformation must not change a shared duel. Definitions can become Godot Resources during migration; keep per-fighter runtime counters separate from reusable definitions. Godot documents [Resources as data containers](https://docs.godotengine.org/en/stable/tutorials/scripting/resources.html).
- **Ranked fairness:** decide power bands or normalization separately, including level/gear differences and first-player advantage. Preserve character identity and collection progression without assuming every rarity matchup is equally competitive.
- **Browser networking:** do not choose a desktop ENet implementation by default for the browser build. Godot's [networking documentation](https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html) describes WebSocket/WebRTC support and browser transport limitations. Marketplace ownership, trades and ranked persistence still need separate backend design.

## Recommended next single task

Design a small pilot around Michele's existing passives and a stable, selectable Furia/Scudo pair, with explicit independent cooldown rules. Compare that decision flow against one telegraphed enemy threat. Keep the existing damage formula, progression, economy, salvataggi and networking unchanged. This is a proposal for the next design discussion, not an approved implementation plan.

Example decision: at Il Terzo 2/3, spend Furia now for the empowered third hit, or use Scudo to survive the announced response and delay the payoff. The encounter should let both plans succeed under appropriate conditions rather than demand one fixed answer.

## Verification and limits

- 87 targeted Node tests passed: player-actions, combat-presentation, balance-simulation, Michele/Antonio/Ugo passives, godot-reference, godot-battle, shield, trap and battle-timeline.
- Ran the numeric example against current `calcDamage`, `playerBattleStats` and `resolveShieldedHit`, with no storage access.
- Independent focused reviews covered skill/action flow and the Godot/PvP boundary. No new rules were playtested; no multiplayer fairness or full-roster win rate is claimed.
- No full suite, typecheck or build rerun for this review-only change. Earlier checkout-wide test/build failures remain outside this task.

## Creative exploration with all three skills — proposals, not approved rules

Audience assumption: players who enjoy character collection and short tactical duels, with approachable commands and room to master interactions. The intended feeling is earning a clever comeback or well-timed combination. Retain the agreed normal-fight target of 2–4 minutes; no real-time movement, reaction inputs or active-time gauges.

The three skills contribute different checks: game-design-core asks why the decision is fun; rpg checks the cost in actions, damage, survival and temporary modifiers; godot-gdscript-patterns asks whether definitions, fighter state and resolution events can express it consistently. None of their example numbers or genre assumptions replaces the existing rules.

### Three possible directions

| Direction | What the player enjoys | Main tradeoff |
| --- | --- | --- |
| A. Combo building and branching payoffs — recommended starting point | Set up an opportunity, then decide whether to cash out now or hold it while defending. Combine a few understandable effects. | Without situational costs, setup becomes a mandatory two-button script. |
| B. Reads, counters and commitments | Anticipate whether the opponent will strike, prepare or defend; punish a committed stance. | Too much guessing or hard denial makes losses feel arbitrary. |
| C. Arena rules and delayed effects | Change which moves are valuable through a temporary domain, hazard or clearly announced delayed attack. | More public state and interaction rules to learn and display. |

Start with A, add one counter idea from B, and reserve C for later. These are alternative priorities, not authorization to combine every feature. This extends the previous small-kit proposal rather than approving it.

### Ability ideas to explore

Names are working names. Each row describes a possible new mechanic, not an existing ability. No numeric damage, cooldown or duration is approved.

| Concept | Interesting choice | Cost and opponent response |
| --- | --- | --- |
| **Marchio / Rottura** | A light attack applies a short-lived visible mark. A later special can consume it for an armor-piercing payoff; a regular attack remains useful when immediate damage is enough. | Setup gives up damage now. The opponent can pressure during setup or guard the payoff. Mark duration and guard/bypass interaction must be defined; it must not bypass every defense. |
| **Guardia di ritorno / Risposta** | A stance reduces the next direct hit and, only if hit, earns a brief opportunity to spend a later action on a riposte. | The stance does no damage. The opponent can prepare/support while it expires. The riposte consumes an action; no automatic retaliation chain. |
| **Ferita aperta** | Cash out an existing bleed for a burst, consuming the bleed, or keep its damage and weakening effect over time. | Sacrifices future attrition and may expose the user during the action. Opponent can defend the expected cash-out or race the delayed damage. Any interaction with Antonio's approved one-use bleed needs separate approval. |
| **Eco ritardata** | Commit an attack that resolves after the opponent has had a turn, creating a visible threat while planning the following move. | Delays damage and reveals timing. Opponent can defend or apply mitigation before impact. Scheduling must not allow an unavoidable pile-up before a response. |
| **Affondo scoperto** | An immediate strong strike opens a temporary defensive vulnerability: finish now or remain safe. | Opponent can punish if they survive. The drawback must survive the attacker's turn and cannot be erased by a free stance swap. |
| **Interferenza** | A modest hit weakens an already-announced charged special instead of maximizing immediate damage. | Weak value against ordinary pressure. It reduces the special's payoff without deleting the opponent's whole turn; no repeatable stun lock. |

### Character identities these could support

- **Michele:** deliberate combo timing around the existing Il Terzo counter. Keep the automatic third-hit identity; explore an optional setup/payoff alongside it, not a rewrite of the approved Kamehameha trigger.
- **Antonio:** pressure through attrition and a limited burst window; a bleed cash-out would create a choice between keeping the enemy weakened and closing the fight.
- **Bruno Silvati:** possible future patient counter style, making opponents vary between attacks and preparation. This is a proposed identity, not an implemented passive.
- **Ugo/Cesarini:** keep luck and gambling identity; make public accumulated advantages and temporary windows readable so opponents can plan defense and punish recovery. No extra compulsory randomness added by this exploration.
- **Duos:** possible future relay effects rewarding alternating action categories, while keeping the same turn/action budget as a solo card. Two bodies must not silently grant twice the actions.

### Example of a branching duel

Illustrative combination of proposed mechanics: Michele has Il Terzo at 2/3; the opponent enters Guardia di ritorno. Michele could spend a support action and hold the empowered hit, use a smaller attack to trigger the guard and move beyond the third-hit window, or commit the empowered special and accept the later riposte threat. If a future mark/payoff is included, inspect which of those lines it actually improves. The opponent also paid an action for the stance. Exact benefits and outcomes need calculation and playtests; no line is assumed optimal.

### Future 1v1 and feasibility checks

- Keep at least one useful ordinary action available; avoid compulsory consumables, endless recovery loops and repeated full-turn denial.
- Show marks, stance expiry, charged attacks and relevant counters to both players. Human future choices stay private; no secret mid-match stat adjustment or hidden comeback assistance in ranked.
- Specify each effect's target, trigger, stacking rule, consumption and expiry. A bleed cash-out must not also retain the bleed; a riposte must not recursively trigger itself.
- Define abilities as reusable data and keep each actor's mutable counters separate. Resolve logical events independently of sprite timing, including delayed attacks. Both seats use identical rules; the eventual server validates choices and owns RNG.
- Test both starting seats, mirror matches, burst/defense/attrition matchups, and whether any one rotation dominates. Include the full character passives; the present simplified balance simulator cannot establish these results.
- Success criteria to agree before a prototype: several encounter states with two defensible choices, a visible way for each opponent to respond, no automatic first-turn wins at comparable power, and fights staying within the intended pacing. These are validation goals, not achieved results.

Next discussion: choose which of A/B/C should lead the combat identity, then write a bounded pilot design with explicit numbers. No gameplay implementation or new deployment performed. Installation files and this document were inspected; no product tests rerun for this exploration.
