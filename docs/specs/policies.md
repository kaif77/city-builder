# Policies & Decrees

Status: approved (owner, 2026-11-17, as written) · tested 2026-11-17 (Phase 5) · built & tested (P-5.6, 2026-11-17) · Phase: 5 · Owner sign-off: ☑ · Related: [budget-taxes](budget-taxes.md), [districts](districts.md), [approval](approval.md)

> **Built in P-5.6.** The three effects whose systems exist today are live (approval, tax points, garbage); the six
> rows that need Phase 6, 7 or 11 are in the data as `built: false`, shown greyed with the reason in the panel. District
> policies are in the data but hidden until Phase 7, so the §3 conflict example (high-rise ban against high-density
> zoning) has no reachable pair yet; the check itself is built. Everything else in this spec is built as written.

## 1. Purpose
Policies are ongoing rules (city-wide or per district) with a daily cost and an effect. Decrees are one-day boosts. Together they give players levers beyond building.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** all ten rows are built. Every row shows its effect and its catch in numbers.
- Policies in `policies.json`: `{id, scope:"city"|"district", costPerDay, effects{}, unlock}`; toggled on/off; cost charged daily.
- Decrees: one-day effect, cooldown 30 days each.
- Effects are modifiers applied in the simulation (e.g. transit fares 0 → ridership +30 %, fare income 0).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Locked policy | `msg.lock.population` |
| Decree on cooldown | `msg.policies.cooldown` → "Available again in {days} days." |
| Conflicting policies (e.g. high-rise ban + high density zoning) | allowed; warning `msg.policies.conflict` → "{a} and {b} work against each other." |
| Not enough money for a decree with cost | `msg.money.notEnough` |

## 4. Edge cases
High-rise ban on existing towers: they stay but cannot upgrade; new high density blocked in that district.

## 5. Controls & UI
Budget → Policies & Decrees section; district panel shows district policies.

## 6. Feedback
Icons on districts; feed posts reacting.

## 7. Effects on other systems
Approval, demand, transit, garbage, pollution, budget.

## 8. Game balance
Every policy has a cost or downside.

## 9. Game modes
Sandbox: free; Scenarios: may force policies.

## 10. Data & saving
`policies{city[], districts{id:[]}}`, `decreeCooldowns{}`.

## 11. Undo/redo
Toggles are settings (toggle back); decrees not undoable once used.

## 12. Performance
Modifiers cached.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Descriptions translated.

## 15. Stability & errors
Unknown policy id on load → removed and logged.

## 16. Art & assets
Icons only.

## 17. Testing
- Per policy (variants), Given on, Then its effect and daily cost apply; Given off, Then removed.
- Given decree used, Then cooldown message for 30 days.
- Given conflicting policies, Then warning.

## 18. Documentation & sign-off
Status: approved 2026-11-17; built & tested in P-5.6 (2026-11-17) except the six rows that need Phases 6, 7 and 11 and the district scope (Phase 7), which are recorded above.

## 19. Variants

| Policy / decree | Scope | Cost/day | Effect | Unlock |
| --- | --- | --- | --- | --- |
| Free transit | city/district | lost fares | ridership +30 %, traffic −10 % | 2,000 res |
| Recycling programme | city | 200 | garbage −25 %, approval +1 | 2,000 res |
| High-rise ban | district | 0 | no high density; land value +5 | 1,000 res |
| Smoke detectors | city | 100 | fire risk −30 % | 1,000 res |
| Neighbourhood watch | district | 50 | crime −15 % | 500 res |
| Pet-friendly parks | city | 50 | park capacity +10 % | start |
| Night shop hours | district | 0 | shop income +10 %, noise +10 % | 2,000 res |
| Cleanup Day (decree) | city | 1,000 once | +4 approval 1 day | start |
| Founders' Day (decree) | city | 3,000 once | +9 approval 1 day | 1,000 res |
| Tax Holiday (decree) | city | lost taxes | taxes −4 pts, +6 approval 1 day | start |

## 20. Lifecycle

```text
Policy: Off ⇄ On        Decree: Ready ─use─▶ Active (1 day) ─▶ Cooldown (30 days) ─▶ Ready
```

| From | To | Condition |
| --- | --- | --- |
| Ready | Active | used, money ok |
| Active | Cooldown | day ends |
| Cooldown | Ready | 30 days |

## 21. Combinations & conversions
District policy overrides city policy for that district.

## Out of scope
Laws voted by citizens.

## Open questions
1. Which policies for v1?
