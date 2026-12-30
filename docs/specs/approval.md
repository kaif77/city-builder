# Approval & Happiness

Status: approved (owner, 2026-11-17, as written) · tested 2026-11-17 (Phase 5) · built & tested (P-5.4, 2026-11-17) · Phase: 5 · Owner sign-off: ☑ · Related: [budget-taxes](budget-taxes.md), [services](services.md), [pollution](pollution.md), [game-modes](game-modes.md)

## 1. Purpose
Approval (0–100 %) is the city's mood toward the mayor. It drives growth, tells the player what is wrong, and in Classic/Tough a long low approval can end the game.

## 2. Core functionality

**Changed 2026-12-29 (unreviewed):** one new line, "Things the city is missing" (0 to −10), and approval now sets how fast people move in. Rules: [city-needs.md](city-needs.md).

**Changed 2026-12-28 (play-test 20k, owner's answers):** approval is the average of residents. Shops, offices and factories no longer have a vote; they still cause smoke and noise for the homes near them. the card names real causes and places, and its second tab "Raise it" lists what to do, biggest gain first, with two or three choices each. A home's own card shows how its people feel.
- **Built 2026-12-29 (unreviewed):** missing city needs cost up to 4 points each, 10 in total. Rules: `docs/DECISIONS.md`, "City needs: people ask for the necessary buildings".
- **Built 2026-12-29 (unreviewed):** low approval slows how fast people move in. Rules: `docs/DECISIONS.md`, "Low approval slows growth".
- **Built 2026-12-29 (unreviewed):** two more lines, "What you decided" and "What the neighbourhoods want". See [city-decisions.md](city-decisions.md).
**Built 2026-12-28 (unreviewed):** a "Raise your approval" list in the Approval card, with tips from the city's real causes. Rules: `docs/DECISIONS.md`, "A "Raise your approval" list".

- Approval = weighted average of building happiness, each from components (`balance.json → approval.*`): taxes (curve), service coverage, funding cuts, pollution, commute, crime, health, land value, decrees, disaster aftermath.
- **Tax curve since 2026-12-28 (play-test 115), homes tax only:** 0 % → +14, 5 % → +4, 7 % → 0, 14 % → −14, 20 % → −28, 30 % → −45. It replaces the next line.
- Tax curve (PROPOSED, from research scale): 0 % → +6, 5 % → +4, 9 % → 0, 14 % → −4, 20 % → −14, 30 % → −25.
- Funding at 0 %: police −2, fire −1, health −3, education −3, parks −2 (PROPOSED for last two).
- `approvalBreakdown()` returns the top 3 gripes in plain sentences for the Approval layer and advisors.

## 3. Validation
Not applicable - computed value.

## 4. Edge cases
- Approval 0 % for 30 days (Classic/Tough): "voted out" ending (see [game-modes](game-modes.md)).
- New city with no residents: approval shows "—".

## 5. Controls & UI
Top bar % with tooltip; Approval layer with gripes and "Why?"; advisors.

## 6. Feedback
Street/yard tint by local approval; posts from citizens; warning at < 40 %.

## 7. Effects on other systems
Growth rate, people leaving, scenario goals, game over.

## 8. Game balance
Exploit: tax holiday decree spam → cooldown 30 days per decree.

## 9. Game modes
Sandbox: no voting out. Classic: voted out after 30 days < 20 %. Tough: after 14 days < 25 %.

## 10. Data & saving
`approval.history[]`, decree cooldowns saved.

## 11. Undo/redo
Not applicable - derived.

## 12. Performance
Hourly, ≤ 1 ms.

## 13. Platforms & inputs
Read-only.

## 14. Languages & accessibility
Gripes are template sentences with variables; translated.

## 15. Stability & errors
Clamp 0–100.

## 16. Art & assets
Tint ramp; face icons.

## 17. Testing
- Per tax point in the curve (variants), Given that rate, Then the component equals the table value.
- Given police funding 0 %, Then −2.
- Given 30 days < 20 % in Classic, Then voted-out screen; in Sandbox, nothing.
- Given causes, Then the top 3 gripes are sorted by size.

## 18. Documentation & sign-off
Approved by the owner 2026-11-17. Built in P-5.4 (2026-11-17). Owner sign-off ☑.

## 19. Variants

| Component | Range | Source |
| --- | --- | --- |
| Taxes (homes only) | +14 … −45 | tax curve |
| Service coverage | 0 … +10 | services |
| Funding cuts | 0 … −13 | budget |
| Pollution | 0 … −15 | pollution |
| Commute | +3 … −10 | traffic |
| Crime | 0 … −10 | police |
| Decrees | +4 … +9 for 1 day | policies |
| Disaster | −10 for 3 days | disasters |

## 20. Lifecycle

```text
Normal ─<40 %─▶ Unhappy ─<20 % for 30 days (Classic)─▶ Voted out (game over, reload offered)
Unhappy ─≥40 %─▶ Normal
```

| From | To | Condition |
| --- | --- | --- |
| Normal | Unhappy | < 40 % |
| Unhappy | Voted out | mode threshold and days |
| Unhappy | Normal | ≥ 40 % |

## 21. Combinations & conversions
Not applicable - single value.

## Out of scope
Elections with candidates.

## Open questions
1. Voted-out thresholds per mode?
