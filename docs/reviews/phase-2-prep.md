# Phase 2 prep (step 2.0) — Roads

Status: prep only, written 2026-11-14 by Freebuff (a non-Claude model).
**No code was written or changed.** This file is reading notes for the Claude sessions that build steps 2.1–2.6.
Phase 2 is Claude-only (AGENTS.md, CLAUDE-ONLY PHASES); this document does not change any spec, and nothing here is a rule until Claude builds it or the owner decides it.

What this file is for: so Claude reads this instead of re-reading all four specs in full. It lists what the specs do not say, every rule/variant/transition that needs a test, the hover cases, the Phase 1 hooks roads must use, and the reference checklist for step 2.6.

What was read:
`AGENTS.md` · `docs/phases/phase-2.md` · `docs/specs/roads.md` · `docs/specs/road-structures.md` · `docs/specs/junctions.md` · `docs/specs/bulldoze-undo.md` · `docs/standards/FEATURE_STANDARD.md` · `docs/standards/REFERENCE_COMPARISON.md` · `docs/specs/README.md` · `docs/PROGRESS.md` · `docs/prompts/NEXT_SESSION_PROMPT.md` · `src/engine/world.ts` · `src/engine/preview.ts` · `src/engine/commands.ts` · `src/engine/refunds.ts` · `src/engine/terrainTools.ts` · `src/engine/terrainEditor.ts` · `src/save/schema.ts` · `src/save/migrations.ts` · `src/save/save.ts` · `src/data/saves.json` · `src/data/bulldoze.json` · the `msg.*` block of `src/i18n/locales/en.json` · CityRT guide section F4 (behaviour only).

Spec approval check: `roads.md`, `road-structures.md`, `junctions.md`, `bulldoze-undo.md` are all **approved** in `docs/specs/README.md` and in each file's aspect 18. Building may start.

---

## 1. Spec gaps

Format: `REVIEW:` + the spec line + what is missing. Nothing below has been edited into the specs.

### 1.1 roads.md

| # | Location | Quote / problem |
| --- | --- | --- |
| R-01 | aspect 10 | `roads.nodes[{id,x,y,z}]`, `roads.edges[{id,from,to,typeId,curve:{cx,cy},profile,levels[],surface,sideL,sideR,builtDay}]` — **conflicts with the save schema that already exists**: `src/save/schema.ts` has `SavedRoads { tiles: number[] }` and `src/data/saves.json` is `currentVersion: 1`. `REVIEW:` Which is the saved truth? A tile list cannot hold type, curve, level, surface or bridge. Step 2.1 must pick nodes/edges (the spec) and migrate `{tiles}` into it. |
| R-02 | aspect 3 | `msg.place.outside` → "That goes off the map." The English file has **no such key**; it has `msg.place.offMap` ("Move the pointer over the map") and `msg.place.outOfBounds` ("Outside the map"). `REVIEW:` Key name must be `msg.place.outOfBounds` (the approved English text already exists) or a new key added — not `msg.place.outside`. |
| R-03 | aspect 3 | `msg.place.blocked` → "Blocked by {name} and {n} more." The existing key says only `"Blocked by {name}"` (`en.json`). `REVIEW:` The "and {n} more" part needs the key text changed (and the same for terrain, which shares the key) — decide before 2.1 or the message silently loses the count. |
| R-04 | aspect 3 | "Through a building — overlap with any building footprint". Nothing is said about **scenery** (map starting buildings, trees). Phase 1 refuses scenery with `msg.place.blocked` naming it. `REVIEW:` Confirm scenery blocks roads with the same message (recommended: yes, same rule as buildings). |
| R-05 | aspect 2 + 19 | Cost = `length × costPerTile × slope multiplier × terrain type multiplier`. The **slope multiplier values are not given anywhere**. Terrain type multiplier exists (`src/data/terrain.json` → `buildCostMult`). `REVIEW:` Needs a small table (e.g. 0–3 % ×1.0, 3–6 % ×1.15, 6–10 % ×1.35) marked PROPOSED. |
| R-06 | aspect 19 | No **width in cells** for any type. Only lanes (1–6). Cell = 8 m (`TERRAIN.cellMeters`), so a 4-lane road is ~2 cells wide, but `roadCells` is a set of single cells and the hover marker is "a square (one tile)". `REVIEW:` How many 8 m cells wide is each type? Without this, occupancy, the ghost and the cost-per-tile rule disagree. Question 1 to the owner. |
| R-07 | aspect 2 + 19 | Min curve radius **12 m (street) and 8 m (pedestrian)** against 8 m cells. A 12 m radius cannot be drawn on an 8 m grid; a 2-cell radius is 16 m. `REVIEW:` Curves must be smooth splines with rasterised occupancy, and then "radius ≥ 12 m" is a mesh rule, not a tile rule. Ask the owner (question 2) before 2.2. |
| R-08 | aspect 3 + road-structures 19 | "Auto-converts to a bridge if span ≤ max". Which max — the **road type's** max span (street 64 m) or the **bridge style** the player has unlocked (arch 128 m at 1,000 res, cable 256 m at 10,000 res)? Taken literally, a street can never use arch or cable, so those rows are unreachable. `REVIEW:` Question 3. |
| R-09 | aspect 2 | Numbers without a named config file/key: `roads.snap.endMeters` 6, `roads.snap.angleStepDeg` 15, min length 8 m, level step 5.4 m (+1 / +0.5 m), steep override 15 % and ×2, lamps every 24 m, junction spacing 16 m, junction angle 20°. Aspect 19 says "stored in `roads.json`" but no `roads.json` exists in `src/data`. `REVIEW:` FEATURE_STANDARD aspect 2 requires file + key for every number. |
| R-10 | aspect 4 | "Turnaround added if length > 64 m" on a dead end: no cost, no art, no test, no config key. `REVIEW:` Keep as free cosmetic (recommended) and say so, or drop. |
| R-11 | aspect 4 | "Two roads overlapping along the same line: merge into one with the higher type" — no money rule (aspect 21 says pay the difference) and no refusal case for overlapping at different levels (that is `msg.structures.sameLevel`). `REVIEW:` One sentence tying aspect 4 to aspect 21. |
| R-12 | aspect 5 + variants | "Highway | 4–6 | per side" — lane count is a range and "per side" is undefined. Also the toolbar lists **Ramp** as a shape *and* "Highway ramp" as a type; a ramp is both, `REVIEW:` clarify. |
| R-13 | aspect 9 vs terrain | Tough = **costs × 1.25, upkeep × 1.25**. Terrain uses × 1.5 (`TERRAIN.modes.toughCostMult`, PROGRESS says Tough ×1.5). Two different Tough multipliers in one game. `REVIEW:` Pick one number for all features. |
| R-14 | aspect 20 | The table has both `none → Hover` and `none → Preview`, plus `Hover → Preview`. Hover is not a saved state and no money moves. Harmless, but the "one test per transition" rule will produce duplicate tests. `REVIEW:` Treat Hover as part of Preview for testing. |
| R-15 | aspect 20 + open q. 3 | `Built → Worn (after 20 years)` and `Built → Wrecked` are marked "not in v1" / disaster work. Phase 2's "every transition tested" cannot include them. `REVIEW:` Question 5. |

### 1.2 road-structures.md

| # | Location | Quote / problem |
| --- | --- | --- |
| S-01 | aspect 19 | "PROPOSED values in `structures.json`" while `roads.md` aspect 19 says its values were "approved by the owner as starting values on 2026-11-13". `REVIEW:` The structure rows (×3 / ×3.5 / ×4.5 / ×4 / ×6, 6 / 8 / 12 m clearance) are **still PROPOSED** per this spec. Owner sign-off needed before 2.4. |
| S-02 | aspect 19 vs aspect 2 | Bridge style is "chosen by span" (beam ≤64, arch 64–128, cable 128–256), but arch needs 1,000 res and cable 10,000 res. A 100 m crossing before 1,000 residents has a valid style but a locked one. `REVIEW:` Locked style → refuse with `msg.lock.population`, or fall back to beam beyond its span? Question 3. |
| S-03 | aspect 19 | Viaduct "level ≥ +1" but unlock 1,000 res; Tunnel "level ≤ −1" but unlock 4,000 res. Pressing level +1 at 200 residents: refuse (`msg.lock.population`) or silently stay on the ground? Not stated, no test. `REVIEW:` Refuse the level step with the lock message (recommended). |
| S-04 | aspect 20 vs roads.md | Structures wear out after **30 years**; roads say wear is **not in v1**. `REVIEW:` Both Worn rows are later work; align the wording. |
| S-05 | aspect 3 | "Viaduct higher than 40 m" (`msg.structures.tooHigh`) and "Tunnel deeper than 40 m or longer than 1 km" — but the level stepper is 5.4 m steps from ground: 7 steps = 37.8 m, 8 steps = 43.2 m, so 40 m is unreachable as a limit (the 8th step is always refused). `REVIEW:` Say "max 7 levels up / 7 down" or change the number to 43.2 m. |
| S-06 | aspect 3 | "Tunnel under water … (PROPOSED)" message key, but open question 1 says it is decided (not in v1, validation stays). `REVIEW:` Remove PROPOSED from the key; the rule is approved. |
| S-07 | aspect 3 | `msg.structures.clearance` "Viaduct too low over a road (< 5 m clearance)". Nothing on clearance over a **building**, over water (6/8/12 m per aspect 2) or over a rail line. `REVIEW:` Add the missing clearance cases or state "roads only in v1". |
| S-08 | aspect 3 + 15 | "Pier inside terrain is auto-fixed by moving the pier ±4 m, else `msg.roads.invalidShape`" — 4 m is not a config key and there is no deterministic rule for which way. `REVIEW:` Name the key, and make the move deterministic (away from the road's centre line). |
| S-09 | aspect 2 | Piers every 24 m, automatic ramps at the ends "with the type's max grade" — ramp length therefore varies with type, and the **ramp cost multiplier (×2) is not included** in the viaduct ×4. `REVIEW:` Say ramps are priced at the viaduct rate (simplest) or add a ramp row. |
| S-10 | aspect 17 | "Given a 50 m river and a street … a beam bridge at cost × 3 on the water tiles" — "on the water tiles" contradicts aspect 19 (bridge pricing per deck tile) and roads.md (per 8 m of length). `REVIEW:` Price the whole deck span at ×3, not only cells that are water. |

### 1.3 junctions.md

| # | Location | Quote / problem |
| --- | --- | --- |
| J-01 | aspect 2 | "signals (fixed 30 s cycle, PROPOSED)" while open question 1 says decided (fixed 30 s). `REVIEW:` Drop PROPOSED — it is approved. |
| J-02 | aspect 8 | "Cost: mini 2,000, medium 4,000, large 7,000 (PROPOSED)" while open question 2 says approved. `REVIEW:` Aspect 8 still carries PROPOSED text; the numbers are approved. |
| J-03 | aspect 3 | "Junction slope > 6 %" refused, but a street may be built on 10 % and a pedestrian street on 12 %. A legal road can therefore contain a junction that is refused — and nothing says whether the **whole road** is refused or just the junction, nor what happens to a junction that becomes too steep after a terrain edit. `REVIEW:` Decide: junction inherits the road's grade check, and the 6 % rule applies to the flat area an **engineered roundabout** needs. |
| J-04 | aspect 3 | "Junction on a bridge span — allowed only if the span is ≥ 48 m wide deck (PROPOSED)". "48 m wide deck" mixes span (length) and width. `REVIEW:` Say "deck width ≥ 48 m" or "span ≥ 48 m"; number still PROPOSED. |
| J-05 | aspect 3 + 17 | `msg.junctions.tooManyArms` is refused during a **road draw** (the 7th arm), yet the rule lives in the junctions spec. `REVIEW:` Step 2.3 owns the test; note it in `phase-2.md` so 2.1 does not try to build it. |
| J-06 | aspect 2 | Right-of-way rank lists `highway > avenue > four-lane > boulevard > street > one-way > pedestrian` — **7 of the 12 base road types**. Main street, curbside street (×2), highway ramp are missing. `REVIEW:` Give all 12 a rank. |
| J-07 | aspect 19 vs 3 | Roundabout sizes are "3–5 arms" (mini) and "3–6" (medium, large), but no message for "mini roundabout with 6 arms". `REVIEW:` Add `msg.junctions.armsForSize` or refuse to offer the size in the bar. |
| J-08 | aspect 21 | "Signals on a roundabout: not allowed." No message key. `REVIEW:` Needs a key (e.g. `msg.junctions.signalsOnRoundabout`). |
| J-09 | aspect 20 | `Roundabout → Auto` on "Revert / bulldoze island": nothing says whether the roundabout cost is refunded, or at what rate. `REVIEW:` Refund the roundabout cost same-day 100 % / later 50 % (matches roads). |
| J-10 | aspect 17 | "Per control type, Given a junction, Then the control is placed and traffic obeys it" — "traffic obeys it" is Phase 11. `REVIEW:` Phase 2 tests placement/money/undo only; behaviour is Phase 11. |

### 1.4 bulldoze-undo.md

| # | Location | Quote / problem |
| --- | --- | --- |
| B-01 | aspect 2 vs 19 | "confirm for drag-box over > 10 items" versus the variants table row **Road = confirm: no**. A drag-box over 12 road tiles is both. `REVIEW:` Question 4. |
| B-02 | aspect 4 | "restores the building and its residents if within 1 game hour (PROPOSED)" — roads.md aspect 11 sets no time limit for undoing a road. `REVIEW:` No time limit for roads, or the same hour? |
| B-03 | aspect 19 | "Road | per roads spec" — but roads.md never says what a **bridge, viaduct or tunnel** refunds (×3 / ×4 / ×6 build cost), nor whether ramps and street furniture are refunded. `REVIEW:` Refund the full charged amount at the road's refund rate, including structures. |
| B-04 | aspect 19 | "Ruin | — (costs clear price)" — no clear price, no config key. Not Phase 2 work, but it will block Phase 10 tests. `REVIEW:` note only. |
| B-05 | aspect 3 + roads 11 | "Undo blocked if a building now depends on it" — buildings arrive in Phase 3, so Phase 2 cannot test this with real data. `REVIEW:` Step 2.5 registers the `canUndo` hook and tests it with a stub dependent (e.g. `world.buildingCells` set by hand), and the real test moves to Phase 3. |
| B-06 | aspect 17 | "Given 101 actions, Then only the last 100 can be undone" — already true in `src/engine/commands.ts` (`MAX_UNDO_STEPS = 100`) and tested in Phase 0. `REVIEW:` No new test needed for Phase 2; say so in the phase file. |

### 1.5 Cross-spec disagreements (one row each)

| Between | Disagreement | Suggested resolution (PROPOSED) |
| --- | --- | --- |
| roads 20 / road-structures 20 | Road wear after 20 years vs 30 years, both "not in v1"/not stated | Both later; one shared number when built |
| roads 9 / terrain mode | Tough ×1.25 vs Tough ×1.5 | One game-wide number in `balance.json` |
| roads 3 / road-structures 19 | Span limit by road type vs by unlocked bridge style | Question 3 |
| roads 8 / bulldoze 2 | Road refund 100/50 % vs confirm rule; roads.md adds "highways reduce land value" | Refunds already agree (`src/engine/refunds.ts` maps `road` to same-day 100 / later 50) |
| junctions 3 / roads 19 | Junction slope 6 % vs road grade 10–12 % | Junction inherits road grade; 6 % only for roundabouts |
| junctions 19 / junctions 2 | Arm-count ranges per size vs "up to 6 arms" for all | Size-specific refusal message |
| road-structures 2 / junctions 3 | Bridge deck junction needs "48 m wide deck" vs bridges 1–2 cells wide | Deck width per structure row |

---

## 2. Test checklist

Every row below needs one automated test. Columns: **id** · **rule in plain words** · **expected result** (allowed, or refused with this message key) · **step** (2.1–2.5 from `docs/phases/phase-2.md`).

### 2.1 roads.md — validation rules

| id | Rule | Expected | Step |
| --- | --- | --- | --- |
| R-V01 | Grade above the type's max, no override | refused `msg.roads.tooSteep` | 2.2 |
| R-V02 | Road crosses water, span within the type's max | allowed → bridge (see 2.2 table) | 2.4 |
| R-V03 | Road crosses water, span over the max | refused `msg.roads.spanTooLong` | 2.4 |
| R-V04 | Road overlaps any building footprint | refused `msg.place.blocked`, names the building | 2.1 |
| R-V05 | Road overlaps scenery | refused `msg.place.blocked`, names it (R-04) | 2.1 |
| R-V06 | Curve radius below the type's minimum | refused `msg.roads.tooSharp` | 2.2 |
| R-V07 | Road shorter than 8 m | refused `msg.roads.tooShort` | 2.1 |
| R-V08 | Two roads meet at less than 20° | refused `msg.roads.angleTooTight` | 2.3 |
| R-V09 | New junction less than 16 m from another junction | refused `msg.roads.junctionTooClose` | 2.3 |
| R-V10 | Any point outside the map | refused `msg.place.outOfBounds` (R-02) | 2.1 |
| R-V11 | Cost greater than money (Classic/Tough) | refused `msg.money.notEnough` with `{cost}` | 2.1 |
| R-V12 | Cost exactly equal to money | allowed, money ends at 0 | 2.1 |
| R-V13 | Type not unlocked for this population | refused `msg.lock.population` with `{n}` | 2.1 |
| R-V14 | Through a protected landmark/heritage building | refused `msg.place.protected` with `{name}` | 2.1 |
| R-V15 | Highway drawn into a street without a ramp | refused `msg.roads.needsRamp` | 2.4 |
| R-V16 | Self-intersecting spline | refused `msg.roads.invalidShape` | 2.2 |
| R-V17 | Steep override off, 12 % street | refused `msg.roads.tooSteep` | 2.2 |
| R-V18 | Steep override on, 12 % street | allowed, cost × 2 | 2.2 |
| R-V19 | Steep override on, 16 % street | refused `msg.roads.tooSteep` (override caps at 15 %) | 2.2 |
| R-V20 | Draw inside a zone | allowed; zone cells under the road cleared, buildings untouched | 2.2 |
| R-V21 | Partial water cells with depth < 1 m | allowed as embankment at cost × 1.3 | 2.4 |
| R-V22 | Terrain tool brushed over a road cell | refused; terrain shows `road` in the blocker list | 2.1 |
| R-V23 | Canal dragged across a road | refused `msg.terrain.canalRoad` | 2.1 |
| R-V24 | Sandbox mode | allowed, no money charged | 2.1 |
| R-V25 | Tough mode | cost and upkeep at the agreed Tough multiplier (see R-13) | 2.1 |

### 2.2 roads.md — variant rows (each row: its own max grade, min radius, span limit and unlock)

| id | Variant | Checks | Step |
| --- | --- | --- | --- |
| R-T01 | Street | 10 % / 12 m / 64 m; start | 2.1 (grade+radius in 2.2, span 2.4) |
| R-T02 | One-way, 1 lane | 10 % / 10 m / 64 m; start; direction follows drag | 2.1 |
| R-T03 | One-way, 2 lanes | 10 % / 14 m / 64 m; 500 res | 2.1 (lock) |
| R-T04 | Boulevard (tree median) | 8 % / 24 m / 96 m; 1,000 res | 2.1 (lock) |
| R-T05 | Pedestrian street | 12 % / 8 m / 48 m; 500 res; no cars | 2.1 |
| R-T06 | Curbside: street + parking | 10 % / 12 m / 64 m; 1,000 res | 2.1 |
| R-T07 | Curbside: street + tree walks | 10 % / 12 m / 64 m; 1,000 res | 2.1 |
| R-T08 | Main street | 8 % / 12 m / 64 m; 2,000 res | 2.1 |
| R-T09 | Four-lane road | 8 % / 30 m / 128 m; 2,000 res | 2.1 |
| R-T10 | Avenue | 7 % / 36 m / 128 m; 4,000 res | 2.1 |
| R-T11 | Highway | 6 % / 120 m / 256 m; 10,000 res | 2.4 (radius 120 m only matters with curves) |
| R-T12 | Highway ramp | 8 % / 40 m / 128 m; with highway | 2.4 |
| R-T13 | Bridge (any base type) | cost × 3, upkeep × 2; span per type | 2.4 |
| R-T14 | Viaduct (any base type) | cost × 4, upkeep × 2.5; level ≥ +1 | 2.4 |
| R-T15 | Tunnel (any base type) | cost × 6, upkeep × 3; level ≤ −1 | 2.4 |

Each row also gets: one "allowed" build test and one "refused" test at exactly one unit past its limit (grade +0.1 %, radius −1 m, span +1 m) — the cross-cutting rule in FEATURE_STANDARD.

### 2.3 roads.md — lifecycle transitions

| id | From → To | Condition | Expected | Step |
| --- | --- | --- | --- | --- |
| R-L01 | none → Hover | tool armed, pointer on map | marker shown, no cost; green or red | 2.1 |
| R-L02 | Hover → Preview | drag starts on a green tile | ghost road follows the pointer | 2.1 |
| R-L03 | Hover → (stays Hover) | drag starts on a red tile | nothing starts, no cost | 2.1 |
| R-L04 | none → Preview | drag starts (no prior hover, touch) | ghost road | 2.1 |
| R-L05 | Preview → Built | release, all rules pass | road built, cost charged once | 2.1 |
| R-L06 | Preview → none | Esc | no cost, no road | 2.1 |
| R-L07 | Preview → none | tool switch | no cost, no road | 2.1 |
| R-L08 | Preview → none | release with a failing rule | no cost, message shown | 2.1 |
| R-L09 | Built → Built (upgraded) | higher type drawn over it | pay the difference, traffic keeps flowing | 2.5 |
| R-L10 | Built → none | bulldoze | refund 100 % same day / 50 % later | 2.5 |
| R-L11 | Worn / Wrecked / repair | not in v1 | no test in Phase 2; documented (question 5) | — |

### 2.4 road-structures.md — validation rules

| id | Rule | Expected | Step |
| --- | --- | --- | --- |
| S-V01 | Bridge span longer than the limit | refused `msg.roads.spanTooLong` | 2.4 |
| S-V02 | Pier would stand on a building | refused `msg.structures.pierBlocked` with `{name}` | 2.4 |
| S-V03 | Pier in water deeper than 20 m | refused `msg.structures.waterTooDeep` | 2.4 |
| S-V04 | Viaduct less than 5 m over a road | refused `msg.structures.clearance` | 2.4 |
| S-V05 | Viaduct over 40 m (or 7 levels — S-05) | refused `msg.structures.tooHigh` | 2.4 |
| S-V06 | Tunnel under water | refused `msg.structures.tunnelWater` | 2.4 |
| S-V07 | Tunnel longer than 1 km or deeper than 40 m | refused `msg.structures.tunnelLimit` | 2.4 |
| S-V08 | Tunnel portal on a slope over 35 % | refused `msg.structures.portalSteep` | 2.4 |
| S-V09 | Two roads cross at the same level | refused `msg.structures.sameLevel` | 2.4 |
| S-V10 | Ramp does not fit before a junction | refused `msg.structures.rampTooShort` | 2.4 |
| S-V11 | Not enough money / type locked | `msg.money.notEnough` / `msg.lock.population` | 2.4 |
| S-V12 | Draining the lake under a bridge | bridge stays, becomes a viaduct | 2.4 |
| S-V13 | Raising terrain into a viaduct | refused (roads hold the ground) | 2.4 |
| S-V14 | Bulldozing part of a bridge span | whole span closes/removed, no half bridge | 2.5 |

### 2.5 road-structures.md — variant rows

| id | Variant | Checks | Step |
| --- | --- | --- | --- |
| S-T01 | Beam bridge | water ≤ 64 m, deck +6 m, ×3, ×2, start | 2.4 |
| S-T02 | Arch bridge | 64–128 m, +8 m, ×3.5, 1,000 res | 2.4 |
| S-T03 | Cable bridge | 128–256 m, +12 m, ×4.5, 10,000 res | 2.4 |
| S-T04 | Viaduct | level ≥ +1 or valley > 4 m, 5–40 m, piers 24 m, ×4, 1,000 res | 2.4 |
| S-T05 | Tunnel | level ≤ −1, 1 km, −5…−40 m, ×6, 4,000 res | 2.4 |
| S-T06 | Highway ramp | highway end, to 40 m, ×2, with highway | 2.4 |
| S-T07 | Navigable channel crossing | clearance 12 m instead of 6 m | 2.4 |
| S-T08 | Pedestrian street over water | pedestrian bridge look, same rules | 2.4 |

### 2.6 road-structures.md — lifecycle transitions

| id | From → To | Expected | Step |
| --- | --- | --- | --- |
| S-L01 | Preview → Built | cost × multiplier charged once | 2.4 |
| S-L02 | Built → removed | refund per road rule, piers/portals removed with it | 2.5 |
| S-L03 | Built → Wrecked (disaster) | whole span closed; out of Phase 2 scope | — |
| S-L04 | Wrecked → Built (repair 40 %) | out of Phase 2 scope (disasters) | — |
| S-L05 | Built → Worn (30 years) | out of v1 | — |

### 2.7 junctions.md — validation rules

| id | Rule | Expected | Step |
| --- | --- | --- | --- |
| J-V01 | Arms meet at less than 20° | refused `msg.roads.angleTooTight` | 2.3 |
| J-V02 | Junction less than 16 m from another | refused `msg.roads.junctionTooClose` | 2.3 |
| J-V03 | A seventh arm on one junction | refused `msg.junctions.tooManyArms` | 2.3 |
| J-V04 | Roundabout with a building or steep ground in its footprint | refused `msg.junctions.roundaboutNoRoom` with `{size}` | 2.3 |
| J-V05 | Roundabout on a highway | refused `msg.junctions.roundaboutHighway` | 2.3 |
| J-V06 | Junction slope over 6 % | refused `msg.junctions.tooSteep` | 2.3 |
| J-V07 | Signals on a 2-arm bend | refused `msg.junctions.notJunction` | 2.3 |
| J-V08 | Junction on a bridge deck narrower than 48 m | refused `msg.junctions.onBridge` | 2.4 |
| J-V09 | Signals on a roundabout | refused — key needed (J-08) | 2.3 |
| J-V10 | Roundabout size not allowed for the arm count | refused — key needed (J-07) | 2.3 |
| J-V11 | Roundabout cost greater than money | refused `msg.money.notEnough` | 2.3 |

### 2.8 junctions.md — variant rows

| id | Variant | Checks | Step |
| --- | --- | --- | --- |
| J-T01 | Auto T / cross / Y (3–6 arms) | crosswalks, give-way by rank, kerb radius per type | 2.3 |
| J-T02 | Mini roundabout (r 8 m, 3–5 arms) | +20 % capacity, 2,000, 500 res | 2.3 |
| J-T03 | Medium roundabout (r 16 m, 3–6) | +40 %, 4,000, 2,000 res | 2.3 |
| J-T04 | Large roundabout (r 28 m, 3–6) | +60 %, 7,000, 4,000 res (ramp arm allowed here only) | 2.3 |
| J-T05 | Signals | 800, 1,000 res, fixed 30 s | 2.3 |
| J-T06 | Stop sign | −10 % on that arm, 50, start | 2.3 |
| J-T07 | Give-way sign | −5 %, 50, start | 2.3 |
| J-T08 | No left turn | removes a conflict, 50, 1,000 res | 2.3 |
| J-T09 | Highway junction | no crosswalks on highway arms | 2.3 |
| J-T10 | Pedestrian street meets street | raised crossing, cars blocked | 2.3 |

### 2.9 junctions.md — lifecycle transitions

| id | From → To | Expected | Step |
| --- | --- | --- | --- |
| J-L01 | Auto → Roundabout | cost charged, footprint built | 2.3 |
| J-L02 | Roundabout → Auto (revert) | restores the previous junction; refund (J-09) | 2.3 |
| J-L03 | Auto → Controlled | control placed, cost charged | 2.3 |
| J-L04 | Controlled → Auto | control removed, no refund stated | 2.3 |
| J-L05 | any → Plain road | arms drop below 3 (bulldoze an arm); signals removed | 2.5 |
| J-L06 | Undo a roundabout | previous junction and its controls return | 2.5 |

### 2.10 bulldoze-undo.md — rules, variants and transitions (Phase 2 slice)

| id | Rule / row / transition | Expected | Step |
| --- | --- | --- | --- |
| B-V01 | Bidirectional street, same day | refund 100 % | 2.5 |
| B-V02 | Bidirectional street, later day | refund 50 % | 2.5 |
| B-V03 | Bridge, same day | refund 100 % of the ×3 amount (B-03) | 2.5 |
| B-V04 | Tunnel, later day | refund 50 % of the ×6 amount | 2.5 |
| B-V05 | Bulldoze over a road | hover names the road and the refund (`msg.bulldoze.refund`) | 2.5 |
| B-V06 | Bulldoze over empty ground | refused `msg.bulldoze.nothing` | 2.5 |
| B-V07 | Bulldoze a drag-box of roads | confirm rule per question 4 | 2.5 |
| B-V08 | Heritage-protected | refused `msg.place.protected` | 2.5 |
| B-L01 | Done → Undone | Ctrl+Z restores the road, nodes and money exactly | 2.5 |
| B-L02 | Undone → Redone | Ctrl+Y rebuilds it; re-validated first | 2.5 |
| B-L03 | Done → Undone refused | a later dependent exists → `msg.undo.blockedByLater` (stub until Phase 3, B-05) | 2.5 |
| B-L04 | Undo stack over 100 | oldest step dropped; already covered by the Phase 0 command-bus test | — |
| B-L05 | New action after undo | redo stack cleared | 2.5 |

---

## 3. Hover preview cases

Rule (AGENTS.md, PLACEMENT PREVIEW): with a road tool armed and the pointer over the map, a tile-snapped marker shows **before any click** and updates on every pointer move. Green = a road can start here. Red = hatched, with a reason label. While dragging, the ghost road is green/red as a whole and the marker sits on the end point.

Reason texts for the label come from the specs: `msg.place.blocked` "Blocked by {name}", `msg.roads.spanTooLong` "Too far to bridge here. Find a narrower crossing.", `msg.place.outOfBounds` "Outside the map", `msg.money.notEnough` "Not enough money for this. You need {cost}.". The spec's own example label is "Can't build the road here: a house is in the way" (roads.md aspect 6, screenshot 115).

### 3.1 Shared cases — every road tool (Straight, Curve, Arc, Free, Ramp, Roundabout, plus the bulldoze tool over roads)

| # | Pointer situation | Colour | Reason / result | Step |
| --- | --- | --- | --- | --- |
| H-01 | Armed, pointer over free flat ground | green, one tile, snapped | no label (or "Drag: a road at any angle…" hint under the pointer) | 2.1 |
| H-02 | Pointer off the map rectangle | red | `msg.place.outOfBounds` | 2.1 |
| H-03 | Pointer outside the window / tool just armed | marker hidden, no label | — | 2.1 |
| H-04 | Pointer over a building | red + hatch | `msg.place.blocked` with that building's name | 2.1 |
| H-05 | Pointer over scenery (map starting building) | red + hatch | `msg.place.blocked` with its name (R-04) | 2.1 |
| H-06 | Pointer over an existing road cell | green when the draw would join/merge it, red when the type cannot merge (T-junction intent handled in 2.3) | join hint | 2.1 / 2.3 |
| H-07 | Pointer over water wider than the type's max span | red + hatch | `msg.roads.spanTooLong` | 2.2 |
| H-08 | Pointer over water within the max span | green | bridge ghost + cost | 2.4 |
| H-09 | Money is 1 below the cost of one tile | red + hatch | `msg.money.notEnough` with `{cost}` | 2.1 |
| H-10 | Money exactly equal to the cost of one tile | green | cost label shows the full price | 2.1 |
| H-11 | Type locked (population too low) | red + hatch (the card in the panel is locked too) | `msg.lock.population` with `{n}` | 2.1 |
| H-12 | Esc or another tool armed | marker removed from the map | — | 2.1 |
| H-13 | Sandbox mode | green everywhere it is geometrically legal, cost label "free"/hidden | 2.1 |
| H-14 | Pointer over a protected landmark | red + hatch | `msg.place.protected` with `{name}` | 2.1 |

### 3.2 Drag cases — ghost road (all drawing tools)

| # | Situation | Colour | Reason / result | Step |
| --- | --- | --- | --- | --- |
| H-20 | Drag shorter than 8 m | ghost red from the start; on release `msg.roads.tooShort` | 2.1 |
| H-21 | Drag crosses a building part-way | ghost red from the first blocked tile; label names it | 2.1 |
| H-22 | Drag leaves the map | ghost stops at the last valid tile; the part outside is red | 2.1 |
| H-23 | Drag over a grade above the type's max | ghost red | `msg.roads.tooSteep` | 2.2 |
| H-24 | Drag with steep override on, grade 12 % | ghost green | cost × 2 shown | 2.2 |
| H-25 | Drag with steep override on, grade 16 % | ghost red | `msg.roads.tooSteep` | 2.2 |
| H-26 | Curve radius below the type's minimum | ghost red | `msg.roads.tooSharp` | 2.2 |
| H-27 | Drag makes a junction under 20° | ghost red at the junction end | `msg.roads.angleTooTight` | 2.3 |
| H-28 | Drag makes a junction under 16 m from another | ghost red | `msg.roads.junctionTooClose` | 2.3 |
| H-29 | Drag would make a 7th arm | ghost red | `msg.junctions.tooManyArms` | 2.3 |
| H-30 | Highway drag ends on a street | ghost red | `msg.roads.needsRamp` | 2.4 |
| H-31 | Viaduct ghost passes under 5 m over a road | ghost red over that spot; the clearance label shows the height | `msg.structures.clearance` | 2.4 |
| H-32 | Release with money exactly equal to the live cost | built; money 0 | 2.1 |

### 3.3 Tool-specific cases

| Tool | Case | Colour | Reason | Step |
| --- | --- | --- | --- | --- |
| Straight | normal drag | green | live length + cost + grade % when over 3 % | 2.1 |
| Curve (3-point) | third point placed without a valid bend | red | `msg.roads.tooSharp` | 2.2 |
| Arc | end point on the wrong side of the arc's centre | red | `msg.roads.invalidShape` | 2.2 |
| Free | self-crossing shape | red | `msg.roads.invalidShape` | 2.2 |
| Ramp | ramp longer than the gap before a junction | red | `msg.structures.rampTooShort` | 2.4 |
| Roundabout | no room for the chosen size | red, footprint ring drawn | `msg.junctions.roundaboutNoRoom` with `{size}` | 2.3 |
| Roundabout | on a highway | red | `msg.junctions.roundaboutHighway` | 2.3 |
| Roundabout | junctions closer than 16 m | red | `msg.roads.junctionTooClose` | 2.3 |
| Level stepper (V / PgUp / PgDn) | level +1 before the viaduct unlock | red over the whole ghost | `msg.lock.population` | 2.4 |
| Level stepper | level +8 (over 40 m) | red | `msg.structures.tooHigh` | 2.4 |
| Level stepper | level −1 over water | red | `msg.structures.tunnelWater` | 2.4 |
| Bulldoze | over a road | green, names the road and the refund amount | `msg.bulldoze.refund` | 2.5 |
| Bulldoze | drag-box over 12 roads | confirm per question 4 | — | 2.5 |

Touch: no hover exists, so the marker appears on first touch-down and the "Build" button stays disabled while it is red (roads.md aspect 6).

---

## 4. Terrain hooks (Phase 1 code roads must use)

| Hook | File + symbol | What it does today | Road phase use |
| --- | --- | --- | --- |
| Road cell store | `src/engine/world.ts` → `TerrainWorld.roadCells` (line 120, `readonly roadCells = new Set<number>()`) | cell indices claimed by roads; `cellIndex = z * size + x` | every built road tile is added here; this is what locks terrain |
| Add a road cell | `src/engine/world.ts` → `TerrainWorld.addRoadCell(x, z)` (line 351) | adds the index and bumps `revision`; does **not** mark chunks dirty, does not remove anything | commit path of every road; undo must remove cells (see gap G-02) |
| Cell indexing | `world.cellIndex(x, z)`, `world.cellFromIndex(index)`, `world.inBounds` | 8 m cells, `size` from the map | converting drawn geometry to the cell set |
| Ground lock (corners) | `world.cornerLocked(x, z)` used by `TerrainEditor.setCorner` (`src/engine/terrainEditor.ts`) | a corner touching a road/building/scenery cell is never moved | this is why terrain cannot dig under a road; no road change needed |
| Blocker names | `world.blockersIn(cells)`, `world.blockerSummary(cells)` | adds `map.blocker.road` when a cell is a road | blocked messages for terrain and for overlapping road draws |
| Occupant key | `world.occupantKeyAt(x, z)` | returns the string `'road'` for a road cell (no `Occupant` object) | terrain undo compares this to detect "something was built here since" |
| Terrain tool rules | `src/engine/terrainTools.ts` → `blockedFor()` (line 201), canal check (line 337) | tools list `road` in `blocked` (`src/data/terrain.json`, 11 tools) | already refuses under roads; canal across a road → `msg.terrain.canalRoad` |
| Hover preview | `src/engine/preview.ts` → `previewForTool()` | terrain tools get `previewTerrain`; every other tool gets a **one-tile** shell: water → `msg.place.water`, occupant → `msg.place.blocked`, road cell → `msg.place.blocked` | roads need their own branch (see conflict G-01) |
| Debug/test hook | `src/render/CityScene.tsx` → `window.__terra` (set ~line 781, deleted ~line 908) | `{ project, world, rig, camera, ground, center }` | browser tests use `project` + `world`; roads should extend it with read-only road info (e.g. edge count, preview result) — a code change for Claude, not this step |
| Save shape | `src/save/schema.ts` → `SavedRoads { tiles: number[] }`; `src/save/migrations.ts` → `migrations[0]`; version `1` in `src/data/saves.json` | saves only a flat tile list | must grow to nodes/edges (R-01) with a migration from version 1 to 2 |
| Undo | `src/engine/commands.ts` → `CommandBus`, `Command.canUndo`, `MAX_UNDO_STEPS = 100` | one command per action, `canUndo` guard, `msg.undo.blockedByLater` | one command per drawn road (nodes + edges + money) |
| Refunds | `src/engine/refunds.ts` → `refundPercent('road', { sameDay })` | already 100 % same day / 50 % later | reuse; no change needed |
| Money | `world.treasury` (`null` = Sandbox unlimited), rounding to 2 decimals in `TerrainEditor.charge` | — | roads should charge the same way (round to 2 decimals, stop at 0) |

### Conflicts and risks found in the terrain code

| # | Risk | Why it matters | Suggested handling (for Claude) |
| --- | --- | --- | --- |
| G-01 | `previewForTool` has no road branch: every non-terrain tool is refused over water (`msg.place.water`) and over a road cell (`msg.place.blocked`) | a road must be able to **cross water** (auto bridge) and **join/merge with an existing road**; the generic shell would make both red | add `isRoadTool(tool)` and a `previewRoad()` path before the generic shell; leave the generic branch for buildings, zones and utilities |
| G-02 | `roadCells` is a flat `Set<number>` with no owner | a cell cannot say which edge, type, level or structure it belongs to, so bulldoze, upgrade, curve shape and bridge spans cannot be derived; `addRoadCell` also has no remove counterpart | step 2.1 adds `cell → edgeId` (and `removeRoadCell`); `roadCells` stays as the fast lock for terrain |
| G-03 | `occupantAt()` (world.ts ~line 331) returns **only** buildings and scenery — a road is not an occupant | the bulldoze hover in `previewForTool` sees nothing on a road and shows `msg.bulldoze.nothing`; Phase 0's demo bulldoze has the same hole | bulldoze must check `roadCells` and name the road, or `occupantAt` must gain a road `Occupant` |
| G-04 | `addRoadCell` does not call `markCellsDirty`, only `touch()` | the renderer drains `dirtyChunks`; a road must trigger its own mesh rebuild, and terrain under it is unchanged | keep road meshes in their own dirty set keyed by edge id, not terrain chunks |
| G-05 | No per-cell "ground changed" counter | road undo cannot tell whether a terrain edit changed the ground under a road since it was built; terrain undo can tell (via `occupantKeyAt`) | either block road undo when terrain revision passed `builtRevision`, or store the level profile per edge and re-validate on undo |
| G-06 | Cells are 8 m; street min radius 12 m, pedestrian 8 m | a radius below one cell cannot be represented on the grid | smooth splines for the mesh, rasterised occupancy for `roadCells`; see question 2 |
| G-07 | `previewForTool` returns a single `TileCoord` tile for non-terrain tools, and the `HighlightLayer` draws one square | a road ghost is a line of tiles with a width; the preview renderer needs a multi-tile shape plus hatching along a line | extend the preview result (`tiles` already accepts many cells) and add a road ghost mesh |
| G-08 | Terrain `cornerLocked` locks ground under **any** road cell, including a viaduct/tunnel (which does not touch the ground) | after step 2.4 a viaduct would freeze the ground below it, blocking the terrain tools the player needs to work under it | mark structure cells (level ≠ 0) as not blocking ground edit, or store the level on the cell map (G-02 makes this possible) |
| G-09 | `msg.place.blocked` text is "Blocked by {name}" and the terrain label uses `world.blockerSummary` | roads need "…and {n} more" (R-03); terrain shares the same key, so changing it changes terrain too | change both together and update the two existing tests that check the text |
| G-10 | Undo stack is cleared on load and never saved (`docs/specs/bulldoze-undo.md` aspect 10) | a road built, saved, reloaded and then bulldozed cannot be undone — expected, just must not crash | no action; assert it in one test |

---

## 5. Reference comparison checklist (for step 2.6)

Use `docs/standards/REFERENCE_COMPARISON.md`: 5 dimensions (completeness, behaviour and flow, feel, visual quality level, robustness) × the Phase 2 features. Write `docs/reviews/phase-2-vs-reference.md`, fix every "below" row that is inside the approved specs, and send anything needing a new feature or a spec change to the owner.

Screenshot numbers to compare against (filenames in `/screenshots`; behaviour and layout only, **never** copy art, styling, text or sound; nothing from other games is opened or copied for this prep):

| Screenshot | Covers | Phase 2 row |
| --- | --- | --- |
| 10 | roads panel and road type cards | catalogue, cards, tooltips (2.1) |
| 31 | placement grid / free mode footprint | ghost and tile grid (2.1) |
| 74 | road surface picker | Surface tab and Repaint (2.5) |
| 90 | terrain blocked by a house and a road | terrain ↔ road lock both ways (2.1) |
| 102 | river before the road | land before a crossing (2.4) |
| 103 | road over a river, auto bridge | auto bridge on water (2.4) |
| 114 | elevated road built, cost shown | viaduct and cost label (2.4) |
| 115 | road blocked by a house in the way | red hover reason (2.1) |
| 116 | undo of a road, full refund | undo and refund clarity (2.5) |
| 117 | highway joins a street with no ramp | `msg.roads.needsRamp` (2.4) |
| 123 | tunnel at level −1 with cost | tunnel entry and level display (2.4) |
| 17 | surfaces panel | surface options (2.5) |

Checklist rows to fill in for step 2.6 (one line each in the review file):

| # | Feature | What "up to the level" means here |
| --- | --- | --- |
| 1 | Road catalogue | every type in aspect 19 is present, with lanes, speed, cost, upkeep, unlock on the card |
| 2 | Panel and tool switch | `T` opens the roads panel; tabs Streets / Curbside / Wide / Highway / Traffic control / Surface |
| 3 | Drawing flow | drag → ghost → release: the same number of actions as the reference (one drag, no confirm step) |
| 4 | Snapping and junctions | end snap, side snap, auto T/cross, crosswalks and kerbs appear without extra clicks |
| 5 | Height and structures | V profile, level stepper, SidE treatment, viaduct piers, tunnel portals, bridge by span — each reachable in the same number of steps |
| 6 | Feedback | live cost and length while dragging, grade % over 3 %, blocked reason on hover, hatch pattern, 200 ms paint animation |
| 7 | Undo and refunds | one Ctrl+Z undoes one drawn road with the exact money back; label says the refund |
| 8 | Feel | pointer-move preview at 60 fps on a 384 map with 3,000 buildings (≤ 3 ms per frame per spec aspect 12); no lag while dragging |
| 9 | Visual level | road surfaces, markings, kerbs, lamps at a similar detail standard to the reference — our own art |
| 10 | Robustness | map edge, no money, water too wide, steep ground, Esc mid-drag, tool switch, pause: no console errors, no stuck ghost |

---

## 6. Questions for the owner (5, each with options)

> **Answered 2026-11-14** (see `docs/DECISIONS.md`): Q1 **(b)** wide types claim 2 cells, narrow types 1; Q2 (a); Q3 (a); Q4 (a); Q5 (a).

**Q1 — How wide is a road on the 8 m grid?**
`roads.md` aspect 19 gives lanes but not width in cells, and the hover marker is one tile.
- (a) **One cell (8 m) is the centre line for every type**; wide types look wider but claim one cell. Simplest, cheapest, keeps the marker honest. *(recommended)*
- (b) Wide types claim 2 cells (4-lane, avenue, highway, boulevard), narrow types 1 cell. More realistic footprint, more rules and more blocked cases.
- (c) Claude proposes the width per type when building 2.1.

**Q2 — Curves: 12 m minimum radius on an 8 m grid?**
A 12 m radius does not fit the cell grid (one cell is 8 m).
- (a) **Keep the spec's 12 m / 8 m radii and draw curves as smooth splines**, while the road claims cells it passes through (radius is a shape rule, not a tile rule). *(recommended)*
- (b) Raise the minimums to 16 m / 24 m so every curve fits whole cells (changes approved numbers).
- (c) Bend roads along the grid in L-shapes (what the reference does), no smooth curves.

**Q3 — Who sets the bridge span limit: the road type or the bridge style?**
`roads.md` says a street may bridge 64 m; `road-structures.md` has arch bridges to 128 m (1,000 res) and cable to 256 m (10,000 res).
- (a) **The road type's limit wins** (street 64 m) and the arch/cable styles only apply to wider road types. Strict, matches the approved table. *(recommended)*
- (b) The unlocked bridge style sets the limit, so a street can cross 256 m once cable bridges unlock.
- (c) Both must allow it (road type limit **and** unlocked style) — the strictest wins.

**Q4 — Bulldoze confirmation on a drag-box of road tiles?**
`bulldoze-undo.md` asks for a confirm over 10 items; its variants table says roads never confirm.
- (a) **Roads never ask** (roads.md wins); other things still confirm over 10. *(recommended)*
- (b) A drag-box over more than 10 road tiles asks like everything else.
- (c) Only bridges, viaducts and tunnels ask; plain road tiles never do.

**Q5 — Which lifecycle rows count as "tested" in Phase 2?**
Roads' Worn/Wrecked/repair rows are "not in v1" or disaster work (Phase 10), but `phase-2.md` says every transition must have a test.
- (a) **Test Preview → Built, Preview → none, Built → upgrade, Built → bulldoze, and undo/redo; record the Worn/Wrecked/repair rows in the spec as "later phase" so they are not counted.** *(recommended)*
- (b) Build wear-out and wreck/repair now inside Phase 2 (grows the phase).
- (c) Keep the promise as written and let Phase 2 stay open until Phase 10 exists.

---

## Notes for the Claude sessions

- Read this file instead of re-reading the four specs in full; open a spec only for the section a step needs.
- `phase-2.md` step 2.0 is marked done by this prep. Steps 2.1–2.6 are still Claude only.
- Do not act on the gaps above: they are for Claude to fix (inside the approved specs) or for the owner to decide (questions 1–5).
- Numbers still marked PROPOSED after this read: `road-structures.md` aspect 19 (the whole table), `junction on a bridge 48 m`, `junctions.md` aspect 2 (30 s cycle) and aspect 8 (roundabout costs) although both were decided later, `bulldoze-undo.md` aspect 4 (1 game hour). Everything in `roads.md` aspect 19 is approved.
