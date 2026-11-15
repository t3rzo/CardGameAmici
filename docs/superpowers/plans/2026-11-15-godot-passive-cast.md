# Godot passive cast — implementation plan

User authorized merge/push of the completed roster and continuation of missing sprites/passive animations for all characters. Roster merged on main10ce708. This asset/presentation batch uses work/godot-passive-cast, no deploy or combat-rule changes.

Design: reuse the seven underlying human identities across25cards, always independent bodies for duos/trio. Existing Michele/Ugo/Umberto animations and Il Terzo stay intact. Missing four core masters: Antonio, Bruno, Marco, Stepan; generate separate real raster art from each card photo, match approved pixel style, preserve source/prompt/provenance and seek master review before24frame motion per SPRITE-STANDARD.md. No paid media/API generation. Distinct variants/enemy costumes remain explicit assets, not falsely marked ready.

Core loop unchanged: normal attack per turn; passive outcomes emit authoritative presentation events. No real-time input or new selectable moves. Presentation consumes events and never infers triggers from HP/logs, changes damage, consumes RNG or controls rewards.

Files: art/passive-cast/* for new source candidates and provenance; lib/godot-cast.ts for exact card/body coverage; lib/godot-battle.ts and components/Battle.tsx for typed passive display events; Godot live presentation and tests where ready. Asset acceptance status must gate actual renderer support. No half-finished body or invented animation frame can be advertised as playable.

- [x] Record all25card body combinations,8enemy variants and every passive; distinguish ready art, candidate masters and missing motion.
- [x] Generate/inspect all four core master candidates. Save project-local sources, exact prompts and honest model/cost metadata. Preserve approved originals. Marco v2 fixes framing; approval pending for all four.
- [ ] Build typed, validated passive-event presentation support with stable IDs, encounter-clock timing, pause/duplicate safety and reduced motion. Cover all25 passive catalogs; first verify renderer support on approved actors.
- [x] Test focused TypeScript/Godot contracts and actual standalone overlay where callable; update coverage/art preview and memory. Native five-family overlay tested; host event/protocol/live integration not yet implemented. New master approval precedes body animation production; no sprite-generation substitution with repeated/transformed still frames.

Review focus: three separate actors for Trio; variant approval separate from a normal outfit; no inheriting Michele/SS3 actions; one event per resolved passive and no RNG in FX; no enablement of a missing fighter atlas; replay/pause cannot restart an already displayed cue.
