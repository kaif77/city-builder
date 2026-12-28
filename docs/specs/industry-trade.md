# Industry, Trade & Neighbour Towns

Status: tested (Phase 9 slice, built 2026-11-18) · Phase: 9 · Owner sign-off: ☑ · Related: [buildings](buildings.md), [traffic](traffic.md), [budget-taxes](budget-taxes.md), [external-transport](external-transport.md)

## 1. Purpose
Industry makes goods; shops sell them; trade with the outside world balances shortages and surpluses. Neighbour towns add commuters and deals.

## 2. Core functionality
- Chains: farming (fields → food plant), forestry (forest → sawmill → furniture), ore (mine → steel), oil (well → refinery → plastics); general factories make goods from imports if no chain.
- **Changed 2026-12-27 (play-test, `DECISIONS.md`):** a mine may stand within 6 tiles of rock, and managed wood needs 4 trees within 2 tiles, because made maps had no legal tile for either.
- Goods move by truck (and rail/ship if built); shops consume goods; shortage → shop income −50 %, posts "Shelves are empty".
- Map-edge connections (highway, rail, port) for import/export at prices in `trade.json` (**new file** — nothing by that name exists yet; the prices below are its first rows). The map already knows which roads reach an edge (`src/engine/cityLink.ts`), so "is the city linked?" needs no new rule.
- Neighbour towns (2–4): role, population (growing toward a target), tax, mood (unfriendly / neutral / friendly); commuters in/out shown as a "cross-border commute" counter; **deals**: requests to buy spare capacity (power, water, sewage, garbage) for N days at about 2× base price with an answer deadline; Help/Decline.
- **Deals tab (player-initiated trade):** pick a neighbour; each resource row shows our surplus or shortage, a quantity stepper (−/+) and a button: **Sell** (+₵/day) for a surplus, **Hand over** (−₵/day, we pay them) for a shortage such as garbage. Contracts run daily until changed.
- **Relationship memory:** each neighbour keeps a score with visible reasons, e.g. "help when asked +15", "a request left unanswered −5 / −13". The score sets mood, deal prices and how often they ask. Unanswered requests **do** cost relationship (PROPOSED values from research).
- **Joint projects:** a neighbour may propose a shared build (e.g. a shortcut road between towns) with our share paid up front; **Chip in** raises the relationship, makes commuting easier and raises both towns' growth targets; **Decline** is free but lowers the score slightly.
- **Neighbour events:** news lines that change their needs for a few days (a drought → keen to buy water; a new factory → need power, water and workers; an election → tax change).
- **Competition:** a nicer neighbour can lure residents away ("life's nicer there right now"); shown on their card with the commuter count.
- **District manager** (Region → Manager tab, unlocks at 6,000 residents): see [districts](districts.md).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Specialised industry off its resource | `msg.industry.noResource` → "No {resource} here. Check the resources layer." |
| Deal without spare capacity | Help disabled, `msg.deals.noSpare` → "You don't have {amount} spare." |
| Trade with no edge connection | `msg.trade.noConnection` → "Connect a highway, railway or port to the map edge." |

## 4. Edge cases
Resource depletes (ore/oil after 20 years): building switches to imports. Deal expires: removed, no penalty. Accepted deal then shortage: city still delivers (reserved first) and posts a warning.

## 5. Controls & UI
Industry panel tabs; Region panel (neighbours, deals, manager); trade summary in Budget.

## 6. Feedback
Trucks, freight trains; deal cards; neighbour news in ticker.

## 7. Effects on other systems
Jobs, traffic, pollution, budget, shops.

## 8. Game balance
Exports profitable but polluting. Exploit: accepting every deal then starving the city → reserved capacity limited to 30 % of supply.

## 9. Game modes
Sandbox: trade free; Tough: import prices × 1.3.

## 10. Data & saving
`industry{chains}`, `trade{balance}`, `towns[{id, pop, tax, mood}]`, `deals[{id, town, resource, amount, price, days, state}]` — **all four are new blocks**; none exists in a save today, so the first piece that stores one raises the save version (16 → 17).

## 11. Undo/redo
Deal accept undoable the same hour.

## 12. Performance
Goods flows aggregated per hour; trucks visual sample only.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Town names are original; translated.

## 15. Stability & errors
Invalid deal on load → expired.

## 16. Art & assets
Farms, sawmills, mines, wells, refineries; trucks; 3 LODs.

## 17. Testing
- Per chain (variants), Given inputs, Then goods produced and delivered to shops.
- Given no goods, Then shop income −50 % and post.
- Given a deal with spare capacity, When Help, Then capacity reserved and income daily.
- Given no spare, Then Help disabled.
- Given deadline passed, Then expired.
- Given no edge connection, Then trade blocked message.
- Given a power surplus, When Sell 13 MW to a neighbour, Then +₵/day appears in the budget and supply drops by 13 MW.
- Given a garbage shortage, When Hand over 21 t, Then −₵/day and the shortage shrinks by 21 t.
- Given a request left unanswered past its deadline, Then that neighbour's score drops by the configured amount and the reason is listed.
- Given Chip in on a joint project, Then money is charged, the score rises, commuting time between the towns drops and both growth targets rise.
- Given a neighbour event "drought", Then their water deal price rises for its duration.

## 18. Documentation & sign-off
Status tested (Phase 9 slice, built 2026-11-18). Owner sign-off ☑. Every §17 case has a unit test in `src/engine/industry.test.ts` or `src/engine/region.test.ts`; the three browser cases are `tests/e2e/phase9.spec.ts`.

Every number marked PROPOSED in §2, §8, §9, §19 and the open questions below is approved by that sign-off:
deals at about 2× base price (power 30, water 4, sewage 4, garbage 2 per unit per day), reserved capacity capped at
30 % of supply, Tough import prices × 1.3, ore and oil depleting after 20 years, shop income −50 % when shelves are
empty, 2–4 neighbour towns, relationship +15 for help and −5 to −13 for ignoring, joint projects included.

REVIEW: **the four strings the §3 table names do not exist in `src/i18n/locales/en.json` yet**
(`msg.industry.noResource`, `msg.deals.noSpare`, `msg.trade.noConnection`, plus the "Shelves are empty" post) —
they are written with the pieces that raise them.

## 19. Variants

| Chain | Raw | Processing | Output | Resource needed |
| --- | --- | --- | --- | --- |
| Farming | fields | food plant | food | farmland |
| Forestry | forest | sawmill | timber, furniture | forest |
| Ore | mine | steel works | metal | ore deposit |
| Oil | well | refinery | fuel, plastics | oil deposit |
| General | imports | factory | goods | none |

| Deal resource | Unit | Base price |
| --- | --- | --- |
| Power | MW·day | 30 |
| Water | K m³·day | 4 |
| Sewage | K m³·day | 4 |
| Garbage | t·day | 2 |

## 20. Lifecycle
Deal: Offered → Accepted → Running → Completed; Offered → Declined/Expired.

| From | To | Condition |
| --- | --- | --- |
| Offered | Accepted | Help with spare capacity |
| Offered | Expired | deadline |
| Running | Completed | days elapsed |

## 21. Combinations & conversions
Chains link to rail/harbour for cheaper freight.

## Out of scope
Stock markets.

## Open questions
1. Include all 4 chains in v1? — **answered 2026-11-18: all four (farming, forestry, ore, oil), approved as written.**
2. Number of neighbour towns? — **answered 2026-11-18: 2–4 as written.**
3. Relationship values: +15 for help, −5 to −13 for ignoring (PROPOSED from research)? — **approved 2026-11-18.**
4. Joint projects in v1, or later? — **answered 2026-11-18: in v1, as written.**
