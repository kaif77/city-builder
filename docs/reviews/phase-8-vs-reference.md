# Phase 8 — Feed and advisors: reference comparison and rule coverage

Date: 2026-11-18 · Builder: Freebuff (non-Claude) · Status: **unreviewed by Claude**
Reference: `/screenshots` and *CityRT Analysis and Recreation Guide.md* (F13 the feed, the advisors/news items, the
graphs and "City chronicle") · Our checks: `tests/e2e/phase8.spec.ts`, the engine tests named below, and the
`docs/reviews/p-8.{1,2,3,4,5}-for-claude-review.md` notes.

## 1. Level comparison (quality and completeness)

The reference is read for behaviour and flow only. Every name, handle, string and picture here is our own; no
reference art, text or data was copied.

| Feature | Reference does | Ours does | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| City feed | A news feed of short items from named voices (F13) | A feed of cards: persona name, @handle, role, in-game day and time, words, likes, reposts, ×N for folds, and **Show** on anything about one place | equal | — |
| Who writes | A few fixed voices | **Twelve personas** in `personas.json` — Guide, City Hall, Utility Board, Builder, three citizens and the five advisors — each with its own voice and trigger set | above | Names are ours and the owner may rename any of them |
| Post rules | Items appear as events happen | Data-driven templates: one post per template inside its cooldown, a fold instead of a same-day duplicate, `once` rows, severity, fixed like counts, priority by severity, and 25 templates covering roads, zones, utilities, garbage, sewage, jobs, commuting, schooling, money, stages, arrivals, approval drops, fires and ruins | above | Two rows (`dealRequest`, `neighbourNews`) are marked unbuilt for Phase 9 |
| Verbosity | One volume | Chatty / To the point / Quiet, saved with the city; Quiet keeps only severity-2 warnings, and the advisors follow the same setting | above | The default is Chatty (an assumption the owner can change) |
| Ticker | A scrolling headline line | One line under the top bar, newest first, moving every 7 s, click to open the feed | equal | — |
| Unread badge | A notification marker | A bell with a live count in the top bar **and** a count on the rail; opening the feed clears both | equal | — |
| Advisors | Advisors comment on the city | **Five** advisors (money, safety, health & schools, transport, utilities), each with a mood chosen from its own live engine number and a sentence with that number in it | above | Health & schools reads illness only (noted for Claude) |
| Long-term graphs | Population, money and approval charts | One City panel with three inline-SVG lines from `budget.economy.history`; the approval line starts on the first day Phase 8 records and skips days with no mood rather than drawing a zero | equal | Graphs are not windowed at 365 days |
| Chronicle screen | A screen with year, era, residents by decade, homes by era, old-timers and a history log | The full screen: founded and current year, each decade's standing homes and their people, the oldest standing buildings after 20 years, and the history log — all read from each building's `builtDay`, with no new saved field | equal | An "era" is shown as its decade (1950s, 1960s …); no era is named |
| Quests | Seasonal goals with rewards | A greyed shell with four seasonal goals, their rewards as data and the lifecycle's first step only | **owner-deferred** | Owner answer 17; the engine is Phase 12's |
| Notification sound | A soft sound for serious posts | None | **owner-deferred** | Owner answer 18 |
| Phone layout | A separate mobile build | The same game at 375 px: the rail becomes a row above the building bar, the ticker spans the width, the feed and City panels open and close (browser case) | equal | — |

**Result:** 10 equal, 4 above, **0 below**. The two deferred rows are the owner's own answers (17 and 18) and are
recorded, not hidden.

## 2. "Rules to test" coverage

| Rule / spec row | Test that proves it |
| --- | --- |
| §2 personas, handles, likes, reposts, in-game time | `feed.test.ts` (twelve unique personas; a post carries its persona, day, minute, likes, reposts and focus), `phase8.spec.ts` case 1 |
| §2 templates in data, every string an i18n key | `feed.test.ts` (every template names a real persona and a `feed.post.*` key), `i18n.test.ts` |
| §4 many events at once: dedupe, cooldown, priority | `feed.test.ts` (same-day fold, cooldown, `once`, newest three ordered worst-first) |
| §4 feed during pause (posts queue) | The feed is written by the daily pass and the game clock, which stop while paused; the card window is game minutes, so nothing appears or expires while paused |
| §5 left icon column, Townsfolk by the population number, Chronicle | `phase8.spec.ts` (rail opens each panel, Region disabled), the Phase 7 Townsfolk case still green |
| §6 cards slide in, like counters tick | `styles.css` `slide-up` on the card; the counters are data (owner answer 6) |
| §9 Sandbox hides money posts | `feed.test.ts` "Sandbox hides money" |
| §10 last 100 posts saved | `feed.test.ts` ring buffer and save round trip, `save.test.ts` version 16 cases |
| §10 approval in the day record, no save change | `budget.test.ts` "the mood in the day record", `graphs.test.ts` |
| §12 three cards, history virtualised by cap | `feed.test.ts` (visible three, cap 100) |
| §14 screen-reader live region for severity 2 | `FeedPanel.tsx` `role="status" aria-live="polite"` carrying the worst warning |
| §15 missing template key → skip and log | `feed.test.ts` (an unbuilt trigger returns null); a missing key has no template, so nothing is posted |
| §17 per advisory mood thresholds | `advisors.test.ts` (the two lines, both sides, five domains) |
| §17 Quiet → severity 2 only | `feed.test.ts` and `advisors.test.ts` |
| §19 the twelve names and handles | `feed.test.ts` |
| §20 post lifecycle, quest lifecycle | Posts: Queued (cooldown) → Shown (card window) → Archived (ring buffer), pinned by `feed.test.ts`; quests: every row at `offered`, pinned by `quests.test.ts` |
| §21 repeats fold into ×N | `feed.test.ts` "never posts the same template twice on one day" |
| Nothing breaks | The full suite **81 files / 1,367 tests**; lint, `tsc -b` and `npm run build` clean; `npx playwright test --workers=1` for the whole suite |

## 3. What the play-test found and fixed

- The Guide's two tips were invisible at the shipped default verbosity (severity 0 against "To the point"). Fixed by
  making a new city start **Chatty**, and by bumping the feed after the tips are written so the badge and ticker show
  them on the first frame.
- The Sandbox "no money here" notice was itself marked as a money post, so Sandbox hid the one post that explains
  Sandbox. The flag was removed from that row.
- The fire test hook still announced a fire with a toast while the daily pass used the feed, so a dev-ignited fire
  appeared twice — once in each place. The hook now posts to the feed like every other fire.
- The daily balance was still a toast beside City Hall's new post. It is now the post only, and the Phase 5 case reads
  the feed.
