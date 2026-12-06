# CardGameAmici — product direction

<!-- impeccable:product-schema 1 -->

## Platform

web

## Product Purpose

A collectible card game with turn-based combat, distinctive character passives, cinematic transformations, animated attacks and character-driven changes to the battle arena.

## Operating Context

The existing game is a Next.js/React/TypeScript web app. On 2026-10-31 the user selected a full migration to Godot, including Hub, summoning, collection and equipment. Godot combat embedded in the existing React menus is not the final destination. Mobile browser play is a requirement; phone combat is primarily landscape.

## Capabilities and Constraints

- Preserve turn-based card combat. Each card is represented by one separate 2D fighter in battle, including duo cards; duo cards do not produce two fighters.
- Final direction2026-11-14, extended to the full roster2026-11-15: strictly turn-based combat with normal attacks and automatic passives only. No selectable special moves, active skill menus, Guard/Feint or real-time controls. All25 current collectible cards now have explicit passive identities locally; future 1v1 uses the same direction.
- Future product goals confirmed on 2026-11-14: online multiplayer, player card buying/selling through auctions and bids, player-to-player trades, turn-based 1v1 PvP and an eventual ranked mode. These are future requirements, not implemented capabilities; their mechanics and architecture need separate design and approval.
- Fighters use detailed pixel art. Card portraits remain distinct from battlefield fighters and participate in cinematic transformation/passive effects.
- The combat mockup places player information on the left, the arena and fighters in the centre, enemy information on the right and action controls below.
- The arena can change through explicitly defined traits or abilities, including Ugo e Cesarini's domain. Current enemies have no domains. Rare future enemy domains are a possibility, not current implementation scope; domain-conflict rules remain undefined.
- Enemies should ultimately have their own passives and characteristic features. Individual new enemy rules still need definition; their existence in the concept is not approval to invent them.
- Equipment, runes, a possible skill tree and class-specific features appear in the sketch. Existing equipment belongs to the migration; the other new systems are future possibilities with no agreed mechanics.
- Preserve existing salvataggi and recovery paths. No destructive save changes, economy changes, new combat rules, production replacement or deployment is authorized by this design discussion.
- Existing Italian UI terminology remains applicable, including “salvataggio”.

## Evidence on Hand

- User's combat sketch: `/Users/afppar017/Downloads/WhatsApp Image 2026-10-31 at 14.27.00.jpeg`.
- Existing source inspected at `4f7b06eb6a4a1ab7b32ad0cf643d68a8f49e424f` on 2026-10-31; Graphify's indexed revision matches this source baseline.
- Existing card portraits, character audio, rules and tests are source material. Pixel fighters and their animation sets have not been produced or approved.

## Product Principles

- Cinematic presentation must keep turn-based decisions and passive consequences understandable.
- Preserve the identity of existing cards while giving each one a separate fighter representation.
- Prove mobile browser play before committing to a full content-production effort.
- Migrate existing behaviour incrementally; define new gameplay systems separately.

## Open Decisions

- The migration design/first milestone/implementation plan and Native execution were approved on 2026-10-31. The user also approved the pixel-art target frame and its single light-jacket representative for Ugo e Cesarini; animation integration and device validation are still in progress.
- Pixel-art fidelity, the representative fighter design for each duo, final UI styling and performance budgets need visual/device validation.
- PWA installation/offline behaviour and cloud saves remain open. Multiplayer, card auctions/bidding, trades, turn-based 1v1 and eventual ranked play are confirmed future goals as of 2026-11-14; account design, networking, ownership/transaction rules and ranking mechanics remain to be defined.
