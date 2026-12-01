# CardGameAmici — product direction

<!-- impeccable:product-schema 1 -->

## Platform

web

## Product Purpose

A collectible card game with turn-based combat, distinctive character passives, cinematic transformations, animated attacks and character-driven changes to the battle arena.

## Operating Context

The existing game is a Next.js/React/TypeScript web app with an optional Godot 2D arena embedded for supported matchups (4 player cards, 2 enemies, forest and city). Hub, summoning, collection, equipment and the other battles remain React. A full Godot migration is a future direction, not current implementation. Mobile browser play is a requirement; phone combat is primarily landscape.

## Capabilities and Constraints

- Preserve turn-based card combat. Each card is represented by one separate 2D fighter in battle, including duo cards; duo cards do not produce two fighters.
- Final direction2026-11-14, extended to the full roster2026-11-15: strictly turn-based combat with normal attacks and automatic passives only. No selectable special moves, active skill menus, Guard/Feint or real-time controls. All25 current collectible cards now have explicit passive identities locally; future 1v1 uses the same direction.
- Future product goals confirmed on 2026-11-14: online multiplayer, player card buying/selling through auctions and bids, player-to-player trades, turn-based 1v1 PvP and an eventual ranked mode. These are future requirements, not implemented capabilities; their mechanics and architecture need separate design and approval.
- Fighters use the illustrated 2D cast (`art/illustrated-cast`, `art/higgsfield-duo`). The pixel-era sets are archived provenance, not the active style. Card portraits remain distinct from battlefield fighters and participate in cinematic transformation/passive effects.
- The combat mockup places player information on the left, the arena and fighters in the centre, enemy information on the right and action controls below.
- The arena can change through explicitly defined traits or abilities, including Ugo e Cesarini's domain. Current enemies have no domains. Rare future enemy domains are a possibility, not current implementation scope; domain-conflict rules remain undefined.
- Enemies should ultimately have their own passives and characteristic features. Individual new enemy rules still need definition; their existence in the concept is not approval to invent them.
- Equipment, runes, a possible skill tree and class-specific features appear in the sketch. Existing equipment belongs to the migration; the other new systems are future possibilities with no agreed mechanics.
- Preserve existing salvataggi and recovery paths. No destructive save changes, economy changes, new combat rules, production replacement or deployment is authorized by this design discussion.
- Existing Italian UI terminology remains applicable, including “salvataggio”.

## Evidence on Hand

- User's combat sketch: `/Users/afppar017/Downloads/WhatsApp Image 2026-10-31 at 14.27.00.jpeg`.
- Existing source inspected at `4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f` on 2026-10-31; Graphify's indexed revision matches this source baseline.
- Existing card portraits, character audio, rules, illustrated fighters and tests are source material. The pixel-era sets predate the current illustrated direction.

## Product Principles

- Cinematic presentation must keep turn-based decisions and passive consequences understandable.
- Preserve the identity of existing cards while giving each one a separate fighter representation.
- Prove mobile browser play before committing to a full content-production effort.
- Migrate existing behaviour incrementally; define new gameplay systems separately.

## Open Decisions

- The illustrated cast direction is approved and integrated for the supported arena matchups. The pixel-era target frames remain archived; animation integration and physical-device validation are still in progress.
- Illustrated-cast fidelity, arena coverage for the remaining cards/enemies/zones, final UI styling and performance budgets need visual/device validation.
- PWA installation/offline behaviour and cloud saves remain open. Multiplayer, card auctions/bidding, trades, turn-based 1v1 and eventual ranked play are confirmed future goals as of 2026-11-14; account design, networking, ownership/transaction rules and ranking mechanics remain to be defined.
