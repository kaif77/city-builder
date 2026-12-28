# Police & Crime

Status: approved (owner, 2026-11-17, as written) · Phase: 6 · Owner sign-off: ☑ 2026-11-17 · Related: [services](services.md), [approval](approval.md)

## 1. Purpose
Crime rises where there is no police, with unemployment and abandoned buildings. Police stations keep neighbourhoods safe. Shared rules: [services](services.md).

## 2. Core functionality
- Crime per cell 0–100 grows from unemployment, abandoned buildings, low land value, population density; reduced by police coverage.
- Patrol cars respond to incidents; capacity in residents covered.
- **Built 2026-12-29 (unreviewed):** the panel says how much crime unemployment adds today; the rule is unchanged. See [growing-care.md](growing-care.md).

## 3. Validation
Standard. HQ locked below 6,000 residents.

## 4. Edge cases
Police switched off: crime rises over 7 days, not instantly.

## 5. Controls & UI
Services → Police; Police layer; crime in Building Info.

## 6. Feedback
Patrol cars, sirens; post "Feeling safer".

## 7. Effects on other systems
Approval (crime −10 max), land value, tourism.

## 8. Game balance
Exploit: none known.

## 9. Game modes
Tough: crime growth × 1.3.

## 10. Data & saving
Crime grid (coarse 128²) saved.

## 11. Undo/redo
As services.

## 12. Performance
Coarse grid, hourly.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
As services.

## 15. Stability & errors
As services.

## 16. Art & assets
Station, HQ, patrol cars; 3 LODs.

## 17. Testing
- Per variant capacity/reach.
- Given no police for 7 days, Then crime rises and approval drops.
- Given coverage, Then crime falls.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Building | Covers residents | Reach | Cost | Upkeep | Unlock |
| --- | --- | --- | --- | --- | --- |
| Police post | 10,000 | 1 km road | 5,000 | 60 | start |
| Police station | 40,000 | 2 km road | 12,000 | 150 | 1,000 res |
| Police HQ | 120,000 | 4 km road | 40,000 | 400 | 6,000 res |

## 20. Lifecycle
As services.

| From | To | Condition |
| --- | --- | --- |
| Operating | Overloaded | residents > capacity |

## 21. Combinations & conversions
Station equip → HQ capacity (not size).

## Out of scope
Prisons, courts.

## Open questions
1. Need prisons?
