# All five current passive identities: local conversion

User request: convert everybody who already has passives, preserving identity and adding animation/FX. Implemented in the main Battle component, not the archived lab. game-feel installed at C:/Users/Admin/.codex/skills/game-feel and applied for discrete, bounded, presentation-only feedback. No paid generation, new dependencies, save migrations, commit, push or deployment.

| Character | Normal-attack/passive adaptation |
| --- | --- |
| Michele Castaldo | Il Terzo, Fondatore and SS3 rules and sprite sequences preserved; added crown feedback for Fondatore. |
| Michele e Bruno | Compiti completes after three normal attacks, +20% ATK/DEF after the third action. Brezza's next-turn heal unchanged. Wind and completed-task feedback. |
| Stepan e Cesarini | First-three-hit bonus, confusion self-damage and Rimpatriata unchanged. Spiral feedback for confusion; linked-ring healing feedback. |
| Antonio Marino | Popolano alternates +15/+30% ATK on normal attacks, stacking additively with canine +30%. Advances once per executed hit. Canine threshold, sequence, two-action turn and bleeding preserved. Warm attack emblem and bleed droplets. |
| Ugo e Cesarini | Dice/domain/slot/jackpot/regen retained. Ultima now automatic before the selected attack when original requirements are met AND HP exceed floor(40% max HP). Coin odds, cost, curse and deadline retained; the attack resumes after the450ms presentation without spending another action. No manual Jolly button. |

Only these five exact names use the converted flow; characters without defined passives retain the previous flow. No invented passives for other cards. Empty skill loadout and guarded handlers mean no selectable active skill for converted characters. The renderer remains presentation-only. Balancing these changed triggers is still a playtest task.

New feedback uses seven distinct glyphs/palettes, rings and particles; all effects end within900ms, do not intercept input, and use a static readable label with reduced motion. Feedback is viewport-anchored so it remains visible while scrolled to the controls. Existing pause-aware battle clock clears the current event with an identity guard. This adds procedural effects in both card and supported Godot views; it does not supply missing Godot fighter sprite sets for the duo, Stepan or Antonio.

## Verification

114 focused tests PASS: battle-commands, passives-only-combat, passive-feedback, character-passives, ugo-presentation, antonio-passives, michele-bruno-passives, ugo-cesarini-passives, michele-passives, stepan-cesarini-passives, passive-sprite-cues, godot-battle, player-actions and training-battle. Typecheck PASS. Rule agent observed seven expected RED failures before GREEN. Focused integration review found no P1/P2 issue. No production build/full-suite/merge in this local batch.

Browser checks use the existing QA script with an exclusively in-memory store and controlled RNG: Antonio first hit28 and next preview33 with cycle15→30; Ugo starts coin automatically, used flag locks repeats, no manual HUD buttons, and the selected attack resumes once (enemy5000→4974); duo reaches3/3 after three attacks, keeps activeSkills0, and grants its reward; Stepan example60HP→confusion41→Rimpatriata61, enemy200→70. Last visual check confirms the healing ring/particles and readable label appear above the controls. Michele's retained behavior was browser-verified in the preceding batch. Physical devices and human balance/animation-quality acceptance remain unverified.
