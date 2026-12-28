# Loans & Credit Rating

Status: approved (owner, 2026-11-17, as written) · tested 2026-11-17 (Phase 5) · built and tested 2026-11-17 (P-5.5, unreviewed by Claude) · Phase: 5 · Owner sign-off: ☑ · Related: [budget-taxes](budget-taxes.md), [game-modes](game-modes.md), [approval](approval.md)

## 1. Purpose
Loans let a growing city borrow for big projects and survive bad times. A credit rating rewards careful players with cheaper loans and punishes risky ones. Debt that runs out of control can end a Classic or Tough game.

## 2. Core functionality
- **Approved and built 2026-12-28, unreviewed:** the City bond lends 20 days of income, over 120 days, one at a time. Rules: `docs/DECISIONS.md`, "A City bond that fits the city".
**Owner decision (2026-11-13):** use the Build Guide model: **3 loan sizes, up to 3 active loans, credit rating AAA–D, city bonds later**. The research "one loan with growing tiers" model is not used. Refinancing stays only as a scenario/story event.

- **Loan offers:** three sizes, each with amount, interest (flat %), term in game days (`loans.json`).
- **Max active loans:** 3 (Build Guide). Taking a loan credits the treasury at once and posts "The bank lent you {amount}."
- **Repayment:** automatic daily payment = remaining owed ÷ remaining days, at daily close.
- **Early repayment:** "Pay off now" with a 2 % fee (PROPOSED); disabled when treasury < balance + fee with the message below; shows interest saved.
- **Credit rating AAA–D:** improves with on-time payments and positive net; drops with missed payments, debt/income > 3, or negative treasury. Rating sets interest (AAA −2 points … D: no new loans).
- **City bonds:** unlocked at 10,000 residents; large amount, long term, rating-dependent.
- **Refinance event:** scenarios or story events may offer to add principal and extend term.
- **Failure ladder (Classic):** treasury < 0 for 3 days → warning + rating −1; a missed payment (treasury < payment) → rating −1, payment added to arrears; 3 missed in a row → services auto-cut to 75 %; 12 months below zero (Classic) / 6 months (Tough) → "City taken over" end screen with reload.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| 4th loan | `msg.loans.max` → "You already have 3 loans. Pay one off first." |
| Rating D | `msg.loans.rating` → "The bank won't lend at this credit rating." |
| Loan size locked | `msg.lock.population` |
| Pay off without enough money | `msg.loans.short` → "You're {amount} short. Payments come out on their own." |
| Bonds before 10,000 residents | `msg.lock.population` |
| Loans in Sandbox | hidden; no message |

## 4. Edge cases
- Payment due with treasury < payment: payment taken anyway (treasury goes negative) → missed counter only if treasury < 0 after payment.
- Loading a save with old 1-loan data: migrated as one active loan.
- Pay off on the same day as taking: fee still applies.
- Scenario starts with debt: rating starts at B.

## 5. Controls & UI
Budget → Bank section: active loans list (balance, daily payment, days left, interest paid), offer cards, Pay off buttons, rating badge with "What affects this?" explanation.

## 6. Feedback
Toasts ("Loan paid off"); rating change post from the Treasurer advisor; red banner during the failure ladder.

## 7. Effects on other systems
Treasury, expenses, scenario goals ("debt under N"), approval (auto service cuts), game over.

## 8. Game balance
Exploit: borrow max and never repay in Classic → ladder + rating. Exploit: take/repay loops for rating → rating only improves after 30 days of on-time payments.

## 9. Game modes

| Mode | Loans | Ladder |
| --- | --- | --- |
| Sandbox | hidden | none |
| Classic | all | 12 months to takeover |
| Tough | interest +2 points | 6 months to takeover |
| Scenarios | per scenario | per scenario |

## 10. Data & saving
`loans[{id, sizeId, principal, interestPct, termDays, remaining, daysLeft, takenDay}]`, `credit{rating, onTimeDays, missed, arrears}`. Migration from single-loan format.

## 11. Undo/redo
Taking a loan is undoable the same game hour if no money was spent since; otherwise not (`msg.undo.blockedByLater`).

## 12. Performance
Trivial.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Rating letters plus words ("Excellent", "Poor").

## 15. Stability & errors
Integer cents; if loan data is invalid on load, freeze it and ask the player to contact support (logged).

## 16. Art & assets
Bank icons, rating badges.

## 17. Testing
- Per loan size (variants), Given rating A, When taken, Then treasury += amount and payment = (amount × (1+interest)) ÷ term.
- Given 3 loans, When a 4th, Then `msg.loans.max`.
- Given rating D, Then `msg.loans.rating`.
- Given treasury short, When pay off, Then `msg.loans.short`; Given enough, Then loan cleared, fee charged, interest saved shown.
- Per rating (variants), Then interest adjusts as the table.
- Ladder: Given 3 days < 0, Then warning and rating −1; Given 3 missed, Then funding auto 75 %; Given 12 months < 0 in Classic, Then takeover screen.
- Bonds locked under 10,000 residents.
- Per lifecycle transition, one test; undo within the hour.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐. Loan model decided by the owner on 2026-11-13.

**2026-11-17 — approved as written by the owner, then built as P-5.5** (builder note, kept under the owner's text):
the model is three sizes plus the city bond, up to three at once, the AAA–D ladder as in aspect 19, the 2 % early
payoff fee, and Sandbox has no bank. The numbers the spec leaves open and the readings taken where it was silent
are listed in `docs/reviews/p-5.5-for-claude-review.md` and `docs/DECISIONS.md` (2026-11-17, P-5.5 section).

## 19. Variants

| Product | Amount | Interest (flat) | Term (days) | Unlock |
| --- | --- | --- | --- | --- |
| Small loan | 25,000 | 5 % | 20 | start |
| Medium loan | 100,000 | 8 % | 40 | 2,000 res |
| Large loan | 300,000 | 12 % | 80 | 6,000 res |
| City bond (changed 2026-12-28) | 20 days of income, at most 1,000,000; one at a time | 6 % | 120 | 10,000 res |

| Rating | Interest change | New loans |
| --- | --- | --- |
| AAA | −2 points | all |
| AA | −1 | all |
| A | 0 | all |
| B | +2 | small, medium |
| C | +4 | small |
| D | — | none |

## 20. Lifecycle

```text
Offered ─take─▶ Active ─daily payment─▶ Active ─last payment─▶ Repaid
                  ├─pay off─▶ Repaid
                  ├─missed─▶ In arrears ─paid─▶ Active
                  └─refinance─▶ Active (new terms)
```

| From | To | Condition | Blocked by | Money |
| --- | --- | --- | --- | --- |
| Offered | Active | take | max 3, rating, lock | treasury += amount |
| Active | Repaid | days left 0 or pay off | treasury short | fee 2 % on pay off |
| Active | In arrears | treasury < 0 after payment | — | rating −1 |
| In arrears | Active | arrears paid | — | — |
| Active | Active (refinanced) | event accepted | — | principal + extra |

## 21. Combinations & conversions
Two loans can be consolidated into one at the current rating's rate (PROPOSED, fee 1 %).

## Out of scope
Variable interest rates, inflation.

## Open questions
1. ~~Choose the model~~ — decided: 3 sizes, max 3 loans, credit rating.
2. Loan amounts, interest and terms (aspect 19)?
3. Early repayment fee 2 %?
4. Takeover after 12 months (Classic) / 6 months (Tough)?
