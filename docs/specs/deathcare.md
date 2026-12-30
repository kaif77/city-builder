# Deathcare

Status: approved (owner, 2026-11-17, as written) · Phase: 6 · Owner sign-off: ☑ 2026-11-17 · Related: [services](services.md), [population-demand](population-demand.md), [health](health.md)

## 1. Purpose
Cemeteries and crematoria respectfully handle residents who pass away. Without them homes become unhappy. Shared rules: [services](services.md). Only in the Build Guide; not observed in research.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** a cemetery covers 10,000 people; its 3,000 plots are how many it can bury.

**Changed 2026-12-29 (owner's design of 2026-12-28, "Each building gets its own idea"):** the 3,000 plots are replaced. A cemetery starts with 20 spaces and gains one every 5 days. Rules: `building-ideas.md`.
- **Approved 2026-12-28, not built yet:** a cemetery has 20 spaces and gains one every 5 days, with a warning when space runs short. Rules: `docs/DECISIONS.md`, "Each building gets its own idea, cemetery first".
- **Approved 2026-12-28, not built yet:** a cemetery serves about 10,000 people, and residents ask for one from 2,000 residents. Rules: `docs/DECISIONS.md`, "City needs: people ask for the necessary buildings".
- Deaths per year from seniors (`population.deathRate`).
- Hearses collect; cemetery fills (plots), crematorium processes per day.
- Uncollected for 3 days: building happiness −15.

## 3. Validation
Standard placement; cemetery needs slope ≤ 8 %: `msg.deathcare.flat` → "Cemeteries need flat ground."

## 4. Edge cases
Full cemetery: stops accepting; can be "closed" and becomes a quiet park (+land value).
**Owner decision 2026-11-18:** from P-6.9 a memorial park counts as a park with a smaller bonus than
a real park, and keeps its +5; land value must not be credited twice in Phase 7.

## 5. Controls & UI
Services → Deathcare tab (PROPOSED: under Health tab).

## 6. Feedback
Hearses; respectful tone in feed posts.

## 7. Effects on other systems
Happiness, land value (cemetery −5 nearby, closed cemetery +5).

## 8. Game balance
Small cost; matters in older cities.

## 9. Game modes
Same.

## 10. Data & saving
Plots used.

## 11. Undo/redo
As services.

## 12. Performance
Trivial.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Neutral wording reviewed for cultural sensitivity (Sinhala, Tamil).

## 15. Stability & errors
As services.

## 16. Art & assets
Cemetery, crematorium (respectful, culture-neutral); 3 LODs.

## 17. Testing
- Given deaths and no deathcare for 3 days, Then −15 happiness.
- Given full cemetery, Then it stops accepting; Given closed, Then park bonus.
- Per variant capacity.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Building | Capacity | Cost | Upkeep | Unlock |
| --- | --- | --- | --- | --- |
| Cemetery | 20 spaces, one more every 5 days | 6,000 | 40 | 1,000 res |
| Crematorium | 40/day | 15,000 | 120 | 4,000 res |

## 20. Lifecycle
Cemetery: Open → Full → Closed (park).

| From | To | Condition |
| --- | --- | --- |
| Open | Full | plots used |
| Full | Closed | player closes |

## 21. Combinations & conversions
Closed cemetery converts to a memorial park.

## Out of scope
Religious variants.

## Open questions
1. ~~Keep deathcare in v1?~~ — yes, decided 2026-11-13.
2. Own tab or under Health?
