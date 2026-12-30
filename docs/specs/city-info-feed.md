# City Info, Advisors, News & Citizen Feed

Status: approved · Phase: 8 · Owner sign-off: ☑ 2026-11-18 · Related: [map-layers](map-layers.md), [approval](approval.md), [population-demand](population-demand.md), [tutorial](tutorial.md)

## 1. Purpose
The city talks back. A feed of short posts from citizens, City Hall and advisors explains what is happening and what to fix, without heavy panels. Inspectors, graphs and a chronicle give detail when wanted.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** a lasting problem is a headline only while it is true and shows this hour's number; other news leaves the strip after 12 game hours. One line per kind of news. Messages run on real seconds and stop while paused or under the mouse. One column, never over a panel. Serious warnings stay until fixed or closed. The list has "Needs you now", "News" and "Fixed today" (`messages.json`).
**Added 2026-12-28 (group 7):** the panel is called "City talk" and also has "People are saying": 24 residents with drawn faces say what is true for their home, in real seconds (`residents.json`). News that comes by itself waits in line, five at most; the same problem in several places is one message whose Show button steps through them; small news goes to the list only. Red number: open problems. Blue number: unread news. On Quiet, residents only complain, and rarely.
**Changed 2026-12-29:** news about one building or road shows on that place: a sign, then short words ([building-signs](building-signs.md)). Only news about the whole city stays in the message column. For a place, the sign stays until fixed and the words close by themselves. "Needs you now" still lists everything; its Show opens the words on the spot.
- **Feed:** cards with persona, @handle, in-game time, text, likes, reposts; max 3 visible; unread badge; collapsible.
- **Templates** in `feed-templates.json`: `{id, persona, trigger, severity, cooldownDays, textKeys[], vars[]}`; triggers include first road, first zone, no power/water, ribbon cutting, daily balance, stage change, disaster, deal request, approval drop, neighbour news.
- **Ticker:** one line of rotating headlines.
- **Advisors:** 5 personas (money, safety, health & schools, transport, utilities) with mood (calm/worried/angry) and one-line comments using live numbers; verbosity Chatty / To the point / Quiet; repeats folded.
  - The five are **Money, Safety, Health & schools, Transport, Utilities** (owner, 2026-11-18). Five, not four: transport and utilities stay separate advisors even though both touch growth.
- **Inspector:** click a building (see [buildings](buildings.md)).
- **Townsfolk panel**, **graphs** (population, money, approval over time), **Chronicle** (year, era, residents by decade, homes by era, old-timers, history log).
  - **Source of the graphs (owner, 2026-11-18):** population and money come from `budget.economy.history[]` as it is saved today. **Approval is added to the same day record** (`DayRecord.approval`, written once per close in `src/engine/budget.ts`). Approval itself stays derived; the record only stores the day's closing value so the graph has a history. **No save version change:** the field is optional, so an older city's existing history entries simply have no approval point and the approval graph starts at the first day played after this phase.
- **Quests:** seasonal goals with small rewards.
- Every warning post has a **Show** button that flies the camera there.

## 3. Validation
Not applicable for player input, except: rename city 1–32 chars (`msg.city.nameLong`).

## 4. Edge cases
**Approved 2026-12-28, not built yet:** real-time reading times, a queue, warnings that stay until fixed, small news kept in the list, and one panel sorted into problems, residents and fixed today. Rules: `docs/DECISIONS.md`, "Messages a player can keep up with" and its addition "City talk".

Many events at once: dedupe by trigger, cooldowns, priority by severity. Feed during pause: posts queue and show on resume.

## 5. Controls & UI
Left icon column: feed, advisors, region, quests, notifications; click population for Townsfolk; Chronicle button.

## 6. Feedback
Cards slide in (200 ms); like counters tick; soft notification sound for severity 2.

## 7. Effects on other systems
Reads all systems; no effect on simulation.

## 8. Game balance
Not applicable - informational.

## 9. Game modes
Scenarios add story posts; Sandbox hides money posts.

## 10. Data & saving
Last 100 posts and quest progress saved.

**Approval in the day record (owner, 2026-11-18):** `DayRecord` gains an optional `approval` number, written with the rest of the day's record. It is a stored copy of a derived value, not a new system: nothing reads it for simulation, only the approval graph and the chronicle do. Because it is optional, **the save version does not change** and older histories load as they are.

## 11. Undo/redo
Not applicable - informational.

## 12. Performance
Max 3 DOM cards; history virtualised.

## 13. Platforms & inputs
All; touch swipe to dismiss.

## 14. Languages & accessibility
All text from i18n with variables; screen-reader live region for severity 2 posts; our own wording (no copied text).

## 15. Stability & errors
Missing template key → skip post, log.

## 16. Art & assets
Persona avatars (original), icons.

## 17. Testing
- Per trigger (variants), Given the event, Then the right persona posts once within cooldown.
- Given 10 events in a minute, Then max 3 visible, rest queued.
- Given Show, Then camera flies to the target.
- Per advisor mood thresholds, Then mood changes.
- Given verbosity Quiet, Then only severity 2 posts, and residents only complain.

## 18. Documentation & sign-off
Status **approved** 2026-11-18. Owner sign-off ☑ 2026-11-18.

Approved with three owner answers recorded in `docs/DECISIONS.md` (2026-11-18 — feed spec approved): approval is added to the day record with no save change; the five advisors stay five (money, safety, health & schools, transport, utilities); the persona names and handles are written by the builder in `src/data/personas.json` and the owner may rename any of them.

## 19. Variants

| Persona | Topics | Severity range |
| --- | --- | --- |
| Guide (tutorial helper) | tips, first steps | 0 |
| City Hall | daily balance, milestones | 0–1 |
| Utility board | power, water, sewage, garbage | 1–2 |
| Builder | construction, blocked lots | 1 |
| Citizens (many names) | everyday life, gripes | 0–1 |
| Advisors ×5 | domain summaries | 0–2 |

**Names and handles (owner, 2026-11-18):** written by the builder in `src/data/personas.json`; the owner may rename any of them later without a code change. First set:

| Id | Name | Handle | Role |
| --- | --- | --- | --- |
| `guide` | June Pell | @junepell | Guide |
| `cityhall` | City Hall | @cityhall | City Hall |
| `utilityboard` | Water & Power Board | @wpb | Utility board |
| `builder` | Hal Brennan | @halbrennan | Builder |
| `citizen_dot` | Dot Marlow | @dotmarlow | Citizen |
| `citizen_ray` | Ray Okonkwo | @rayokonkwo | Citizen |
| `citizen_tess` | Tess Oyelaran | @tessoyelaran | Citizen |
| `advisor_money` | Marta Finch | @martafinch | City Treasurer |
| `advisor_safety` | Chief Ray Alvarez | @chiefalvarez | Police chief |
| `advisor_health` | Dr. Imani Rhodes | @drrhodes | Health & schools |
| `advisor_transport` | Owen Brady | @owenbrady | Transport |
| `advisor_utilities` | Nadia Osei | @nadiaosei | Utilities |

## 20. Lifecycle
Post: Queued → Shown → Read → Archived. Quest: Offered → Active → Done/Expired.

| From | To | Condition |
| --- | --- | --- |
| Queued | Shown | slot free |
| Shown | Archived | 20 s or dismissed |

## 21. Combinations & conversions
Repeated posts fold into "×N".

## Out of scope
Real social media sharing.

## Open questions
1. ~~Persona names: owner to approve the list.~~ **Closed 2026-11-18:** the builder writes them in `src/data/personas.json`; the owner may rename any later.
