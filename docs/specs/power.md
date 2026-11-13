# Power

Status: draft · Phase: 4 · Owner sign-off: ☐ · Related: [water](water.md), [sewage](sewage.md), [pollution](pollution.md), [seasons-weather](seasons-weather.md), [map-layers](map-layers.md)

## 1. Purpose
Every building needs electricity to be built and to keep working. Choosing power sources is a trade-off between cost, output and pollution.

## 2. Core functionality
- Sources produce MW; buildings consume MW (`buildings.json → powerUse`).
- Distribution: roads carry power automatically; **power lines** carry it across empty land (no road needed); substations extend reach; each source also powers a radius (`power.json → radiusTiles`).
- Network solver (each game hour): connected components; each component's supply is shared; if demand > supply, buildings farthest from sources lose power first.
- Output varies: solar by daylight/season/cloud, wind by weather (±40 %), hydro needs a river or dam site.
- HUD meter: "supply / demand MW"; power layer shows networks (coloured = working, grey dashes = disconnected).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Placement blocked/water/slope/money/locked | standard placement messages ([buildings](buildings.md)) |
| Hydro not on a river or dam site | `msg.power.needsRiver` → "Hydro plants need a river or a dam site." |
| Power line over a building | `msg.place.blocked` |
| Power line longer than 2 km per segment | `msg.power.lineTooLong` → "Add a pylon: lines can't span that far." |
| Coal/gas next to homes (< 64 m) | allowed with warning `msg.power.nearHomes` → "Smoke will reach the homes nearby." |

## 4. Edge cases
- Source bulldozed: affected buildings lose power next hour; warning icons; construction pauses.
- Two networks joined by a new line: merge instantly.
- Night with only solar: brownout; feed post suggests storage or another source.
- Selling spare power to neighbours via deals ([industry-trade](industry-trade.md)): reserved MW is unavailable to the city.

## 5. Controls & UI
Utilities (`L`) → Power tab; power line drawn like a road; plant cards with MW, cost, pollution; Power layer.

## 6. Feedback
Spinning turbines, smoke from coal; ⚡ icon on unpowered buildings; lights go dark; feed: "Construction sites are short on power."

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
- Given demand > supply, Then the farthest buildings go dark first.
- Per variant, Given placement, Then output/pollution/upkeep match the table; hydro off-river refused.
- Given a line > 2 km, Then `msg.power.lineTooLong`.
- Given a source bulldozed, Then buildings lose power within 1 hour and construction pauses.
- Given night and solar only, Then output 0 and brownout post.
- Lifecycle transitions and undo per row.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Source | Cost | MW | Upkeep/day | Air pollution | Radius tiles | Needs | Unlock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Wind turbine | 4,000 | 4 (weather ±40 %) | 40 | none | 3 | open ground | start |
| Solar farm | 9,000 | 12 (day only) | 60 | none | 4 | flat 4×4 | 1,000 res |
| Coal plant | 15,000 | 60 | 300 | high | 8 | road | start |
| Gas / CHP plant | 22,000 | 60 | 350 | medium | 8 | road | 2,000 res |
| Hydro dam | 40,000 | 80 | 200 | none | 10 | river/dam site | 4,000 res |
| Substation | 1,500 | — | 10 | none | +6 reach | — | start |
| Power line | 40 per tile | — | 0.2/tile | none | — | — | start |

PROPOSED values in `power.json`.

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

## 21. Combinations & conversions
Coal plant can be refitted to gas (cost 60 % of gas price, PROPOSED). Networks merge when connected.

## Out of scope
Batteries/storage (backlog), nuclear.

## Open questions
1. Add storage batteries in v1?
2. Values in aspect 19 OK?
