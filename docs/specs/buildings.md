# Buildings: Homes, Shops, Offices, Industry

Status: approved · Phase: 3 (growth, placing, construction), 7 (levels, decline) · Owner sign-off: ☑ 2026-11-16 · Related: [zoning](zoning.md), [building-catalog](building-catalog.md), [city-styles](city-styles.md), [population-demand](population-demand.md), [bulldoze-undo](bulldoze-undo.md)

## 1. Purpose
Buildings are what the city is made of. They grow on zoned lots, house people and jobs, level up as the area improves, and decline when needs are not met. Players may also place and stretch buildings directly.

## 2. Core functionality
- Two ways in: **grown** on zones (automatic) or **placed** from the catalogue (player picks a card and drags an outline).
- Stretchable buildings: drag a rectangle, the model regenerates to fit (min/max per card); floors with `[` `]`; add a wing (Shift+drag); cut tiles (Ctrl+drag); rotate front (R); variant (Tab).
- Needs to start construction: **road access and demand only**. **Owner decision 2026-11-17 (supersedes the
  2026-11-16 utility flag here):** power, water and sewage never block building. A building with no power or
  no water is placed and built normally, then sits **inactive** — no residents move in, no jobs, no tax — and
  turns active by itself when supply reaches it ([power](power.md) §20a). Sewage missing → still builds, homes
  move in, then −happiness and homes empty after 14 days. A half-built site never pauses; a completed building
  is never deleted for a missing utility.
- **Pace (owner request 2026-12-28):** ready lots start a few at a time, not all at once: per zone type,
  (`startPace.basePerDay` + `shareOfWaiting` × waiting lots) a day, slower at low demand; the first starts at once, the street
  side goes first. A waiting lot is staked out with pegs and string.
- Construction time by size: `buildings.construction.daysPerFloorArea` → about 0.5 day (small) to 2 days (towers) (PROPOSED). Only advances while time runs.
- Levels 1–5 (homes) / 1–3 (others); each level adds capacity and tax. Upgrade automatic when land value, services and demand pass thresholds (`buildings.levels[n].requires`), or bought early from the inspector with a shown payback ("pays back in N days").
- Decline: missing utilities, low land value, pollution or no services → unhappy → empty → abandoned.
- Old buildings get an era and may join a heritage district ([districts](districts.md)).
- **Placement details seen in the reference:** price scales with the stretched size (a 1×1 bakery card at ₵1,000 cost ₵1,400 when stretched); the front turns automatically to face the nearest street (R rotates); a **Fill** option fills the outline with the building; stretch limits are shown live ("16 m, 2 tiles, max").
- **Home parking at night:** homes generate parked cars at night; shortage shown in the inspector ("14 cars at home at night: 8 in their own spaces, 6 with no space; no lot with free spaces within 100 m: build one nearby") and lowers happiness slightly.
- **Utility badges** in the inspector include duration and cause for failures, e.g. "garbage for 6 d: landfill full".

## 3. Validation
Applies to placed buildings; grown buildings are validated by [zoning](zoning.md).


| Blocked case | Message key → English |
| --- | --- |
| Overlaps buildings/roads/props | `msg.place.blocked` → "Blocked by {name} and {n} more." |
| No road access (placed) | allowed with warning `msg.place.noAccess` → "No road yet. Construction will wait until you build a street to it." |
| On water | `msg.place.water` → "You can't build on water." |
| Sidewalk of a street under the outline | `msg.place.sidewalk` → "The street's sidewalk is in the way." (seen in the reference) |
| Neighbouring house would overlap after stretching | `msg.place.neighbour` → "Won't fit here: a neighbouring house is in the way." (seen in the reference) |
| Slope > 35 % | `msg.place.tooSteep` → "Too steep to build here." |
| Stretch beyond card min/max | outline stops at the limit; `msg.place.sizeLimit` → "This building can be {min}–{max} tiles." |
| Floors beyond limit | `msg.place.floorLimit` → "{min}–{max} floors for this building." |
| Not enough money | `msg.money.notEnough` |
| Locked card | `msg.lock.population` / `msg.lock.reward` → "Earned by finishing {goal}." |
| Outside map | `msg.place.outside` |
| Upgrade without money | button disabled, `msg.money.notEnough` |
| Upgrade while unhappy | `msg.buildings.cantUpgrade` → "Fix {problem} before upgrading." |

## 4. Edge cases
- Utility cut during construction: construction **still finishes**; the finished building then waits **inactive** until supply is restored (owner decision 2026-11-17).
- Bulldozed during construction: 100 % refund if placed by the player that day.
- Lot loses road access after being built: building keeps working 3 days, then declines.
- Disaster hits: becomes ruin ([disasters](disasters.md)).
- Zone changed under it: "wrong zone" (see [zoning](zoning.md)).
- Stretch over slope tiers: cost uses the steepest tier.
- Paused: placement allowed; construction waits.

## 5. Controls & UI
Category buttons (Housing `Y`, Shops `U`, Offices `O`, Industry `J`); card panel with filters (Stretchable / Ready-made / Auto); placement bar: shape presets (rectangle, L, U, ring, T), floors −/+, variant ◀ ▶, front rotate, Grid/Free toggle. Inspector on click: Manage tab (stats, badges, upgrade, switch off for services, bulldoze, Show/Orbit/Walk) and Building tab (Stretch, One more, Move).

## 6. Feedback
**Built 2026-12-29 (`life-animations.md`):** buildings react when they go up, level up or lose power. Rules: `docs/DECISIONS.md`, "Animations that tell you something".

Ghost with footprint; scaffold and crane during construction; pop-bounce on completion with a dust puff and a ribbon post in the feed; green up-arrow pin when an upgrade is available; warning icons (no power ⚡, no water 💧, no sewage) above buildings; smoke for abandoned.

## 7. Effects on other systems
Population and jobs, taxes, utility demand, traffic, garbage, pollution (industry), land value, services load, approval.

## 8. Game balance
Price per resident falls with density (about 140 → 70 per resident, PROPOSED from research scale). Upgrade payback 20–40 days. Exploit: placing then bulldozing to farm refunds → refunds only same day; grown buildings give no refund.

## 9. Game modes
Sandbox: free, all unlocked, instant upgrade allowed. Classic: as listed. Tough: construction × 1.5 time, upgrade cost × 1.5. Scenarios: may lock categories.

## 10. Data & saving
`buildings[{id, defId, styleId, variant, footprint:{x,y,w,d,rot}, floors, level, state, builtDay, placedBy:"player"|"growth", residents, jobsFilled, flags}]`.

## 11. Undo/redo
Placing, stretching, moving: one undo step each. Undo blocked after construction completes and people moved in (`msg.undo.blockedByLater`).

## 12. Performance
Instanced meshes per model and LOD; parametric models cached by size key; ≤ 3,000 buildings at 60 FPS on a mid laptop; phone on Low uses LOD 2 beyond 200 m.

## 13. Platforms & inputs
Mouse full; touch: drag outline, pinch-free stepper buttons for floors/variant.

## 14. Languages & accessibility
Building names and stats translated; warning icons have text tooltips.

## 15. Stability & errors
Missing model → placeholder box with a log entry (never shown in release builds).

## 16. Art & assets
**Grown buildings (owner request 2026-12-28):** the catalogue's own models, chosen by zone and density (`src/data/zoneModels.json`), side by side along the plot's street, with a garden (homes) or car park (the rest) behind. Colours vary per building.

Per style: houses, townhouses, walk-ups, blocks, towers, shops, malls, offices, factories; detail bar from the Build Guide (window frames, roofs, shopfronts); 3 LODs; parametric facade kits for stretchable buildings.

## 17. Testing
- Given a waiting lot with power+water+demand, When time runs, Then construction completes in the configured days.
- Given a long street of waiting lots, When time runs, Then one starts at once, the rest follow over days, and all of them start.
- Given power cut mid-construction, Then construction still finishes and the building waits inactive.
- Given water but no sewage, Then the building completes with a sewage warning.
- Per variant (each row of aspect 19), Given its upgrade requirements, Then it levels up to the next row's values.
- Per validation row, one test (blocked, water, slope, size limit, floors, money, locked, outside).
- Given an upgrade bought early, Then cost is charged and payback shown.
- Per lifecycle transition (aspect 20), one test, including what happens to residents.
- Undo tests for place, stretch, move.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-16, as written: the level table and capacities are the starting
balance, decline runs 7 / 14 / 30 days, a move after people have moved in costs 25 % of the price, construction
takes about 0.5–2 days, and the utility needs sit behind `requiresUtilities` until Phase 4.

**Owner update 2026-11-17:** utilities are needed to **operate**, never to build. A lot and its building never wait
for power or water to be placed or finished; the building only sits inactive afterwards ([power](power.md) §20a).

## 19. Variants

| Category | Level | Example form | Residents / jobs | Floors | Tax/day (at 10 %) | Upgrade needs |
| --- | --- | --- | --- | --- | --- | --- |
| Homes | 1 | detached house | 3–8 res | 1–2 | 6 | — |
| Homes | 2 | townhouse row | 10–20 | 2–3 | 14 | land value ≥ modest, school + clinic coverage |
| Homes | 3 | walk-up / small block | 20–60 | 3–5 | 40 | land value ≥ middle, park within 400 m |
| Homes | 4 | apartment block | 60–130 | 5–9 | 90 | land value upscale, all services ≥ 80 % |
| Homes | 5 | residential tower | 200–430 | 10–30 | 250 | land value elite, metro or bus stop within 300 m |
| Shops | 1 | corner shop | 7 jobs | 1–2 | 5 | customers ≥ 50 |
| Shops | 2 | shopping parade | 20 | 2–3 | 15 | customers ≥ 300 |
| Shops | 3 | department store / mall | 70–350 | 3–6 | 60 | customers ≥ 2,000 |
| Offices | 1 | studio office | 22 | 2–3 | 18 | educated workers ≥ 20 |
| Offices | 2 | office block | 90–130 | 5–8 | 80 | high-school share ≥ 50 % |
| Offices | 3 | office tower | 200–850 | 10–40 | 300 | university share ≥ 20 % |
| Industry | 1 | workshop | 8–20 | 1–2 | 6 | — |
| Industry | 2 | factory | 40–100 | 2–3 | 30 | freight access |
| Industry | 3 | large plant | 130–400 | 3–4 | 120 | highway within 1 km |

**Built 2026-12-28 (owner: automatic upgrades on):** land value decides for homes, shops and offices, a highway within 1 km for industry level 3; the other needs in this table are not separate rules yet. See `docs/DECISIONS.md`.

All PROPOSED, in `buildings.json` + `balance.json → buildings.levels`.

## 20. Lifecycle

```text
Waiting ─▶ Constructing ─▶ Built L1 ─▶ … ─▶ Built L5
               │ (utility cut: Paused)  │
               │                        ├─needs unmet 7 days─▶ Declining ─14 days─▶ Abandoned ─30 days─▶ Ruin (clearable)
               │                        ├─needs met again─▶ Built
               │                        ├─disaster─▶ Ruin
               │                        └─bulldoze─▶ Cleared lot
```

| From | To | Condition | Blocked by | People / money / vehicles |
| --- | --- | --- | --- | --- |
| Waiting | Constructing | road + power + water + demand | missing need | Placed: cost paid at placement |
| Constructing | Paused | power/water lost | — | — |
| Constructing | Built L1 | time elapsed | paused | Residents/workers move in over 1 day; medium homes 2 days, high-density homes 4 days (2026-12-28) |
| Built Ln | Built Ln+1 | requirements met for 3 days, or bought | unhappy, money | Capacity rises; tax rises |
| Built Ln | Built Ln−1 | requirement lost for 14 days (downgrade) | — | Extra residents move out |
| Built | Declining | a need unmet 7 days | — | Happiness falls; some leave |
| Declining | Built | needs met | — | — |
| Declining | Abandoned | 14 more days | — | All leave; no tax; crime + fire risk up |
| Abandoned | Ruin | 30 days or disaster | — | — |
| any | Cleared | bulldoze | protected heritage | Residents leave; refund per rule |

## 21. Combinations & conversions
- Adjacent buildings may merge visually (row houses) when same style and type.
- Homes cannot convert to shops; re-zone and rebuild instead.
- Placed buildings can be stretched or moved (Building tab) while empty or under construction; after move-in, Move costs 25 % of price.

## Out of scope
Interior views, per-citizen homes in v1 (aggregated).

## Open questions
None open — answered by the owner on 2026-11-16: the level table is approved **as a starting balance** to tune
while playing, decline is **7 / 14 / 30 days**, and a **move after move-in costs 25 %**.
