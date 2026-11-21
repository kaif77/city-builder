# Tourism

Status: approved 2026-11-19 (owner: all recommended), **built 2026-11-21, unreviewed by Claude** · Phase: 15B (expansion module) · Owner sign-off: ☑ · Related: [parks](parks.md), [building-catalog](building-catalog.md), [external-transport](external-transport.md)

## 1. Purpose
Attractions and hotels bring visitors who spend money, adding income and life to the city.

## 2. Core functionality
- Attractiveness score from landmarks, parks, heritage, beaches, weather, safety, cleanliness.
- Visitors/day = attractiveness × access. **v1 access is highway and road links only**; rail, airport and harbour multipliers join when Phase 11B lands.
- Visitors need hotel beds; spend per visitor at shops and attractions → tourism income, **capped near 15 % of city income**.
- Chronicle shows tourists.

## 3. Validation
Hotels follow building rules. Tourism module toggle in settings.

## 4. Edge cases
No hotels: visitors are day-trippers (spend 40 %). Disaster: tourism −50 % for 7 days.

## 5. Controls & UI
Tourism tab in Townsfolk/Budget; attractiveness breakdown.

## 6. Feedback
A few decorative tour buses, photos in the feed; visitors are counts, not agents.

## 7. Effects on other systems
Budget, traffic, shops demand, noise.

## 8. Game balance
Tourism should be a bonus, not the main income.

## 9. Game modes
Toggle; Tough: crime affects more.

## 10. Data & saving
`tourism{attractiveness, visitorsHistory[]}`.

## 11. Undo/redo
Not applicable - derived.

## 12. Performance
Daily computation.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Translated.

## 15. Stability & errors
Clamp values.

## 16. Art & assets
Hotels per style, tour buses; 3 LODs.

## 17. Testing
- Given a landmark and rail access, Then visitors > 0 and income rises.
- Given no hotels, Then spend × 0.4.
- Per hotel type (variants), beds and cost per table.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

**Built 2026-11-21 (see `docs/reviews/tourism-for-claude-review.md`):** `src/engine/tourism.ts` + 27 tests,
`src/data/tourism.json`, the two hotels as fixed Shops cards, the Tourism tab in Townsfolk, the module switch in
Settings → Game, the chronicle lines, and save version 27. The §6 **decorative tour buses** followed on 2026-11-21
(`src/engine/tourBuses.ts`, on the Phase 11 vehicle stream: one loop through the road cells beside the landmarks, up to
three buses, gone with the module switch; each drawn as an open-top sightseeing bus of our own geometry — pale rail,
seat rows, signboard and livery band — since 2026-11-21). Left open: the rail, harbour and airport access terms (Phase 11B).

**Answers (2026-11-19, owner: all recommended):** v1 access is **highway and road links only**; the rail, harbour
and airport multipliers join the formula when Phase 11B lands; v1 ships **two hotels** (guesthouse and hotel; the
grand hotel later); tourism stays a bonus **capped near 15 % of city income**; visitors are **daily counts plus a
few decorative tour buses**, not individual agents (the engine keeps counts). Hotels, visitors and tourism income
do not exist yet; landmarks, parks, heritage and land value do, and carry attractiveness (questions #28–#31).

## 19. Variants

| Hotel | Beds | Cost | Unlock |
| --- | --- | --- | --- |
| Guesthouse | 20 | 3,000 | 1,000 res |
| Hotel | 120 | 12,000 | 4,000 res |

(The Grand hotel was deferred on 2026-11-19; it returns with the 15B follow-up.)

## 20. Lifecycle
Visitor: Arriving → Staying → Leaving (aggregate).

| From | To | Condition |
| --- | --- | --- |
| Arriving | Staying | bed available |

## 21. Combinations & conversions
Heritage districts boost attractiveness.

## Out of scope
Events/festivals scheduling.

## Open questions
1. ~~Tourism in v1?~~ — yes, decided 2026-11-13.
