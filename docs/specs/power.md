# Power

Status: approved · Phase: 4 · Owner sign-off: ☑ 2026-11-17 · Related: [water](water.md), [sewage](sewage.md), [pollution](pollution.md), [seasons-weather](seasons-weather.md), [map-layers](map-layers.md)

## 1. Purpose
Every building needs electricity **to operate**. Power is never a reason to refuse a build: a building is placed,
built and paid for with or without a supply, and a building with no power simply sits **inactive** until supply
reaches it (§20a). Choosing power sources is a trade-off between cost, output and pollution.

## 2. Core functionality
- **Built 2026-12-29 (unreviewed):** its buildings wear out and are repaired or replaced. Rules: `docs/DECISIONS.md`, "Utilities wear out: repair or replace".
- Sources produce MW; buildings consume MW (`buildings.json → powerUse`).
- Distribution: roads carry power automatically; **power lines** carry it across empty land (no road needed); substations extend reach; each source also powers a radius (`power.json → radiusTiles`).
- Network solver (each game hour): connected components; each component's supply is shared; if demand > supply, buildings farthest from sources lose power first.
  **Changed 2026-12-28 (owner: "Fair supply first"):** the farthest rule above no longer holds. The oldest buildings are served first and the newest wait, so nothing
  built later can switch off a building that works. Use is 0.02 MW a resident and 0.017 MW a job; plants cost upkeep only while running.
- Output varies: solar by daylight/season/cloud, wind by weather (±40 %), hydro needs a river or dam site.
- **Broken road** (owner request 2026-12-28): when up to 3 missing road tiles are what cuts a building off, its card and the
  checklist say so and "Show the gap" flies there; a red pin marks the hole (`src/engine/roadGaps.ts`). Water and garbage do the same.
- HUD meter: "supply / demand MW"; power layer shows networks (coloured = working, grey dashes = disconnected).
- **Never blocks building** (owner decision 2026-11-17): a building with no power is built normally, then sits
  **inactive** — no residents move in, no jobs, no tax, no production — and turns active by itself when supply
  reaches it. A half-built site never pauses. A completed building is **never deleted** for missing power.
- One HUD counter, shared with water and sewage, shows how many buildings are missing a utility right now (see §6).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Placement blocked/water/slope/money/locked | standard placement messages ([buildings](buildings.md)) |
| Dam with no tile on dry land (2026-12-28: it may cover water) | `msg.power.damBank` → "A dam must reach the bank: keep at least one of its tiles on dry land." |
| Hydro not on a river or dam site | `msg.power.needsRiver` → "Hydro plants need a river or a dam site." |
| Power line over a building | `msg.place.blocked` |
| Power line longer than 2 km per segment | `msg.power.lineTooLong` → "Add a pylon: lines can't span that far." |
| Coal/gas next to homes (< 64 m) | allowed with warning `msg.power.nearHomes` → "Smoke will reach the homes nearby." |

## 4. Edge cases
- Source bulldozed: affected buildings lose power next hour; they go **inactive** (§20a) and show the ⚡ badge. A half-built site still finishes and then waits inactive.
- Two networks joined by a new line: merge instantly.
- Night with only solar: brownout; feed post suggests storage or another source.
- Selling spare power to neighbours via deals ([industry-trade](industry-trade.md)): reserved MW is unavailable to the city.

## 5. Controls & UI
Utilities (`L`) → Power tab; power line drawn like a road; plant cards with MW, cost, pollution; Power layer.

## 6. Feedback
Spinning turbines, smoke from coal; a red ⚡ badge on every unpowered building; lights go dark; feed note when a
finished building is waiting for its utility ("A new building is waiting for power.").

**One HUD counter for all three utilities** (owner decision 2026-11-17): a single live readout of the number of
buildings affected by **power, water or sewage** together, refreshed on every network solve, so the player needs
one number, not three menus. The counter must fit at 375 px (checked in the phone-width browser case).

## 7. Effects on other systems
Buildings (construction, function), services, transport (metro/trams need power), pollution, budget (upkeep), approval.

## 8. Game balance
Dirty power cheap, clean power expensive. Exploit: one huge plant + no lines → radius limits; brownout ordering by distance.

## 9. Game modes
Sandbox: free; Classic as listed; Tough: upkeep × 1.25, weather swings × 1.5; Scenarios: e.g. "no coal".

## 10. Data & saving
`powerSources[{buildingId, mwBase}]`, `powerLines[{nodes[]}]`, networks recomputed on load.

## 11. Undo/redo
Placing plants and lines: undoable until another building depends on that network for > 1 day.

## 12. Performance
Solver incremental; ≤ 1 ms per hour on 3,000 buildings.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Layer uses colour + dashed lines.

## 15. Stability & errors
Solver failure → keep last result, log, retry next hour.

## 16. Art & assets
Plants per kind, pylons, substations (3 LODs), animated turbines.

## 17. Testing
- Given a wind turbine (4 MW) and 10 houses (0.3 MW each), Then all powered.
- Given demand > supply, Then the farthest buildings go dark first. **Changed 2026-12-28 (owner: "Fair supply first"):** the newest go dark first.
- Given one road tile is missing between plant and house, Then the card names the gap, a pin marks it, and joining the road brings power (`roadGaps.test.ts`, `supply.spec.ts`).
- Given a building without supply, Then a pin with the utility's symbol stands over it at one screen size, joined with near ones when far away.
- Given fog or dark skies cut a plant, Then the player is warned beforehand and the building's card names the weather.
- Per variant, Given placement, Then output/pollution/upkeep match the table; hydro off-river refused.
- Given a line > 2 km, Then `msg.power.lineTooLong`.
- Given a building placed with no power source, Then it is built and charged normally, and it sits **inactive**: population, jobs and tax stay 0.
- Given supply reaches an inactive building, Then it turns active by itself and its badge and the HUD count clear.
- Given a half-built site whose power is cut, Then construction still finishes and the building waits inactive.
- Given a city missing power, water and sewage in different places, Then the single HUD counter shows the combined number of affected buildings, and it fits at 375 px.
- Given a source bulldozed, Then buildings lose power within 1 hour, go inactive, and nothing is deleted.
- Given night and solar only, Then output 0, buildings go inactive and the brownout post appears.
- Lifecycle transitions and undo per row.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-17, as written: the plant table in aspect 19 is the approved starting
balance, batteries stay out of v1, and power is needed to **operate**, never to build (§1, §20a).

## 19. Variants

| Source | Cost | MW | Upkeep/day | Air pollution | Radius tiles | Needs | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Wind turbine | 4,000 | 4 (weather ±40 %) | 25 (was 40; changed 2026-12-28) | none | 3 | open ground | start |
| Solar farm | 9,000 | 12 (day only) | 60 | none | 4 | flat 4×4 | 1,000 res |
| Coal plant | 15,000 | 60 | 300 | high | 8 | road | start |
| Gas / CHP plant | 22,000 | 60 | 350 | medium | 8 | road | 2,000 res |
| Hydro dam | 40,000 | 80 | 200 | none | 10 | river/dam site | 4,000 res |
| Substation | 1,500 | — | 10 | none | +6 reach | — | start |
| Power line | 40 per tile | — | 0.2/tile | none | — | — | start |

Every value in this table is **approved as a starting value** (owner, 2026-11-17) and lives in `power.json`.

## 20. Lifecycle

```text
Placed ─▶ Constructing ─▶ Running ─(fuel/weather)─▶ Reduced ─▶ Running
                              ├─old 40 years─▶ Worn (−20 % output) ─refit─▶ Running
                              ├─disaster─▶ Ruin
                              └─switch off─▶ Off
```

| From | To | Condition | Effect |
| --- | --- | --- | --- |
| Constructing | Running | built + road access | adds MW |
| Running | Reduced | night/weather | MW drops |
| Running | Off | switched off by player | saves upkeep |
| Running | Worn | 40 years | −20 % output |
| any | Ruin | disaster | network loses MW |

### 20a. Building supply state (owner decision 2026-11-17)

A **building** — not a source — has a supply state, recomputed on every network solve:

| State | Meaning | Effect |
| --- | --- | --- |
| Active | has power within reach | normal: residents move in, jobs work, tax accrues |
| Inactive | no power | no residents, no jobs, no tax, no production; red ⚡ badge; counted in the one HUD counter |

- A missing utility **never** blocks a build, pauses a site or deletes a building. A half-built site finishes,
then waits inactive.
- The state clears by itself when supply reaches the building (a new line, a new plant, two networks joined).
- Water follows the same rule (`water.md` §20a). Sewage has a **delayed** consequence instead: it never blocks
and it never makes a building inactive, but it costs happiness and empties homes after 14 days (`sewage.md` §2).
- **Road, power, water and sewage are all warnings now** (Phase 3 rule kept): none of them is a placement refusal.

## 21. Combinations & conversions
Coal plant can be refitted to gas (cost 60 % of gas price, **PROPOSED** — the refit itself is Phase 13 upgrade
work, not Phase 4). Networks merge when connected.

## Out of scope
Batteries/storage (backlog), nuclear.

## Open questions
None open — both answered by the owner on 2026-11-17:
1. ~~Add storage batteries in v1?~~ — **No.** Batteries stay out of v1 (they remain a post-MVP idea).
2. ~~Values in aspect 19 OK?~~ — **Yes**, the whole table is approved as written, as starting values.

## Settled 2026-11-17 — a plant needs a street beside it

A utility building works only when a street runs within one tile of any of its cells. A plant built on open
ground finishes normally, then reads **waiting for a road** and serves nothing until a street arrives; it is
never removed, and it starts working by itself the moment the street is there. The game says so twice: a feed
note when a plant finishes with no road, and a line in the Utilities panel counting how many plants are waiting.
Owner decision 2026-11-17 (DECISIONS 2026-11-17 build choices, row 5).


**Changed 2026-12-29 (owner's design of 2026-12-28):** spare power can be stored, which version 1 left out. A power store is an add-on for one plant. Rules: `building-ideas.md`.
