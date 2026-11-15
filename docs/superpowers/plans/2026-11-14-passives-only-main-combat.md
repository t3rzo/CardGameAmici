# Normal attacks and passives — first main-combat adaptation

> **For agentic workers:** Use superpowers:executing-plans to implement and verify the steps below. Preserve unrelated local work.

**Goal:** Convert Michele Castaldo's real fights to normal attacks and automatic passives while preserving all approved passive rules and animations.

**Spec:** `docs/DIREZIONE-GIOCO.md`, final ONLY PASSIVES decision, followed by the user's explicit request to start adapting main combat with Michele's existing passives/animations.

**Architecture:** Keep React/TypeScript authoritative and Godot presentation-only. Use the real Battle/Fight entry point, not the archived laboratory. This first bounded conversion applies to Michele Castaldo only; other characters keep their current behavior until their skill-dependent passives have explicit replacements. This staging is an implementation choice, not a claim that the full roster is converted.

**Approaches:** A global skill removal would make Compiti and Popolano unreachable and remove Ugo's manual Jolly without replacement rules. Building another lab would not adapt the main game. Convert Michele directly first, using his already-compatible automatic rules and existing Godot events.

**Tech stack:** Existing Next/React, TypeScript, node:test/tsx, Godot snapshot protocol. No dependencies or save schema changes.

## Acceptance and constraints

- Michele can attack once when ready and receives the existing enemy response; no active skill command, rotation or cooldown is offered.
- Reject active-skill execution for Michele as well as hiding the button; select no fallback skills or random loadout.
- Preserve Il Terzo +33%/third-hit counter, Fondatore once, SS3 threshold/heal/stats/timing and their authoritative presentation cues. Do not edit the passive resolver or sprite assets.
- Keep flee/end-training, sound controls, ownership, equipment, zone access, outcomes and rewards unchanged.
- Keep Godot protocol compatible: no available skill is represented by an empty name and cooldown zero. No renderer export required.
- Other cards retain their current skills and passives. No new passive trigger rules, multiplayer, paid generation, deployment, commit or push in this task.

## Files and steps

- [x] Add `lib/game/combat-mode.ts` and `tests/passives-only-combat.test.ts`: explicit rollout and deferred legacy skill selection. Observed assertion RED then GREEN.
- [x] Extract the existing command deck into `components/BattleCommands.tsx`, with `tests/battle-commands.test.ts`: one attack plus existing retreat/training control for passive-only mode; preserve the legacy deck elsewhere. Narrow CSS layout rule; meaningful SSR RED then GREEN.
- [x] Wire `components/Battle.tsx`: no Michele skill loadout, defensive handler guards, empty skill snapshot, automatic-passive command explanation and tactical notes. Attack/response/passive/animation code preserved.
- [x] Adjust only Michele's player-facing passive descriptions, without changing resolver rules.66 focused tests and typecheck PASS. Real component + in-memory QA store verified in browser2D and390×844. Existing QA tool needed six lines of Windows path/filter/loadout corrections before it could run.
- [x] Independent review: no P1/P2 findings. Diff checked; PROGRESS/ROADMAP updated. [Evidence and remaining scope](../../PASSIVES-ONLY-MICHELE-2026-11-14.md).

## Review focus

Michele e Bruno must not inherit Michele Castaldo's rollout. No fallback RNG draw for Michele. Repeated click and animation locks stay in the existing action flow. UI must not suggest Furia/Scudo/Rapidità are available to Michele. Godot must still receive the third-hit and SS3 cues. A partial rollout must not be described as a completed roster conversion.
