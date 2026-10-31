# Godot first battle — execution evidence

Status: implementation in progress; milestone not accepted.

## Task 1 — browser shell

- Official Godot `4.7.2.stable.official.ed1daf0bf`, matching single-threaded web release/debug templates; tools kept in ignored `.tools/`. FFmpeg 7.1 from the task-local imageio-ffmpeg package is an encoding tool only, not an application dependency.
- Source fixture: application baseline `4f7b06e`; Ugo effective HP395/ATK75/DEF77; Matteo HP160/ATK44/DEF12. Explicit synthetic skill pairs cover all six existing effects, with no reward/save fields.
- Reference exporter consumer test observed RED before the exporter existed, then GREEN. Godot shell tests cover source identity, one fighter slot per side, portrait decoding, visible landscape controls, rotate prompt, missing-media failure and retry. The portrait regression caught the legacy JPEG-with-PNG-extension mismatch before the Godot-only copy was corrected.
- Headless shell suite passes. Web export runs in the in-app browser at `http://127.0.0.1:3180`; source portraits and controls visible; converted domain clip played on click with distinct frames and no browser warning/error logs in that check. No desktop frame-rate or physical-device performance claim is made yet.
- MP4→Ogg Theora candidate is approximately842KiB and silent. Physical Safari/Android decoding, loading and frame pacing remain pending.

## Approved visual target

The user approved the generated style frame and the single light-jacket fighter representing Ugo e Cesarini on 2026-10-31. Its displayed HP numbers are illustrative, not canonical stats. Arena/fighter assets are being prepared; sheet facing, frame boundaries and timing require integration QA before acceptance.

## Task 2 — combat parity

- GDScript Ugo helpers, skill effects and turn resolver pass1043 source-derived vectors, comparing returned state, visible events, RNG draw counts and input immutability. Targeted TypeScript tests59/59 and `npm run typecheck` pass.
- The original `Battle.tsx` was also exercised in a disposable copy at local port3182. The battle component was byte-identical to the source; only a temporary QA route/gate was added. A visible toolbar loaded a synthetic salvataggio, selected explicit skills/RNG and lowered player ATK to1 in memory to prolong the encounter. These are QA fixtures, not balance changes or production data.
- Observed source trace: two positive dice open the domain before attack; slot resolves before the next die; after five attacks the controlled miss trace has HP383, enemyHP145, Fortuna75, two negatives and one missed slot. Ultima Testa costs158HP and heals170 back to395, then its two-turn deadline causes defeat while the enemy lives. Independent literal assertions pin these observations.
- Source Rapidità support action rolls no die, then two attacks share face2; after the enemy response playerHP389 and Fortuna16. A separate source trace showed slot5–5–5 jackpot (+6HP), with a support action available only after reveal. No new enemy ability/domain was introduced.
- Corroboration caught an intermediate-view bug: during slot spinning the new turn must be visible while newly drawn rewards remain hidden. A failing literal test and failing Godot parity case preceded correction in the reference adapter and port.
- Source runtime RNG and cosmetic random sources remain separate. The resolver's optional creation RNG supports enemy-first fixtures; `event_id` and exported skill definitions are ephemeral battle state, not persistent schema changes.

## Pending

- Final branch review of the rule port and action orchestration.
- Production fighter/arena integration, cinematic lifecycle/input tests and browser inspection.
- Physical iPhone Safari and Android Chrome, performance budgets, repeated battle/reset checks, whole-branch review.
- No real salvataggi accessed; no merge, push, deployment or production replacement.
