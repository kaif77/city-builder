# Parks & Recreation

Status: approved (owner, 2026-11-17, as written) · Phase: 6 · Owner sign-off: ☑ 2026-11-17 · Related: [services](services.md), [decoration-surfaces](decoration-surfaces.md), [land-value](land-value.md), [tourism](tourism.md)

## 1. Purpose
Parks, squares, sports and entertainment make neighbourhoods pleasant, raise land value and help homes level up.

## 2. Core functionality
- Park items: capacity (people served), walking reach, land value bonus, small air-pollution absorption.
- Categories: parks & squares, entertainment, sports, yards & parking, trees & groves (per tree), fields (per area).
- Generators: draw an area, the game fills it with paths, trees and benches.
- Crowding: over capacity → farthest homes uncovered.

## 3. Validation
Standard placement; generators need ≥ 2×2 free cells: `msg.parks.tooSmall` → "That area is too small for a park."

## 4. Edge cases
**Without a road (2026-12-28, play-test 72):** a pocket park, park, town square or playground may stand up to 8 tiles from a street over dry land; the walk counts towards its reach.
Trees under power lines: allowed; trees on roads: blocked.

## 5. Controls & UI
Parks (`K`) with tabs; Parks layer.

## 6. Feedback
People strolling; birds; posts.

## 7. Effects on other systems
Land value, approval, tourism, pollution absorption.

## 8. Game balance
Bonus caps prevent park spam.

## 9. Game modes
Same.

## 10. Data & saving
As buildings; trees as instanced points.

## 11. Undo/redo
Per placement.

## 12. Performance
Trees instanced; ≤ 50,000 trees at 60 FPS with LOD.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
As services.

## 15. Stability & errors
As services.

## 16. Art & assets
Original park designs; trees sway; 3 LODs.

## 17. Testing
- Per variant, capacity/reach/bonus per table.
- Given a 1×1 generator area, Then `msg.parks.tooSmall`.
- Given crowding, Then farthest homes uncovered.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Item | Cost | Serves | Reach | Land value | Unlock |
| --- | --- | --- | --- | --- | --- |
| Pocket park | 800 | 1,200 | 300 m | +3 | start |
| Park | 3,000 | 4,800 | 500 m | +5 | start |
| Town square with fountain | 7,500 | 16,000 | 600 m | +8 | 2,000 res |
| Playground | 3,600 | 2,000 | 400 m | +2 | start |
| Sports court | 6,600 | 5,000 | 600 m | +2 | 1,000 res |
| Neighbourhood stadium | 16,000 | 28,800 | 2 km road | +3 | 4,000 res |
| Carousel / petting farm / seasonal market | 5,200–8,200 | 4,800–19,200 | 600 m | +4 | 2,000 res |
| Tree (per tree) | 18–70 | — | — | +0.2 | start |
| Field (per area) | 200–800 | — | — | +1 | start |

## 20. Lifecycle
Placed → Open → Crowded → Open; Removed.

| From | To | Condition |
| --- | --- | --- |
| Open | Crowded | visitors > capacity |

## 21. Combinations & conversions
Closed landfill/cemetery → park.

**Owner decision 2026-11-18 (P-6.9):** a closed cemetery (a memorial park) counts as a park in this
service with a **smaller** bonus than a real park, and keeps its **+5** land value from
[deathcare](deathcare.md) §4/§21. **Phase 7 note:** land value must not be credited twice — the +5 and
the parks bonus are one effect, not two.

## Out of scope
Theme parks.

## Open questions
1. Values OK?
