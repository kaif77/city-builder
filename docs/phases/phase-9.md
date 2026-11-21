# Phase 9 — Region and trade

Status: **DONE** 2026-11-18 (Freebuff, whole-phase mode) · awaiting the owner's play and "Approve phase 9" · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Industry chains, import/export, neighbour towns, deals.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [industry-trade](../specs/industry-trade.md) | **tested** (Phase 9 slice, 2026-11-18) |

## Pieces

Every answer below is the recommended default from the owner's 2026-11-18 question list, approved by
"go". Pieces are marked ☑ when their rules, tests, play-test pass and review note are in.

| Piece | What it does | Tests | Done |
| --- | --- | --- | --- |
| P-9.1 chain cards and resources | nine placed industry cards (fields, food plant, managed wood, sawmill, ore mine, steel works, oil well, refinery, general factory), the five chains in `trade.json`, the resource rule and the 20-year depletion | `src/engine/industry.test.ts` (11) | ☑ |
| P-9.2 goods and shop shelves | one warehouse, shops pull 2 goods a day, empty shelves halve shop income and post "Shelves are empty" | `industry.test.ts`, `budget.test.ts` (shop share), feed case | ☑ |
| P-9.3 import/export at the edge | `trade.json` prices, the city-link check, goods sold over the edge, raw imports on the ledger, Tough × 1.3 on what we buy, a Trade line in the Budget overview | `src/engine/region.test.ts`, `budget.test.ts` | ☑ |
| P-9.4 neighbour towns, mood and the Region screen | three seeded towns, population and tax, mood at 0 / 30, visible score reasons, the cross-border commute, competition as demand-only, news events, the live Region rail button and panel | `region.test.ts` (18), `src/ui/RegionPanel.test.tsx` (4), three browser cases | ☑ |
| P-9.5 deals and the Deals tab | offers every 15 days with a 3-day deadline, Help / Decline, +15 / −5 / −13, 30 % reserved cap, 2× base price, contracts end when unfriendly, the Deals tab with ±1 / ±10 steppers and Sell / Hand over | `region.test.ts`, `RegionPanel.test.tsx` | ☑ |
| P-9.6 joint projects, outfall note, phase finish | 15,000 ◉ share, +10 score, −5 % town commute, +10 % growth target, the outfall's −8 once, save version 17, this report and the reference comparison | `region.test.ts`, `save.test.ts` (v17) | ☑ |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md). ☑
- Every validation rule, variant row and lifecycle transition in those specs has a passing test. ☑
- Owner has played the build and approved the phase. ☐ (waiting for "Approve phase 9")
