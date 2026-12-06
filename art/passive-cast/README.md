# Missing Godot cast — master review and passive FX preparation

Roster gameplay merged/pushed on GitHub main `10ce7082693754dc9381524c50bf2956afb1709e` on2026-11-15. Fresh520tracked tests, typecheck and production build passed before merge. Vercel disabled. This follow-up is local in `work/godot-passive-cast`.

## Review candidates

Open [the four-master review](review.html). Antonio, Bruno, Marco and Stepan are new host-image_gen sources based on their existing card photos and approved Ugo pixel style. Marco v2 adds safe framing; v1 is retained. Each folder retains its exact prompt, source/provenance and candidate image. Model/cost are not exposed by the tool and remain null; no external paid generation or Higgsfield call was used.

These are unapproved master sources, not finished pixel atlases. Latest four files contain no nonzero-alpha pixels touching the canvas border. [QA](master-qa.json) reports source dimensions, source hash, all-alpha bounds and separately visible bounds at alpha128. Sources contain partial alpha and require the standard binary-alpha/palette/registration finishing **after** master review. No24-frame actions have been generated from these candidates; no accepted atlas was replaced.

Blocking art rule: [SPRITE-STANDARD.md](../../docs/SPRITE-STANDARD.md), “Un master riconoscibile dalla foto, approvato prima delle animazioni.” Approval request for the four displayed candidates is pending; Marco's current candidate is v2. This applies to these newly drawn identities, not already approved Michele/Ugo/Umberto art.

## Honest coverage

[Coverage JSON](coverage.json) maps25cards to seven human bodies,8enemy identities/variants and54passives. Duos/trio have explicit separate bodies. Three underlying people have existing approved motion sets; four await master review/motion production. Six card combinations have reusable body art, but only the original two card identities currently support the live Godot view. The new catalog does not enable unfinished fighters or claim completed live integration.

Coverage distinguishes existing Michele Il Terzo/SS3 sprite work from overlays and planned actions. Ugo Fortuna is stat-only, dice/coin are native labels, domain body motion exists, and Volontà plus slot/jackpot/coin body actions still need dedicated work. Existing HTML/cinematic effects remain intact. Enemy costumes/variants are not automatically approved by a shared person's normal master.

## Native passive overlay

`godot/battle/passive_fx.gd` prepares five deterministic families: surge/growth/siphon/ward/counter. It samples host-supplied resolved-event IDs and encounter-clock timestamps, caps lifetime at900ms, deduplicates snapshots (including JSON float IDs), validates inputs and preserves static presentation for reduced motion. It has no HP/stat access, resolver, input, RNG, timer, reward or save code.

This is a tested standalone Godot component. It is **not yet connected** to Battle/live snapshot protocol or included in a new Web export; the ownership-validated event bridge and character-specific gestures are next implementation work. Nothing in this batch replaces existing Godot art, changes normal attacks/passive rules or adds active moves.

## Checks

-15focused Node tests PASS: cast coverage, JSON/stat-only distinctions and existing Godot adapter regressions. Typecheck PASS; no production rebuild needed for this unmerged isolated preparation batch.
- Native Godot runner PASS: five families, JSON number types, duplicate replay, frozen-clock sampling, finite expiry, reduced motion, invalid event/clock rejection. Ran on portable Godot4.7.2, downloaded from the [official Windows route](https://godotengine.org/download/windows/) into ignored `.tools`; local version output `4.7.2.stable.official.ed1daf0bf`. PowerShell signature-inspection module was unavailable; no system settings were changed.
- New review found one coverage overclaim about Ugo, corrected per-passive with a RED/GREEN regression. Final focused review: no remaining actionable findings. Native FX runtime tests pass; visual quality/live integration/device performance remain separate checks.
- Image QA reads original PNG bytes and never edits them. Reproduce `rtk proxy node tools/godot/audit_master_png.cjs`.

Native check: `rtk proxy .tools/godot-4.7.2/Godot_v4.7.2-stable_win64_console.exe --headless --path godot --script res://tests/passive_fx_runner.gd`.

Next after master approval: pixel finishing/registration; actual24drawings per idle/attack/passive-gesture/hit/defeat action and run footwork where required, individually reviewed; independent duo/trio bodies; validated passive-event bridge and finite effects; Godot tests, versioned Web package integrity and desktop/mobile playtest. Do not inflate animation counts with transformed/repeated still frames. No merge/push/deploy of this preparation batch was requested or performed.
