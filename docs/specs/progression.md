# Progression & Unlocks

Status: draft · Phase: 7 · Owner sign-off: ☐ · Related: [building-catalog](building-catalog.md), [achievements](achievements.md), [game-modes](game-modes.md), [city-styles](city-styles.md)

## 1. Purpose
Growing the city unlocks new buildings, road types, styles and areas, giving steady goals and rewards.

## 2. Core functionality
- City stages by population (`progression.json`): Hamlet 0, Village 100, Town 1,000, City 4,000, Big City 10,000, Metropolis 25,000, Megacity 60,000 (PROPOSED, our names).
- Each card/road/policy has `unlock{population|stage|reward}`; locked cards show the label ("City, 4,000").
- Stage change: celebration card, feed post, chronicle entry.
- Rewards from scenarios/achievements unlock special items.
- Map expansion tiles (PROPOSED v1.1): buy neighbouring land squares at stages.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Using a locked item | `msg.lock.population` → "Unlocks at {n} residents." / `msg.lock.reward` → "Earned by {goal}." |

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
`progression{stage, unlocked[], rewards[]}`.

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
Status draft. Owner sign-off ☐.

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
2. Map expansion tiles in v1?
