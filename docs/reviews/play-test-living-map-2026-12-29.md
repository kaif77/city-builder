# Play-test: Living Map (2026-12-29)

Builder and player: Claude Opus 5.6. Unreviewed by another model. Rules: `docs/specs/hud-toolbar.md` section 22.

**Fair play.** New city "Amber Reach", Green Valley 128, Classic, Casual, with builder teams, on a 1440 by 900 screen. Only clicks, drags and keys, sent to a real browser window by a
helper program. No developer panel, no Sandbox, no skipped days, no game scripts. The page was reloaded a few times to load a repaired build; the city came back from its save.

| Day | 4 | 8 | 14 | 20 | 28 | 33 to 34 |
|---|---|---|---|---|---|---|
| Residents | 114 | 471 | 1,014 | 2,018 | 3,784 | **5,375** |

**5,000 was passed on Day 33 or 34.** Mood 52%, three loans, no error in the console. The earlier fair plays were faster (Day 24 to 26). Two mistakes of the player cost days: a coal plant and factories too near the homes, and
a power plant that was refused and not noticed for three days.

## What helped
- The Mood page said "Factories (6) smoke over homes". Removing them and more jobs nearby took the mood from 41% to 54%, and growth doubled.
- The Supplies page said "The city needs 119, and the plants give 64", which showed the forgotten power plant at once.

## Found and fixed

| # | What I did | Expected | What happened | Fixed |
|---|---|---|---|---|
| L1 | Paused, with new warnings, opened City talk | The warnings under "Needs you now" | Sometimes "Nothing is wrong right now" until the next game hour. The computer drew the screen once and threw that drawing away, but counted the warnings as noted | Yes. `approved-designs.spec.ts` "a question is asked", 375 px: failed often before, 24 of 24 after |
| L2 | Reached 1,014 people before midnight | "100% to Town" | "0% to Town" and an empty ring | Yes, `progression.test.ts` |
| L3 | Looked at the plant's label while buildings had no drain | The same number as the ring | "Sewage 75% used" from the morning | Yes, labels use the numbers of this moment, `mapLabels.test.ts` |
| L4 | Read the notice about a waiting building | Where to look now | It named a button "No utility" that is gone | Yes, text |
| L5 | Opened Supplies | One name | The wheel said Supplies, the panel Utilities | Yes, text |
| L6 | Looked at the Substation card | What it does | "0 MW" | Yes, it shows its reach |
| L7 | Read water and sewage cards | One tidy line each | "m3" and a price broken over two lines | Yes, looks |
| L8 | Spent money, gained people | Both numbers readable | The small "+14" covered the line under the number | Yes, it hangs under the card |
| L9 | Scrolled the budget | A title with room above it | The title touched the edge | Yes, looks |
| L10 | Opened "Why people feel this way" | The headlines stay free | The tall panel covered them | Yes, looks |
| L11 | Opened a panel on a small laptop with the guide open | The Close button in reach | The guide card covered it | Yes, `living-map.spec.ts` |
| L12 | A fire broke out while a panel was open (found by `phase10.spec.ts`) | The panel can be closed | The "Fire!" card covered its Close button | Yes: with a panel open the card stands under the guide. Tested at 1024, 1280 and 1440 px |

L1 and L2 could happen before this job too; the new frame made them easy to see.

## Seen, not changed
- "Growth is at half speed because approval is 41 %" has a space before the sign; the rings have none.
- At 1024 by 720 with the guide open, the "Fire!" card covers part of two wheel buttons until it is dismissed.
- A headline says "Engines are on their way" for a fire in a city that has no fire house yet.

## Not tested
Real phones, Safari, Firefox, Edge, and a normal laptop. A whole city was played only at 1440 by 900; phone size was checked with pictures and browser tests.
