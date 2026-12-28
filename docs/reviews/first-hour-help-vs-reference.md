# The first hour: help, income and utilities, next to cityrt.com (2026-12-28)

Owner report: building houses gives too little information, income is very low at the start, buildings without
utilities must be hunted for by hand, and buildings that had power or garbage lose it as more are built near the plant.

Studied by Claude (Opus 5.6). Ours: a new city played to Day 6 (Green Valley 128, Classic, Casual), plus a temporary test
on the real engine. Reference: the owner's saved River city, paused and only looked at, and the older notes.
**Behaviour and level only:** no art, text, code or data was copied. **All 13 fixes were approved and built the same day.**

## What is wrong in our game

| # | Found | Evidence | Kind |
| --- | --- | --- | --- |
| 1 | **A new home near the plant switches off an old one far away.** When supply is short, the farthest building loses first (`solveKind` in `utilities.ts`; garbage and sewage do the same). | One turbine, 13 homes: all lit. Homes 14, 15 and 16 beside the plant put homes 13, 12 and 11 in the dark. | Rule (`power.md` §2) |
| 2 | The warning before that click is wrong: it says the **new** home will stand empty. | `supplyWarning` | Bug |
| 3 | The dark home's card says "Not reached. The nearest plant is 50 tiles away", when the plant is simply full. | `buildingSupplyInfo` has no "full" answer | Bug |
| 4 | Nothing visible on the map marks a dead building. The red mark is about 1 m wide, has no symbol, and could not be seen at the starting zoom. | 14 dead homes on screen, no mark seen | Gap |
| 5 | "No utility" is one number. With no sewage it already reads 14 of 14, so losing power does not change it. **Garbage is not in it.** | `missing.total` | Gap |
| 6 | The headline about garbage can never appear: its text exists but nothing sends it. | No `garbage` trigger in `src` | Bug |
| 7 | (Cause: the housing card was still in hand.) Clicking a placed, empty, dead house says "People have moved in. Bulldoze it…" and shows no reason. | Played | Bug |
| 8 | A plant one tile from the road says "Construction waits until you build a street". It is built, then never runs. | Played: turbine and tower stayed "waiting for road" | Bug (wording) |
| 9 | A plant that is not running still costs its full daily upkeep. | Played: 70 a day for two idle plants | Rule |
| 10 | Utility cards do not show the daily cost, or how many homes a plant serves. Home and shop cards do not show what they earn. | Coal plant: 300 a day, not on the card | Gap |
| 11 | The house card shows four utility rows only: no residents, tax or upkeep. | Played | Gap |
| 12 | The budget's "Money in" leaves out the starter grant, so the three numbers do not add up. | In 85, out 198, net +287 | Bug |

## Next to the reference

| Topic | Reference | Ours | Level |
| --- | --- | --- | --- |
| Utilities in the top bar | Four separate meters. Pointing at one shows use, capacity, spare and how many are unsupplied; a click opens the map layer | One number for three utilities | below |
| Marks on the map | Large round pins with a symbol | A tiny red mark | below |
| Home card before building | People and **income a day** at each level, price range, size | Price, size, people | below |
| Plant card before building | Output **and daily cost**, and a plain sentence | Output and reach; no daily cost | below |
| Clicking a house | Residents, commute, land value, cost, upkeep, four utility chips, tax a day | Four utility rows | below |
| People one 4 MW turbine serves | About 300 (1,755 people and their jobs use 23 MW) | About 66 (0.06 MW each, before any jobs) | much harder |
| Tax from one resident | About 2.3 a day (84 people pay 193) | 1.05 a day at the starting 5 % | under half |
| Tax from a 7-job shop | About 20 a day | About 9 a day | under half |
| Upkeep of a wind turbine | 25 a day | 40 a day | harder |

The reference's tax rate was not visible, because the city is a Sandbox, so the two tax rows are a guide only.

**Why early income feels like nothing:** on Day 6, 81 people paid 85 a day while the town cost 198. Only the 400 grant
kept it positive. A 900-coin house pays about 6 a day, so it needs about 150 days to pay for itself.

## Proposed fixes, best first

### A. Utilities stop surprising the player
1. **First come, first served.** When supply is short, the newest buildings wait; those that already work keep working.
   Same for power, water, sewage and garbage. *Changes the approved `power.md` §2 rule.*
2. **Power use down to about a third** (0.06 to 0.02 MW a resident, 0.05 to 0.017 a job), so a turbine serves about 200
   people. *Balance, PROPOSED.*
3. **Warn before it runs out:** a message at 85 % used, with a button that opens the right plants.
4. The warning before a click tells the truth: "Power is full: 4.0 of 4 MW used."

### B. Problems show themselves
5. **Large pins with a symbol** (bolt, drop, pipe, bin) over buildings, the same size at any zoom, grouped when far away.
6. **Four meters** in the top bar, used and available, amber when nearly full and red when short.
7. **"Show next"** flies the camera from one affected building to the next.
8. Fix rows 3, 6, 7 and 8.

### C. Cards that help decide
9. Home and shop cards: "earns about 6 a day". Plant cards: daily cost and "enough for about 33 houses".
10. The house card: residents, tax a day, each utility with its real reason, and the button that fixes it.

### D. Money at the start
11. **Taxes count double in a small town**, fading to today's level between 1,000 and 3,000 people, so the late game, which
    is already generous, does not change. *Balance, PROPOSED; must pass the 50-year test.*
12. Turbine upkeep 40 to 25, water tower 30 to 20, and no upkeep until a plant runs. *Balance, PROPOSED.*
13. The grant counts in "Money in".

Estimate for the same Day 6 town with 11 and 12, and without the two idle plants: about +465 a day instead of +287.

## After building it

The same street was played again: one turbine, one tower, 14 houses. On Day 6 it earned **+503 a day** (was +287). With 31
houses on one turbine, a new house beside the plant waited and every older house stayed lit.

**Found while playing again:** fog cuts a turbine to 60 %, so 8 of 28 houses went dark on a foggy day although nothing was
built. The weather numbers are approved, so they stay; the game now warns beforehand and names the weather on the card.
