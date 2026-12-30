# Utilities wear out: repair or replace

Status: approved by the owner's prompt of 2026-12-29, numbers marked PROPOSED to confirm · Built 2026-12-29, unreviewed · Related: [power](power.md), [water](water.md),
[sewage](sewage.md), [garbage](garbage.md), [disasters](disasters.md)

Design: `docs/DECISIONS.md`, 2026-12-28, same title. Numbers: `src/data/wear.json`. Code: `src/engine/wear.ts`, `src/ui/PlantCare.tsx`.

## 1. Purpose
A power, water, treatment or rubbish plant gets old. The player keeps an eye on it, repairs it in time, or takes the chance to put a better one there.

## 2. Core functionality
| Condition | From day | Effect | Repair |
|---|---|---|---|
| Good | 0 | works fully | nothing |
| Worn | 60 | works fully, small sign on the map | 10 % of its price |
| Poor | 90 | makes 25 % less, warning | 25 % |
| Broken | 120 | stands still, "Needs you now" | 50 % |

Days count at ordinary use. When 90 % or more of what is made is used, they count 1.5 times; below half, 0.75 times (PROPOSED). Plants differ by up to 10 % (PROPOSED).
Replace: a better plant of the same kind on the same spot for the difference in price, built in a day like any other.
Automatic repair: off at the start, 10 % dearer (PROPOSED), offered at the first repair.

## 3. Validation
Replace says why it cannot: something in the way, water, ground, not enough money. Repair needs the money.

## 4. Edge cases
After one plant breaks no other breaks for 6 days (PROPOSED). A Poor landfill takes in less a day and keeps its room. A landfill cannot be replaced: its rubbish stays.
A substation makes nothing and does not wear. Without money, automatic repair waits and says so.

## 5. Controls & UI
The plant's card: condition, days to the next one, how busy it is, Repair, Repair all with the total, the automatic switch, better plants with their price.

## 6. Feedback
A spanner on the map: small for Worn, red edge for Poor, all red for Broken. A broken plant is named above the dark buildings it causes.

## 7. Effects on other systems
Less output reaches the farthest buildings last, as with funding cuts. A broken plant makes no smoke and costs no upkeep.

## 8. Game balance
60 days are about 2 real hours at 1x, 30 minutes at 4x. REVIEW: an ordinary first evening sees no wear, a busy city at 4x sees it after about 20 minutes.

## 9. Game modes
Nothing wears below 1,000 residents or in Sandbox.

## 10. Data & saving
`wear` on each plant, the state `broken`, and `wear {auto, gap, offered}`. Plants of an older save start between 0 and 30 days, each its own.

## 11. Undo/redo
Repair, repair all and replace are one step each. The days since a repair are not given back by undo.

## 12. Performance
One short loop over the plants each night.

## 13. Platforms & inputs
All; the card fits 375 px.

## 14. Languages & accessibility
Every condition is a word as well as a colour.

## 15. Stability & errors
Junk in a save is repaired.

## 16. Art & assets
A spanner sign, our own drawing.

## 17. Testing
`wear.test.ts` (every row of the table, use, two plants of one day, repair, repair all, automatic with and without money, replace that fits, does not fit or is too dear,
saves, signs, Rebuild after a fire), `approved-designs.spec.ts`.

## 18. Documentation & sign-off
Owner sign-off ☐.

## 19. Variants
Every card of the four utilities except the substation.

## 20. Lifecycle
Good → Worn → Poor → Broken → repaired (Good) or replaced (being built → Good).

## 21. Combinations & conversions
After a fire or a disaster, "Rebuild" on a ruin's card puts the same building back, at its old level, for half its price. Ruins of older saves only free their plot.
