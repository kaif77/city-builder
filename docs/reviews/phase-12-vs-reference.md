# Phase 12 vs the reference (cityrt.com) — 2026-11-19

Standard: [`/docs/standards/REFERENCE_COMPARISON.md`](../standards/REFERENCE_COMPARISON.md).

**Sources.** Reference: the guide's campaign notes, *CityRT Analysis and Recreation Guide.md* §A5 (screenshots
42, 45–47, 54, 59–61, 63) and the menu rows §A2/§A7; nothing was scraped and no reference file was opened.
Ours: the live play session of 2026-11-19 (the running dev build at 1440 px and 375 px) as described in
PROGRESS.md, plus the unit and browser cases.

**Honest limit, first:** no fresh screenshots of our build were saved into `docs/reviews/img/` this session, so
the "ours" column is written from the play session's readings (snapshots, text, measurements) rather than from
images side by side. The comparison is therefore a behaviour and completeness check at our own visual level,
not a pixel comparison. If the owner wants the screenshot pass, it is half an hour in the running build.

| Feature | Reference does | Ours does | Level | Fix or owner question |
| --- | --- | --- | --- | --- |
| Campaign / challenge list before starting | Campaigns tab: 6 Stories + 14 One-Style Cities, "0 of 20 completed, 0 of 120 ★", each card with its map, duration in game days, reward, difficulty Casual/Advanced (42, 45) | Wizard's **Scenarios** tab: three campaigns (River Bend, Harbour Watch, High Plains), each with its map, purse, stage count and the stars already earned; **Challenges** tab: four challenges + the Daily card. Stars are 0–3 per campaign | equal (the count is the approved spec's 3, not 20) | Minor gap outside the spec: our card does not print the campaign's **total game days**. Owner question, not built. |
| The objective card while playing | Side card with stage name, ticks per objective, "holding… Nh to go" timers, bonus star rows (46, 54) | Same card on the right (above the bottom bar on a phone): stage "1 of 3", a tick per goal, "holding… N h to go" only while true, bonus goals as stars, hours left (red under 12), stars earned, the rule line, "Read the brief" | equal | — |
| A story popup when a stage opens | A popup per stage, with a start and the goal stated (47, 54) | An intro popup per stage, with the campaign's story, its goals in plain words and the purse for the stage; the first opens when the city loads | equal | — |
| The fork between stages | "The Bank or the Residents?": two options that change taxes, debt and the deadline, and unchangeable once chosen (59–61) | River Bend's fork, offered after the second stage: two options, each with its own money and its own third stage (id, title, intro); paid once, unchangeable, re-openable from the card | equal (ours branches the content; the reference branches the numbers) | — |
| Stars and score | One star per stage at three grades; a campaign total of 120 ★ | ★ clear, ★★ every bonus of every stage, ★★★ every stage inside its par hours; a daily score with the spec's formula | equal | The per-stage star breakdown in the reference is finer; ours is per campaign. Recorded decision (DECISIONS 2026-11-19). |
| Casual vs Advanced | Casual: tips from a character, soft deadline. Advanced: no tips, strict limit, less money (45) | Casual: soft deadline (par star only, never fails). Advanced: strict deadline with "Out of time", 0.7 × the purse. No tips in either | **below** | Owner question: the reference has an **advisor/tips voice** in Casual. Ours has none; the spec never asks for one. A "city advisor" line is a Phase 14/15 candidate (the tutorial spec is Phase 15), so it was not built. |
| Failure and recovery | Career "voted out" exists; campaign failure not observed on the free story | "Out of time" with the sentence, **Try again** (same stage, purse and clock) and **Leave and keep the city** | equal (the reference's campaign failure is unknown) | Play-tested. |
| Challenge rules | "Challenges" in the menu; contents not opened (Pass-only) | Four challenges, one rule each, enforced in the engine (no loans / tax cap 12 % / a storm every 96 h / a jam goal) | not comparable | — |
| Daily Challenge | Present in the menu, named "Daily Challenge"; rules unknown | UTC date seed (the same city for everyone), a fixed goal list, the local best, the streak, the last six days replayable, a score with the spec's formula | not comparable | Play-tested for the seed and the card; a finished daily was not played to its score screen. |
| Starting a scenario | A ready-built city with a loan and a problem to solve (128×128, −₡2,000) | A new city on the scenario's map with its purse: a stage's goals ask the city to grow, not to rescue | equal in level, deliberately different (owner's approved spec) | Recorded in DECISIONS 2026-11-19: scenarios are their own mode. |
| Mode switching | Campaigns and free play are separate entries | Classic → Sandbox one way from the Budget panel, twice-pressed, refused everywhere else | equal | No undo (spec §11). |
| A stage that can be gamed | Stage 1 of the reference cleared in a few hours at 30 % housing tax — the guide records it as a design risk (A5) | Holds, deadlines, par hours and a bonus star that punishes a too-cheap city; the goal list of a stage is data and was tuned against the 60,000 ◉ purse | **above** | — |
| Robustness | Unknown | Hourly read costs ≤ 0.5 ms, save round trip, junk dropped, an unknown scenario id falls back to Classic with a notice, empty console in every play session, 59 new unit cases and 3 browser cases | **above** (measured; the reference's behaviour is not observable here) | — |

**Summary: 9 rows equal or above, 1 below (the Casual advisor voice, outside the approved spec), 2 not
comparable** (challenges and the daily: the reference's contents are Pass-only and were never opened).
No **below** row is inside the Phase 12 spec, so nothing in this review changes the build. The two open points
for the owner are the advisor voice (Phase 14/15) and the total game days on a scenario card.
