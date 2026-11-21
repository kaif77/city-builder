# Phase 5 (Economy) vs the reference — level check

Reference: cityrt.com, as recorded in *CityRT Analysis and Recreation Guide* §A4 "Budget, taxes, loans" (screenshots
38, 48–53, 62, 64) and §3d. Done 2026-11-17 by Freebuff before the "Phase 5 done" report (AGENTS.md rule).
Our screenshots are `docs/reviews/img/ui-*.png`; nothing was copied from the reference.

| Feature | Reference does (screenshot / observed) | Ours does (our screenshot) | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Opening the budget | Click the money in the top bar (38) | Click the treasury number, or M | equal | — |
| Money in & out | Income lines Housing, Shops, Industry, Offices, Fares; expense lines Services, Loan, Goods imports, Transport (38) | Three tiles (money in, money out, net a day), four income lines by zone, five expense lines (buildings, utilities, roads, policies, loan payments) (`ui-overview-1440.png`) | above | Fares, trade and tourism lines wait for Phases 8/11/12 — recorded in `budget-taxes` §19 |
| Daily balance post | Daily report when the day closes | One feed line "Yesterday's balance: {amount}" at midnight, plus separate lines for a repaid loan and a rating move | equal | — |
| Tax sliders | Four sliders 0–30 %, each with ₡/day and an approval effect; text "Above 14 %, residents get angry" (48–50) | Four sliders, the same range, ₵/day and approval on each row, the anger line above 14 % (`ui-budget-1440.png`) | equal | — |
| Service funding | Seven sliders 0–100 %, ₡/day and an approval effect; "Below 70 %: residents grumble" (51) | Seven rows, the same rule; the five services whose buildings arrive in Phase 6 show "Not built yet" instead of a fake number (`ui-funding-1440.png`) | equal | Being honest about unbuilt services is a deliberate difference (DECISIONS P-5.3) |
| Decrees | One-day boosts (Cleanup Day, Founders' Day, Tax Holiday), free with approval effects (52) | One-day decrees paid once, with a 30-day cooldown and a visible "ready / in force / N days" state (`ui-policies-1440.png`) | equal | A cooldown is our own rule from `policies.md`; the reference showed none |
| Policies | Not observed in the reference | City policies with a daily cost; the six whose systems do not exist yet are greyed and named (`ui-policies-1440.png`) | above (unmatched) | — |
| Bank | One loan at a time, "Left to repay", "Pay Off Now" disabled with "You're ₡N short", then a bigger offer (53, 62) | Up to three loans plus a bond, a AAA–D rating, early payoff with the interest saved shown, every refusal named (`ui-loans-1440.png`) | above | — |
| Failure | "Treasury's empty" with a red net; the campaign's "out of the red for 6 hours" objective treats it as the failing state; Career "voted out" exists but was never reached (38, §3d) | "The treasury is empty" post, **no new build can start**, a second warning after ten red days with −3 approval and −1 rating, and a banner naming the step; money never ends a game (`ui-failure-1440.png`) | equal | The ending (12/6 months of low approval) is Phase 12/14; the panel banner is the one thing the reference has no equivalent of |
| 7-day chart | An income/expense line chart appears after about a week (64) | The 7-day line chart, plus a 12-month bar history (`ui-overview-1440.png`) | above | — |
| Approval | A percentage in the top bar and the advisor panel (165) | A percentage in the top bar, plus the top three gripes in plain words (`ui-approval-1440.png`) | above | — |
| Sandbox | "Money isn't counted: no income, no expenses, no loans" and only the decree list (38) | "Sandbox" with no overview, no bank and no policies tab | equal | — |
| Phone | Not covered by the guide (mobile behaviour is listed as unknown) | Every panel checked at 375 px; the budget panel scrolls with a sticky header | above (unmatched) | — |
| Console / robustness | Not recorded | Every Phase 5 browser case collects console errors and asserts the list is empty | equal | — |

**Summary.** 13 of 14 rows are equal or above; none is below. Nothing was fixed on account of the reference
because nothing it does better was found inside the approved specs — its extra income lines (fares, trade,
tourism) belong to later phases and are recorded in `budget-taxes` §19.

**One finding that is not about the reference:** the 50-year sample city in `src/engine/balance.test.ts` ends
year 50 with about 48 million coins (upkeep is far cheaper than tax at the 5 % start). A built-out small city has
more money than it can spend — a balance question for Phase 6/16, written up in `p-5.8-for-claude-review.md`.
