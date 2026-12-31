# Budget & Taxes

Status: approved (owner, 2026-11-17, as written) · tested 2026-11-17 (Phase 5) · Phase: 5 · Owner sign-off: ☑ · Built so far: P-5.1 to P-5.8 (money engine, sliders, funding, approval, loans, policies, panel, failure ladder) · Related: [loans-credit](loans-credit.md), [approval](approval.md), [services](services.md), [policies](policies.md), [districts](districts.md)

## 1. Purpose
Money is the main constraint. The budget shows where money comes from and goes, and lets the player set taxes and service funding to balance growth, happiness and the bank account.

## 2. Core functionality
- Treasury, daily income, daily expenses, net per day with status ("treasury's empty", "lasts N more days", "growing").
- **Income lines:** taxes per zone (homes, shops, industry, offices), transit fares, trade/deals, tourism.
- **Expense lines:** service upkeep, building upkeep (utilities, roads), loan payments, imports, transit operating cost.
  **Added 2026-12-28 (owner approved):** each line shows how many things it counts and opens a list of them with a Show button.
- **Taxes:** four sliders 0–30 % (`budget.tax.min/max`); each row shows ₵/day and its approval effect; text "Higher rate: more money, slower growth. Above 14 % residents get angry." Per-district overrides ±5 points ([districts](districts.md)).
- Tax income/day = Σ residents (or jobs) × wealth multiplier × `budget.tax.basePerPoint` (PROPOSED 0.21 per resident per point) × rate.
  **Changed 2026-12-28 (owner: "Fair supply first"):** in Casual free play taxes count double up to 1,000 people, fading to normal at 3,000 (`budget.json` `smallTownTax`).
- **Changed 2026-12-28 (play-test 115, 127):** only the homes tax changes approval, 2 points a percent up to 14 %. Shops, offices and industry taxes above the default cost 3 points of demand a percent. Homes on good land pay up to 20 % more. Numbers: `budget.json`, `balance.json → demand.taxWeight`.
- **Service funding:** 0–100 % per service (police, fire, health, education, deathcare, parks, utilities, roads, transport). Cost scales with funding; below 100 % coverage shrinks; below 70 % residents grumble; at 0 % approval penalties.
- Daily close at midnight: taxes collected, upkeep paid, loan payment taken, City Hall posts "Yesterday's balance: {n}".
- Charts: 7-day income/expense line chart after a week; 12-month history.
- Bankruptcy ladder: see [loans-credit](loans-credit.md).

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Tax above 30 % or below 0 % | slider limited; no message |
| District override beyond ±5 | slider limited; tooltip `msg.budget.districtLimit` → "Districts can differ by 5 points at most." |
| Funding below 0 / above 100 | slider limited |
| Any spend with money < cost (Classic/Tough) | `msg.money.notEnough` |
| Changing taxes in a scenario that locks them | `msg.scenario.locked` → "This scenario doesn't allow that." |

## 4. Edge cases
- Treasury exactly 0: spending blocked; upkeep still taken (goes negative).
- Negative treasury: allowed; triggers the failure ladder.
- Very large numbers (Sandbox ∞): show "∞" and skip calculations.
- Tax change mid-day: income uses the hourly average.

## 5. Controls & UI
Click money in the top bar to open Budget: header tiles, Money in & out list, Taxes, Services: money & approval, Bank (loans), Decrees, chart. Sliders keyboard-adjustable (←/→ 1 point).

## 6. Feedback
Numbers count up/down; red net when negative; feed posts; coins sound on daily close.

**A gain and a loss feel different (owner, 2026-12-30).** Coins sound only after a day that gained. A day that lost money has two low, soft notes; a city without people is quiet. The day's message says why: the two biggest bills after a loss, the biggest income after a gain. It stands first in the headlines for 6 game hours. The Money page says what comes next: below zero nothing new can be built, and after 10 days the mood falls 3 points and the bank's rating falls. Warnings in steps (30, 15, 5 days) were not chosen for now. No price, tax or rule changed.

## 7. Effects on other systems
Approval, growth, service coverage, loans, scenario goals.

## 8. Game balance
Default tax 9 % (neutral approval). Exploit: maxing tax for one day before close then lowering → income uses hourly average. Exploit: 0 % funding then 100 % right before checks → coverage changes over 3 days.

## 9. Game modes

| Mode | Difference |
| --- | --- |
| Sandbox | Money ∞; nothing counted; budget shows decrees only |
| Classic | Full budget |
| Tough | Upkeep × 1.25, tax base × 0.9 |
| Scenarios | Per scenario (may lock sliders, set starting debt) |

## 10. Data & saving
`budget{treasury, taxRates{}, districtOverrides{}, funding{}, history[]}`.

## 11. Undo/redo
Slider changes are not undoable (they are settings; the player can move them back). Purchases are undone through their own features.

## 12. Performance
Daily close ≤ 5 ms; hourly accrual ≤ 1 ms.

## 13. Platforms & inputs
Mouse, touch sliders, keyboard arrows.

## 14. Languages & accessibility
Currency formatted per locale; positive/negative shown with sign and colour.

## 15. Stability & errors
Money uses integer cents to avoid rounding errors; NaN guard.

## 16. Art & assets
Icons, coin sound.

## 17. Testing
- Given 3,000 modest residents and 4 % homes tax, Then homes income ≈ 3,000 × 0.21 × 4 per day.
- Per tax point in the approval curve (see [approval](approval.md)), the row's approval value matches.
- Given funding 50 %, Then service cost halves and coverage shrinks.
- Given funding < 70 %, Then grumble posts appear.
- Given money < cost, Then `msg.money.notEnough`.
- Given district override +6, Then slider stops at +5 with the tooltip.
- Given midnight, Then daily close posts the balance.
- Per mode (variants), budget behaves as listed.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Line | Kind | Config key |
| --- | --- | --- |
| Homes tax | income | budget.tax.homes |
| Shops tax | income | budget.tax.shops |
| Industry tax | income | budget.tax.industry |
| Offices tax | income | budget.tax.offices |
| Fares | income | transport.fares |
| Deals/trade | income | trade.* |
| Tourism | income | tourism.* |
| Service upkeep (per service) | expense | services.<id>.upkeep × funding |
| Utilities upkeep | expense | power/water/sewage/garbage upkeep |
| Roads upkeep | expense | roads.<type>.upkeepPerTile |
| Loan payment | expense | loans.* |
| Imports | expense | trade.imports |

## 20. Lifecycle

```text
Healthy ─net<0─▶ Draining ─treasury<0─▶ In the red ─(see loans-credit ladder)─▶ Recovered / Game over
```

| From | To | Condition |
| --- | --- | --- |
| Healthy | Draining | net per day < 0 |
| Draining | In the red | treasury < 0 |
| In the red | Healthy | treasury ≥ 0 and net ≥ 0 |

## 21. Combinations & conversions
District taxes combine with city taxes (override replaces the city rate in that district).

## Out of scope
Property tax, bonds trading, inflation.

## Open questions
1. ~~Tax max 30 % vs 20 %~~ — decided 2026-11-13: **0–30 %, residents get angry above 14 %**.
2. Base tax per resident per point 0.21?
3. Default tax 9 %?
