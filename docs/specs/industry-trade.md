# Industry, Trade & Neighbour Towns

Status: draft · Phase: 9 · Owner sign-off: ☐ · Related: [buildings](buildings.md), [traffic](traffic.md), [budget-taxes](budget-taxes.md), [external-transport](external-transport.md)

## 1. Purpose
Industry makes goods; shops sell them; trade with the outside world balances shortages and surpluses. Neighbour towns add commuters and deals.

## 2. Core functionality
- Chains: farming (fields → food plant), forestry (forest → sawmill → furniture), ore (mine → steel), oil (well → refinery → plastics); general factories make goods from imports if no chain.
- Goods move by truck (and rail/ship if built); shops consume goods; shortage → shop income −50 %, posts "Shelves are empty".
- Map-edge connections (highway, rail, port) for import/export at prices in `trade.json`.
- Neighbour towns (2–4): role, population, tax, mood; commuters in/out; **deals**: requests to buy spare capacity (power, water, sewage, garbage) for N days at about 2× base price with an answer deadline; Help/Decline.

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
`industry{chains}`, `trade{balance}`, `towns[{id, pop, tax, mood}]`, `deals[{id, town, resource, amount, price, days, state}]`.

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

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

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
1. Include all 4 chains in v1?
2. Number of neighbour towns?
