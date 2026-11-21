# Progression & Unlocks

Status: approved (owner, 2026-11-18, as written) · Phase: 7 · Owner sign-off: ☑ 2026-11-18 · Related: [building-catalog](building-catalog.md), [achievements](achievements.md), [game-modes](game-modes.md), [city-styles](city-styles.md)

**Approved 2026-11-18:** the owner approved this spec as written, which also approves every answer below marked PROPOSED. Every cross-reference was checked against the code and docs on 2026-11-18 and the wrong ones were corrected (DECISIONS 2026-11-18 — Phase 7 approved).

## 1. Purpose
Growing the city unlocks new buildings, road types, styles and areas, giving steady goals and rewards.

## 2. Core functionality
- City stages by population, in a **new** `src/data/progression.json`: Hamlet 0, Village 100, Town 1,000, City 4,000, Big City 10,000, Metropolis 25,000, Megacity 60,000 (PROPOSED, our names).
- Every card, road type and policy already carries its own `unlockResidents` gate, and that stays the **only** gate; Phase 7 adds `unlockReward` for reward-gated items. Locked cards show the label ("City, 4,000").
- Stage change: celebration card, feed post, chronicle entry.
- Rewards from scenarios/achievements unlock special items.
- Map expansion tiles (PROPOSED v1.1): buy neighbouring land squares at stages.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Using a locked item | `msg.lock.population` (exists) → "Unlocks at {n} residents." / `msg.lock.reward` (**new string**) → "Earned by {goal}." |

## 4. Edge cases
Population drops below a threshold: unlocks stay (no re-locking). Sandbox: all unlocked.

## 5. Controls & UI
City card shows stage and next threshold with a progress bar; locked cards greyed with label.

## 6. Feedback
Celebration popup with confetti and sound; list of new unlocks.

## 7. Effects on other systems
Catalogue, roads, styles, policies, loans (sizes).

## 8. Game balance
Pacing: a new unlock every 15–20 minutes of play early on.

## 9. Game modes
Sandbox all unlocked; Tough thresholds × 1.25.

## 10. Data & saving
New save block `progression{stage, unlocked[], rewards[]}` (save version 15, migrated from 14).

## 11. Undo/redo
Not applicable - unlocks are never undone.

## 12. Performance
Trivial.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Stage names translated.

## 15. Stability & errors
Recompute unlocks from population on load.

## 16. Art & assets
Celebration art, stage badges.

## 17. Testing
- Per stage (variants), Given population reaches the threshold, Then stage changes and its unlocks become usable.
- Given population falls, Then unlocks remain.
- Given a locked item, Then the lock message.

## 18. Documentation & sign-off
Status approved 2026-11-18 (owner, as written). Owner sign-off ☑ 2026-11-18.

## 19. Variants

| Stage | Population | Example unlocks |
| --- | --- | --- |
| Hamlet | 0 | streets, houses, wind, water tower |
| Village | 100 | corner shops, playground |
| Town | 1,000 | boulevards, police station, signals |
| City | 4,000 | high density homes, hospital, tunnels |
| Big City | 10,000 | highways, bonds, office towers |
| Metropolis | 25,000 | airport, metro (PROPOSED) |
| Megacity | 60,000 | wonders |

## 20. Lifecycle
Hamlet → Village → … → Megacity (one way).

| From | To | Condition |
| --- | --- | --- |
| Stage n | Stage n+1 | population ≥ threshold |

## 21. Combinations & conversions
Not applicable.

## Out of scope
Tech trees.

## Open questions
1. Stage names and thresholds?
   - **Recommended (PROPOSED, 2026-11-18): approve the seven names and thresholds as proposed** (0 / 100 / 1,000 / 4,000 / 10,000 / 25,000 / 60,000), with one clarification: **stages are milestones, not a second lock.** The gate on every card stays its own `unlockResidents` number, which already exists in data and already greys the card in the Services, Place, Budget, Utility, Road and Terrain panels (today's gates run 0–6,000 for service buildings, 0–10,000 for roads and zones and 0–2,000 for policies: `services.json`, `roads.json`, `placedBuildings.json`, `policies.json`). The stage a card belongs to is a label and a celebration, so approving these thresholds moves nothing the owner can already build.
2. Map expansion tiles in v1?
   - **Recommended (PROPOSED, 2026-11-18): not in v1.** They change the map, the camera limits and the save shape; the phase list already has room for them later, and v1 is judged on a city that is fun to grow, not on buying land.

## Conflicts with the Phase 6 build and their recommended answers (PROPOSED, 2026-11-18)

- **Unlocks stay unlocked: yes, and this changes live behaviour.** Today every panel compares `residents < unlockResidents` on the spot, so a city that shrinks below 2,000 loses its high school again. Recommended: record the moment an unlock happens in `progression.unlocked[]` and never remove it; the panels ask "is it in the list?" instead of comparing numbers. Sandbox stays all-unlocked.
- **Save shape:** `progression{stage, unlocked[], rewards[]}` is new, so the save goes from version 14 to **15**, with a migration that seeds `unlocked[]` from the loading city's population (an existing city keeps everything it can already build) and its stage from the same population. Old saves must still load; a test for each older version.
- **Two gating systems, one gate:** the per-card numbers win (see question 1), and `progression.json` holds the stages and their labels only. `msg.lock.population` and `msg.lock.reward` already exist in the English strings; the stage names, celebration copy and stage badges are new strings and art.
- **Tough ×1.25** (§9) is approved as written; it multiplies the thresholds once, at the same place the stage is computed, so a Tough city at 1,250 residents is a Town. This is a **new** multiplier: `modes.json → tough` carries the same × 1.25 today for build prices (`buildCostMult`), which is unrelated and stays as it is.
