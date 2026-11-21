# Phase 8 — Feed and advisors

Status: **built 2026-11-18** · spec approved 2026-11-18 · **unreviewed by Claude** · awaiting the owner's play and
"Approve phase 8" · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Feed templates, personas, advisors, ticker, quests shell, graphs, and the Chronicle screen Phase 7 left open.

## Specs used in this phase

| Spec | Status |
| --- | --- |
| [city-info-feed](../specs/city-info-feed.md) | **tested** 2026-11-18 |

## The owner's answers (2026-11-18, "recommended for all")

| # | Question | Answer |
| --- | --- | --- |
| 1 | Left icon column | Slim icon column while the bottom bar keeps the building tools |
| 2 | World-event announcements | The feed takes them over — a fire is announced once, with Show |
| 3 | Graph location | One new City panel |
| 4 | Save version | 16 — the feed is saved |
| 5 | Card pacing | 3 cards, 20 seconds, 100 kept |
| 6 | Likes | Fixed counts in the data |
| 7 | Ticker | Under the top HUD |
| 8 | Bell | Unread badge, cleared when the feed opens |
| 9 | Paused | Posts queue while paused |
| 10 | Verbosity | Three levels: Chatty / To the point / Quiet |
| 11 | Advisor moods | As the spec's thresholds describe |
| 12 | Guide | Two starter tips only |
| 13 | Sandbox | Money posts hidden |
| 14 | Chronicle | The full screen is built now from data the game already has |
| 15 | Commute free end | Phase 7's +3 stays (not re-opened) |
| 16 | Elite band 86 | Stays (not re-opened) |
| 17 | Quests | Greyed-out shell |
| 18 | Sound | None yet |
| 19 | Null approval points | The approval graph skips empty first days |
| 20 | Posts | Data only, per-day dedupe, cooldowns |

## Pieces

| Piece | What it is | Done |
| --- | --- | --- |
| P-8.1 | Approval in the day record; `personas.json`, `feed-templates.json`, `quests.json`; the feed engine (dedupe, cooldown, fold, verbosity, priority, ring buffer, unread, ticker); save version 16 and its migration | ☑ |
| P-8.2 | The left rail, the feed panel (cards, history, verbosity), the ticker, the bell; fires and stages announced once through the feed | ☑ |
| P-8.3 | The five advisors (money, safety, health & schools, transport, utilities) with moods from live engine numbers, and their panel | ☑ |
| P-8.4 | The City panel's three graphs (population, money, approval) from `budget.economy.history` | ☑ |
| P-8.5 | The quests shell, the full Chronicle screen (eras, residents by decade, homes by era, old-timers, log), and the phase finish | ☑ |

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md). ☑
- Every validation rule, variant row and lifecycle transition in those specs has a passing test. ☑
- Owner has played the build and approved the phase. ☐

## Tests this phase added

- `src/engine/feed.test.ts` — 24 cases: personas and templates, one post per trigger inside its cooldown, the fold,
  `once`, unbuilt triggers, the three verbosity gates, Sandbox money, the card window and severity order, the ring
  buffer, the ticker, the unread marker, the save round trip and junk.
- `src/engine/advisors.test.ts` — 8 cases: five advisors and their personas, the two mood lines, money from the net and
  the treasury, utilities from the missing count, transport from the commute, safety and health ranges, Quiet.
- `src/engine/graphs.test.ts` — 7 cases: both sources, the stored mood, a day with no mood skipped, the waiting state,
  the save round trip, junk.
- `src/engine/quests.test.ts` — 4 cases: the unbuilt shell, every key and reward, the lifecycle's first step.
- `src/engine/chronicle.test.ts` (+4) — the Chronicle screen's eras, only standing homes, old-timers, the log.
- `src/engine/budget.test.ts` (+1) — the mood written into the day record, and left out when the close has none.
- `src/save/save.test.ts` (+2) — a version 15 city loads with an empty feed; the feed survives a round trip.
- `tests/e2e/phase8.spec.ts` — 5 browser cases: the Guide's two tips and the bell, the ticker, the five advisors and
  the quests shell, a closed day on the graphs and the Chronicle, and 375 px with the rail clear of the building bar.
- The Phase 5 balance case and the Phase 6 fire case were updated: both announcements now come from the feed.
