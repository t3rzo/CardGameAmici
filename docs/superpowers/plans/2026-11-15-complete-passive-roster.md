# Complete passive roster

User direction: finish all characters, turn based, normal attacks and automatic passives only. User delegated continuation; implementation choices below are agent choices, not previously approved canonical identities. Existing five kits and Michele's rules/animations remain unchanged.

Core loop: choose a card/equipment, attack once per turn, read automatic triggers and their effects. No timing input, selectable specials or new menus. Future PvP needs authoritative turn events; these helpers consume resolved damage and no random numbers, timers or storage.

Approach: twenty explicit two-passive kits using bounded shared trigger primitives. Prefer this to random active-to-passive conversion (unstable identity) or twenty bespoke state machines (more bugs). Preserve known themes: Bruno protects/counters; Ugo farms growth; Umberto punishes; duos combine complementary rhythms. Exact names and numbers live in `lib/data/roster-passives.ts`; coefficients are initial tuning, not certified PvP balance. No passive inheritance from component characters.

Files: new roster catalog, pure resolver and tests; existing combat-mode, Battle, shared passive panel/FX, QA fixture and memory. No save schema, economy, dependencies, Godot exports or generated art.

- [x] Test all25 catalog cards have passive-only loadouts; existing five excluded from new resolver. Test periodic/opening/finisher attacks, capped growth, heal/drain rounding, ward/reflection, strict thresholds, lethal/no resurrection, resets and deterministic behavior.
- [x] Implement twenty named kits, generated rule descriptions and pure attack/response projection. Shared stateless previews, immutable encounter counters and bounded healing/reflection.
- [x] Integrate at existing attack/response boundaries, matching previews and live statuses. Distinct finite FX with reduced motion, no random draws or animation authority. Reveal every card's rules in existing panels.
- [x] Check all roster kits against all real enemies/bosses and controlled profiles; browser-check all20newkits, preserve existing tests. Update current direction/limitations, typecheck/build and fresh branch review.536tests;38,000simulations;40real-component browser fights; mobile/reducedmotion PASS; final review noP1/P2.

Review focus: no effects after lethal damage, reflection never chains, growth begins after its trigger attack, preview does not mutate state, extra actions count as attacks rather than turns. Human fun, normalized PvP and missing character-specific sprite art remain separate validation.
