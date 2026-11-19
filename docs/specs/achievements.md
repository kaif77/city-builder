# Achievements & Mayor Profile

Status: approved 2026-11-19 (owner: "go") · **tested for the Phase 14 slice** — profile v2, 14 badges, one evaluation pass, the popup, the feed post and the Profile screen; the map editor is the other half of the phase

## 1. Purpose
Give the player long-term goals that survive a city: a badge for the first city saved, for a thousand
people, for finishing a story, for running a city with almost no cars. Badges, the rank they add up to
and the player's personal bests live in one profile, so a new city never forgets what the last one did.
Nothing here changes how a city plays: a badge is a record and a small moment of pride, never money.

## 2. Core functionality

1. **The profile** is one record per player, kept in browser storage (not in a city save). It already
   exists in `src/engine/profile.ts` (version 1) and holds campaign stars, challenge clears, the daily
   best and the streak. This feature adds two blocks to it:
   - `stats` — the running bests every badge reads (see below).
   - `achievements` — `{ id: { unlockedOn: 'YYYY-MM-DD', progress: number } }`.
2. **The stat snapshots** are written whenever a city is saved, autosaved or closed, and on every game
   day tick while playing. Each stat keeps the **best** value ever, never a falling one:

   | Stat | Read from | Notes |
   | --- | --- | --- |
   | `bestPopulation` | `world.population` | peak across all cities |
   | `peakTreasury` | `world.treasury` | peak; Sandbox excluded, see §9 |
   | `minutesPlayed` | a real-time counter, +1 a minute while unpaused | new; PROPOSED 1-minute steps |
   | `oldestCityDay` | `clock.day` | peak |
   | `biggestMap` | `world.size` | peak (384 today) |
   | `mapsPlayed` | `world.meta.mapId`, a set | 4 built-in maps today |
   | `stylesUsed` | `world.meta.styleId` plus every `district.styleId`, a set | **4 styles exist** (§19 REVIEW) |
   | `loansRepaidEarly` | a counter in `payOffLoan` (`src/engine/loans.ts`) | new; PROPOSED counts only early payoff, not the final natural payment |
   | `citiesSaved` | the album's city count (`saves` spec) | 0 until the album exists |
   | `campaigns` / `challenges` | already in the profile | stars, cleared, best hours |
   | `maxTransitShare` | `TrafficReport.bus.share` | **capped at 0.50 by `traffic.ts`** (§19 REVIEW) |

3. **The badge list** is data: `src/data/achievements.json`, one row per badge:
   `{ id, nameKey, descKey, metric, target, scope, sandbox }`. `metric` names a stat above (or a
   composite such as `campaigns.cleared`); `target` is the number to reach; `scope` is `any` (one city,
   any mode) or `mode` (Classic/Tough/Scenario only); `sandbox` says whether a Sandbox city counts.
4. **One evaluation pass.** `evaluateAchievements(profile)` is a pure function: it compares every
   stat to its target, raises `progress` (never lowers it), unlocks anything that reaches its target,
   and returns the ids newly unlocked. It runs on the daily tick, on save and when a scenario ends.
   Progress is `min(1, stat ÷ target)`, so a bar fills without being exact to the unit.
5. **The popup.** A newly unlocked badge shows a card ("Badge earned — Small Town") over the game,
   one at a time, and writes a feed post through Phase 8's rules. The card can be dismissed; it never
   pauses the simulation.
6. **The Profile screen** (main menu → Profile, and pause menu → Profile) lists every badge with its
   bar, its progress text ("1,204 of 2,000 people") and a **Next up** row for the closest locked badge;
   above them the rank, the totals (minutes played, best population, cities saved, stars earned) and
   which maps have been played.

## 3. Validation

Nothing here can be "blocked" by the player: there is no action to take. The cases that must be
handled and the message each one shows:

| Case | Rule | Message key → English |
| --- | --- | --- |
| Badge already unlocked | never awards twice; the popup and the feed post are skipped | none (silent) |
| Badge's stat falls after unlocking | progress and the unlocked state never fall | none (silent) |
| Sandbox city and a `sandbox: false` badge | stat is still recorded but the badge stays locked | none; the Profile screen writes "Sandbox cities don't count for this one." (`profile.sandboxNote`) |
| Profile from an older version (v1) | stars, clears, daily and streak are kept; the new blocks start empty | none (silent migration) |
| Profile unreadable | load an empty profile, never throw; the game plays on | none; a crash log line only |
| Profile storage full | the write is skipped, the game continues | none (silent, as today) |
| Survivor badge | deferred with outbreak mode (§19) | the card is not shown; `achievement.survivor` is not in the list until that mode ships |

## 4. Edge cases

- **Two cities at once (two tabs):** the last write wins, as the profile does today. A badge unlocked in
  one tab may be re-awarded in the other; the record keeps the earlier date.
- **City deleted from the album:** the profile keeps its stats and badges; a deleted city cannot take a
  badge away.
- **A city loaded from an old save:** it contributes its stats on the first day tick, so a v2 save can
  unlock a badge written for v15 data.
- **A badge unlocked while paused:** evaluation waits for unpause, so the popup never covers the pause menu.
- **Daily challenge finish:** the daily's own score is not a badge metric; the profile's star count is
  the campaign one only.
- **Achievement set changes in a later build:** an unknown badge id in a stored profile is dropped on
  load; a new badge starts locked at 0.
- **Clock on a fresh profile:** `minutesPlayed` only grows while the simulation is unpaused, so reading
  the main menu never earns Hour Planner.

## 5. Controls & UI

- Main menu: **Profile** button (new, beside Load Game); pause menu: **Profile** entry.
- Profile screen: rank header, four totals, a map strip ("Green Valley ✓ · Tea Slopes ✓ · …"), then the
  badge grid. Each card: icon, name, one-line description, bar, "1,204 of 2,000", date earned.
- **Next up** strip above the grid: the locked badge with the highest progress.
- Badge popup: bottom-left card, 5 s (PROPOSED) or dismissed with a click/Esc; it does not take keyboard
  focus from the game.
- Keyboard: the Profile screen is reachable with Tab/Enter; Esc closes it. No new game hotkey.

## 6. Feedback

- Badge popup: the badge icon, its name, one line of why ("2,000 people call your city home").
  **No sound in this phase (answered 2026-11-19)** — the audio spec is Phase 15; the popup carries a
  `soundKey` field in data so the sound can be attached later without touching the engine.
- Feed post, one template `feed.post.achievement` = "{badge} earned".
- The Profile screen shows a filled bar and the date; the rank line changes when a threshold is passed.

## 7. Effects on other systems

- **Reads:** population, treasury, clock day, map id and size (`world`), district styles
  (`districts.ts`), bus share (`traffic.ts`), loans (`loans.ts`), campaign results (`profile.ts`),
  the album's city count (`saves`), and the seen list is unrelated.
- **Written by:** `saveProfile` only. No city state changes.
- **Phase 8 feed** gains one template; its dedupe and cooldown rules apply as they do now.
- **Title screen** gains the Profile button; nothing else in the shell changes.
- **No money, unlock or balance effect** — this is deliberate, see §8.

## 8. Game balance

- No rewards that change play: no money, no free buildings, no unlock shortcuts. A badge is cosmetic.
  A reward would be exploitable (save a Sandbox city, take the cash into Classic).
- Difficulty is spread: three quick badges (first save, 500 people, 60 minutes), six medium (2,000 /
  10,000 people, a campaign, ★★★, 100 days), five long (500,000 treasury, 3 maps, 384 map, 3 styles,
  car-free city). Target numbers are answered and tabled in §19.
- **Exploit to block:** a Sandbox city with unlimited money must not earn treasury, population or
  car-free badges. `sandbox: false` on those rows does that; §9 explains the exception.

## 9. Game modes

| Mode | Counts towards badges |
| --- | --- |
| Classic | every badge |
| Tough | every badge |
| Scenarios (campaign/challenge/daily) | every badge; a daily city counts for people and money, not for stars |
| Sandbox | only the "made it" badges: First Plan (a save exists), Hour Planner, World Traveller, Big Map, Many Pens. Population, treasury, car-free and campaign rows do not count. |

The rule is one row in data (`sandbox: true|false` per badge), so the owner can change a single badge
without touching code. **Answered 2026-11-19 (question 9): yes**, this is the rule.

## 10. Data & saving

- Profile, browser storage, key `terranova.profile.v1` kept:
  `{ version: 2, campaigns, challenges, daily, stats: {…}, achievements: { id: { unlockedOn, progress } } }`.
- Version 1 → 2 is added by `sanitizeProfile`: every missing field gets its empty value, so an old
  profile loads with its stars intact and no badges. `version` is always rewritten to 2 on load.
- **Badges are not in the city save.** A city save never changes for this feature, so the save version
  stays at whatever Phase 14's saves work leaves it. Deleting a city must not delete a badge.
- The profile is written at most once a minute (with the autosave) and on unlock; a write failure is
  silent.

## 11. Undo/redo

Not applicable - no player action is recorded, and a badge is never taken back. A player who undoes the
building that took them to 2,000 people keeps the badge (that is the point of a record). The popup has
its own Dismiss, which is not an undo.

## 12. Performance

- Evaluation is one pass over ≤ 16 badges on the day tick, on save and on a scenario end: under 0.1 ms.
- The stat snapshot copies about ten numbers and two small sets; no world scan. The transit share comes
  from the traffic report the hour already computed.
- The Profile screen renders ≤ 16 cards, no canvas, no per-frame work.
- `minutesPlayed` ticks once a minute, never per frame.

## 13. Platforms & inputs

Mouse, keyboard and touch. The Profile screen is a normal scrolling list and works at 375 px (one card
a row). The badge popup respects the safe area on a phone and never covers the bottom build bar.

## 14. Languages & accessibility

- Every badge name, description and progress line is an i18n key; no text in data beyond keys.
- Colour is never the only signal: locked/unlocked differ by icon shape, a tick and the bar, not only
  by tint. Bars carry `aria-valuenow`/`aria-valuemax` and a text equivalent.
- Dates use the player's locale format; the daily uses UTC dates as it already does.
- The popup is announced by a live region so a screen reader hears a badge; it does not steal focus.

## 15. Stability & errors

- A malformed profile loads as an empty profile (today's rule), never throws.
- A badge whose `metric` no longer exists (a renamed stat) is skipped with one console warning and stays
  out of the list, rather than locking the screen.
- A full quota stops the write; the game continues and the badge is lost rather than the city.
- Unlock writes happen after the state change, so a crash mid-write can at worst lose one badge.

## 16. Art & assets

- Badge icons: 15 small vector/emoji-free glyphs drawn in code (`BadgeIcon.tsx`), one per badge family —
  a house, a skyline, a star, a coin, a clock, a palette, a globe, a calendar, a map, a bus, a ledger,
  a shield. Original shapes, no third-party art.
- Detail levels: the icon is a flat 24 px glyph at every size (LOD is not applicable to a UI glyph);
  the Profile screen shows one size, so there is nothing to simplify.
- No new textures or sounds. Recorded in `/docs/ASSETS.md` as code-drawn (no external licence).

## 17. Testing

Unit (`src/engine/achievements.test.ts`, `profile.test.ts`):
- Given an empty profile, When evaluated, Then nothing unlocks and every bar reads 0.
- Given a stat at its target, Then its badge unlocks once and the returned list names it.
- Given a stat above its target, Then progress reads 1 and never beyond.
- Given an unlocked badge, When the stat falls and it is evaluated again, Then the badge stays unlocked.
- Given two stats reaching their targets in one pass, Then both unlock, in list order.
- Given a Sandbox snapshot, Then `sandbox: false` badges stay locked and `sandbox: true` ones unlock.
- Given a Classic snapshot at the same numbers, Then all of them unlock.
- Given a v1 profile, Then it loads as v2 with stars, clears, daily and streak unchanged and no badges.
- Given junk JSON, Then the profile loads empty.
- Given an unknown badge id stored, Then it is dropped; given a badge removed from data, Then it is skipped.
- Given `loansRepaidEarly` reaching 3, Then Debt Free unlocks; a natural final payment does not raise it.
- Given `mapsPlayed` with three ids, Then World Traveller unlocks; two ids does not.
- Given `stylesUsed` with three district styles, Then Many Pens unlocks (threshold per §19 answer).
- Given `maxTransitShare` 0.42 and 20,000 people on the same snapshot, Then Car-free unlocks at the
  approved threshold; the threshold can never exceed the engine's 0.5 cap (one test asserts that).

UI (`ProfileScreen.test.tsx`): cards render locked/unlocked, the bar's aria values, Next up picks the
closest, the Sandbox note shows, and the popup queues two badges one after the other.

Browser (part of the Phase 14 case at 1440 px and 375 px): open Profile from the main menu, see the rank
and the grid, dismiss a badge popup earned in play, reload and see the badge still there; console empty.

## 18. Documentation & sign-off

Status **approved 2026-11-19** (owner: "go"), completed to 21 aspects on 2026-11-19 against the engine,
with all seven open questions answered (owner: "take all recommended"). Owner sign-off ☑. Built in the same
session; see `docs/specs/README.md` for the tested row.
The two impossible badge rows in §19 are corrected to their answered targets (3 styles, 40 % transit).

## 19. Variants

One row per badge. Every `target` was answered on 2026-11-19 (all recommended) and is repeated under Open
questions. The owner's original table is kept whole; the two corrections are marked REVIEW, never deleted.

| Badge | Condition | Metric | Target (answered 2026-11-19) | Sandbox |
| --- | --- | --- | --- | --- |
| First Plan | save first city | `citiesSaved` | 1 | yes |
| Small Town | 500 residents | `bestPopulation` | 500 | no |
| Growing City | 2,000 residents | `bestPopulation` | 2,000 | no |
| Metropolis | 10,000 residents | `bestPopulation` | 10,000 | no |
| Story Finished | finish a campaign | `campaigns.cleared` | 1 | no (scenarios only) |
| Three Stars | a campaign at ★★★ | `campaigns.stars` | 3 | no |
| Deep Pockets | 500,000 treasury | `peakTreasury` | 500,000 | no |
| Hour Planner | 60 minutes played | `minutesPlayed` | 60 | yes |
| Many Pens | districts in 3 styles (was 7 — answered 2026-11-19) | `stylesUsed` | 3 | yes |
| World Traveller | cities on 3 maps | `mapsPlayed` | 3 | yes |
| Hundred Days | city 100 days old | `oldestCityDay` | 100 | no |
| Big Map | city on a 384 map | `biggestMap` | 384 | yes |
| Car-free | 20,000 residents with transit share ≥ 40 % (was 60 % — answered 2026-11-19) | `maxTransitShare` + `bestPopulation` | 0.40 at 20,000 | no |
| Debt Free | repay 3 loans early | `loansRepaidEarly` | 3 | no |
| Survivor | survive 5 outbreak nights | — | deferred | — |

> REVIEW (2026-11-19) — **ANSWERED 2026-11-19: target lowered to 3.** Only four city styles exist in
> `src/data/styles.json` (`american-hometown`, `garden-city`, `lankan-fort-town`, `tropical-coast`); the
> ten later styles are Phase 15 art and are not in the data. A district wears one of the four today, so
> seven styles could never be reached. The owner took the recommended option: **3 styles**, which is
> reachable now and still asks the player to experiment. When Phase 15 adds the ten styles the owner may
> raise the target in `achievements.json` without touching code.

> REVIEW (2026-11-19) — **ANSWERED 2026-11-19: target lowered to 40 %.** `src/engine/traffic.ts` clamps
> the bus share to 0.5 (`Math.min(0.5, bus.share)`), so the report could never reach 60 %. The owner took
> the recommended option: **40 % at 20,000 people**, inside today's cap and still hard. The Phase 11 traffic
> balance is unchanged, and one test asserts the badge's target can never exceed the engine's 0.5 cap.

> REVIEW (2026-11-17, kept): the **Survivor** badge needs outbreak mode, which the owner excluded from
> the MVP (`outbreak-mode.md`, DECISIONS 2026-11-17). Defer this badge to after v1 with the rest of the
> feature; do not build or award it in the MVP. The row is kept as written, not deleted. This leaves
> **14 badges** in the MVP.

**Ranks (answered 2026-11-19):** the rank is earned from the number of badges unlocked, not from a city:

| Rank | Badges needed (answered 2026-11-19) |
| --- | --- |
| Councillor | 0 |
| Deputy Mayor | 5 |
| Mayor | 10 |
| Governor | 13 |

The ladder is four names and three thresholds in `achievements.json → ranks`, so the owner can retune it
without code.

## 20. Lifecycle

```text
Locked ──stat grows──▶ In progress ──target met──▶ Unlocked (dated, permanent)
   ▲                        │
   └──── data change ───────┘ (a new badge starts Locked at 0)
```

| From | To | Condition | Blocked by | What happens to people, money, cars |
| --- | --- | --- | --- | --- |
| Locked | In progress | a stat above 0 is recorded | nothing | nothing changes in the city |
| In progress | Unlocked | `progress` reaches 1 | Sandbox rule for `sandbox: false` | nothing; a popup and a feed post |
| Unlocked | Unlocked | any later evaluation | — | the earlier date and the progress stay |
| any | Locked at 0 | the badge is new in a later build | — | nothing |

## 21. Combinations & conversions

- **Campaigns + achievements:** clearing a campaign writes the profile (today's `recordScenario`), then
  the same pass can unlock Story Finished and Three Stars. The stars come from the approved game-modes
  rule; this spec only reads them.
- **Districts + achievements:** a district's own style counts for Many Pens even if the city's style is
  another; two districts in the same style count once.
- **Saves + achievements:** importing a city file updates the stats on its first day tick; the album
  count for First Plan counts cities, not imports.
- **A custom map** (map editor) counts for World Traveller only if it is in the player's map list; a
  built-in map always counts, whatever the size.
- **No conversion between badges:** there is no merging, upgrading or trading.

## Out of scope
Platform achievements (Steam etc.), online leaderboards, badges that pay money or unlock buildings,
profile sync between devices.

## Open questions
All answered by the owner on 2026-11-19 with the recommended option ("take all recommended"); recorded in
`docs/DECISIONS.md` and `docs/phases/phase-14.md`.
1. ~~Exclude Sandbox from badges?~~ — **answered: yes for the numbers badges only** (§9; "made it" badges
   still count, so a Sandbox player keeps a record of what they built).
2. ~~Many Pens unreachable at 7 styles~~ — **answered: target 3.**
3. ~~Car-free unreachable at 60 %~~ — **answered: 40 % at 20,000 people**, inside the 50 % cap.
4. ~~Rank thresholds~~ — **answered: 0 / 5 / 10 / 13 badges** for Councillor / Deputy Mayor / Mayor /
   Governor, in `achievements.json → ranks`.
5. ~~Survivor~~ — **answered: defer** to after v1 with outbreak mode; 14 badges in the MVP.
6. ~~Badge popup sound~~ — **answered: silent in Phase 14**, with a `soundKey` in data for Phase 15.
7. ~~When badges are checked~~ — **answered: every game day, on save, and when a scenario ends.**

**Still PROPOSED — not among the 16 answered questions; sign these with the spec.**

8. **Hour Planner's counter ticks once a real minute while the game is unpaused** (not per frame, not while
   paused or on the menu)? PROPOSED: yes.
9. **Debt Free counts early payoffs only** — a loan paid off on its normal final day does not raise the
   counter? PROPOSED: yes, because the badge is about getting out early.
10. **The badge popup stays 5 seconds** unless dismissed? PROPOSED: yes; long enough to read, short enough
    not to block the map.
