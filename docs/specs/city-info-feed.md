# City Info, Advisors, News & Citizen Feed

Status: draft · Phase: 8 · Owner sign-off: ☐ · Related: [map-layers](map-layers.md), [approval](approval.md), [population-demand](population-demand.md), [tutorial](tutorial.md)

## 1. Purpose
The city talks back. A feed of short posts from citizens, City Hall and advisors explains what is happening and what to fix, without heavy panels. Inspectors, graphs and a chronicle give detail when wanted.

## 2. Core functionality
- **Feed:** cards with persona, @handle, in-game time, text, likes, reposts; max 3 visible; unread badge; collapsible.
- **Templates** in `feed-templates.json`: `{id, persona, trigger, severity, cooldownDays, textKeys[], vars[]}`; triggers include first road, first zone, no power/water, ribbon cutting, daily balance, stage change, disaster, deal request, approval drop, neighbour news.
- **Ticker:** one line of rotating headlines.
- **Advisors:** 5 personas (money, safety, health & schools, transport, utilities) with mood (calm/worried/angry) and one-line comments using live numbers; verbosity Chatty / To the point / Quiet; repeats folded.
- **Inspector:** click a building (see [buildings](buildings.md)).
- **Townsfolk panel**, **graphs** (population, money, approval over time), **Chronicle** (year, era, residents by decade, homes by era, old-timers, history log).
- **Quests:** seasonal goals with small rewards.
- Every warning post has a **Show** button that flies the camera there.

## 3. Validation
Not applicable for player input, except: rename city 1–32 chars (`msg.city.nameLong`).

## 4. Edge cases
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
- Given verbosity Quiet, Then only severity 2 posts.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Persona | Topics | Severity range |
| --- | --- | --- |
| Guide (tutorial helper) | tips, first steps | 0 |
| City Hall | daily balance, milestones | 0–1 |
| Utility board | power, water, sewage, garbage | 1–2 |
| Builder | construction, blocked lots | 1 |
| Citizens (many names) | everyday life, gripes | 0–1 |
| Advisors ×5 | domain summaries | 0–2 |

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
1. Persona names: owner to approve the list.
