# Health

Status: approved (owner, 2026-11-17, as written) · Phase: 6 · Owner sign-off: ☑ 2026-11-17 · Related: [services](services.md), [pollution](pollution.md), [water](water.md), [deathcare](deathcare.md)

## 1. Purpose
Clinics and hospitals keep people healthy. Without them sickness spreads, people leave and buildings are abandoned. Shared rules: [services](services.md).

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** only residents fall ill; workplaces have no ill people of their own. cover by a clinic, medical centre or hospital halves the ill share before the 25 % limit, and covered people get well at 10 % a day instead of 5 %. The Health tab and layer show how many are ill, how many are treated and the main cause.
- Sickness rate per building from pollution, dirty water, age and garbage (`balance.json → health.*`).
- Coverage by road time; capacity in patients/day; ambulances respond to calls.
- **Approved 2026-12-28, not built yet:** health cover halves the ill share and doubles recovery speed. Rules: `docs/DECISIONS.md`, "Health cover lowers illness".
- Uncovered sick residents: −happiness; after 7 days 10 % leave (PROPOSED).

## 3. Validation
Standard. Hospital locked below 4,000 residents.

## 4. Edge cases
Epidemic from dirty water: sickness × 3 in affected area until fixed.

## 5. Controls & UI
Services → Health tab; Health layer.

## 6. Feedback
Ambulances with sirens; post "Long lines at the doctor's".

## 7. Effects on other systems
Approval, population, land value.

## 8. Game balance
Clinics cheap and local; hospitals large and expensive.

## 9. Game modes
Tough: sickness × 1.3.

## 10. Data & saving
Per building sick count.

## 11. Undo/redo
As services.

## 12. Performance
Services pass.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
As services.

## 15. Stability & errors
As services.

## 16. Art & assets
Clinic with cross, hospital with ambulance bay; 3 LODs.

## 17. Testing
- Per variant, capacity and reach per table.
- Given dirty water, Then epidemic × 3.
- Given 7 days uncovered sick, Then 10 % leave.

## 18. Documentation & sign-off
Status approved 2026-11-17 (owner, as written). Owner sign-off ☑ 2026-11-17.

## 19. Variants

| Building | Patients/day | Reach | Cost | Upkeep | Unlock |
| --- | --- | --- | --- | --- | --- |
| Clinic | 580 (serves ~11,500 residents) | 0.8 km road | 12,000 | 120 | start |
| Medical centre | 1,500 | 1.5 km | 25,000 | 250 | 2,000 res |
| Hospital | 4,000 | 3 km | 50,000 | 500 | 4,000 res |

## 20. Lifecycle
As services; patients: Sick → Treated / Untreated → Leaves or Recovered.

| From | To | Condition |
| --- | --- | --- |
| Sick | Treated | covered and capacity |
| Sick | Untreated | no coverage |

## 21. Combinations & conversions
Clinic equip level 2 → medical centre capacity.

## Out of scope
Diseases with names.

## Open questions
1. 10 % leave after 7 days?
