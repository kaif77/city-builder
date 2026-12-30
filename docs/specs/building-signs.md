# Building signs and bubbles

Status: approved 2026-12-29, **built 2026-12-29 (unreviewed)** · Phase: after the approved designs (owner request, 2026-12-29) · Owner sign-off: ☑ 2026-12-29 · Related: [city-info-feed](city-info-feed.md),
[hud-toolbar](hud-toolbar.md), [buildings](buildings.md), [builder-teams](builder-teams.md), [growing-care](growing-care.md), [utility-wear](utility-wear.md), [accessibility](accessibility.md)

The owner asked for notifications on top of the building they are about and chose "Sign first, then words" on 2026-12-29. New numbers are in `src/data/signs.json`. The owner approved every number marked **PROPOSED** on 2026-12-29.

## 1. Purpose
News about a building shows on that building. A small sign stays over the roof while the problem lasts, and a short bubble says what is wrong and offers the fix.
The player no longer has to match a message at the side of the screen with a house somewhere on the map.

## 2. Core functionality

**What exists today:** signs without words for missing power, water, sewage or rubbish pickup, smoke, worn plants, broken roads and building work
(`src/render/supplyPins.ts`, `sitePins.ts`). Words stand in one column at the side (`MessageStack.tsx`, `WarningNotice.tsx`).

1. **Place or city.** A message about a building or a spot of road shows there. A message about the whole city stays at the side. §19 lists each one.
2. **The sign** stays over the roof as long as the problem is true. It goes away by itself when the problem is fixed. The player cannot remove it.
3. **The bubble** opens by itself when a problem is new. It says what is wrong and why, and has a fix button. It closes after 6 real seconds, or 10 for a long text
   (the approved `messages.json → popupSeconds`, `popupLongSeconds`), and leaves the sign.
4. **Read it again:** rest the mouse on the sign, or tap it on a phone.
5. **No doubles.** A problem shown on a building has no box at the side. It is still a row in City talk under "Needs you now", with its Show button.
6. **At most 3 bubbles** open by themselves at once, 1 on a phone (`signs.json → open.most`, `open.mostPhone`). The worst comes first. The others wait their turn, with only their sign showing.
7. **Close buildings with the same problem share** one sign with a number and one bubble: "6 homes have no power." This uses the joining that the signs have today.
8. **One problem sign per building.** The worst problem shows (order in §19). Its bubble ends with "and 2 more", and the building's card lists them all.
   Building-work signs keep their place beside it, as approved on 2026-12-29.
9. **Out of view.** For a serious problem that is off the screen, a small arrow with the same sign stands at the edge of the screen. A click flies there.
   At most 3 arrows, 1 on a phone (**PROPOSED**, `arrows.most`, `arrows.mostPhone`), one for each kind of problem, pointing to the nearest place.
10. **Good news** about a building (a new level, a finished landmark) is a short green bubble with no sign. It stays 4 seconds (**PROPOSED**, `good.seconds`), one at a time,
    at most one every 20 real seconds (**PROPOSED**, `good.gapSeconds`), and only when that building is on the screen. It is always in the news list too.

**What counts as new:** a kind of problem that starts at a building where its sign was not showing in the last game day (**PROPOSED**, `open.againDays` 1).
When a group only grows from 6 to 7 homes, the number changes and no bubble opens.

**This changes approved rules (owner said yes, 2026-12-29):**
- "Serious warnings stay until closed or fixed" (2026-12-28). For a building, the **sign** now stays and the words close after their reading time. City-wide warnings keep the old rule.
- "Small news goes straight to the list" (2026-12-28). A new level and a finished landmark stage also get the green bubble of rule 10.

## 3. Validation

| What is blocked | Rule | What the player sees |
| --- | --- | --- |
| A bubble with no true cause | The cause is read again when the bubble opens. If the problem is gone, it does not open. | Nothing |
| A guess about the cause | If the game does not know why, it says so. | `sign.unknown` = "The cause is not known yet. Open the building to see more." |
| A fix the player cannot use yet | The fix button gives the same reason as the panel it opens. | The panel's own locked text |
| A sign click with a tool in hand | The tool wins: the click builds, and signs and bubbles do not react. | The normal green or red preview |

## 4. Edge cases

| Case | What happens |
| --- | --- |
| Tool in hand | No bubble opens and open ones close, so nothing covers the place where the player builds. Signs and arrows stay visible. Problems that began meanwhile open their bubble when the tool is put down, by rule 6. |
| Fixed while the bubble is open | The bubble and the sign go away together. The row moves to "Fixed today". |
| The building is bulldozed, burns down or is replaced | Its sign and bubble go at once. |
| Undo brings the building back | The sign returns if the problem is true. No bubble, unless the problem is new. |
| Ten problems in one second | Signs at once; bubbles by rule 6. A waiting bubble whose problem is fixed is dropped. |
| The whole city goes dark | One group per block, at most 3 bubbles. The meter at the top still shows the city total. |
| The place moves off the screen while its bubble is open | The bubble closes. The arrow takes over if the problem is serious. |
| The building is at the map edge or under the top bar | The bubble shifts sideways or opens below the sign, so all of it can be read. |
| Two bubbles would overlap | The worse one stays open. The other waits. |
| A panel or the guide covers the spot | The bubble does not open over it. It waits until the spot is free. |
| Game paused, or the mouse is on the bubble | The reading time stands still, as approved. |
| City just loaded | Signs show. No bubble opens for a problem that was already there. |
| Photo mode, Walk, Drive | No signs, bubbles or arrows, as the signs do today. |
| Zoomed far out | Signs join more. A bubble speaks for the group. |
| A disaster | The disaster alert card stays as it is. Burning buildings also get a sign. |
| Esc | Closes an open bubble before it opens the pause menu. |
| Tab hidden | Reading time stands still. |

## 5. Controls & UI

| Input | On a sign | On an arrow |
| --- | --- | --- |
| Rest the mouse 0.2 s (**PROPOSED**, `hover.openSeconds`) | Opens the bubble. It stays while the mouse is on the sign or the bubble, and closes 0.4 s (**PROPOSED**, `hover.closeSeconds`) after it leaves. | Shows the same words |
| Click | As today: one building opens its card, a joined sign flies closer | Flies to the place |
| Tap (phone) | Opens the bubble. A second tap does what a click does. | Flies to the place |

A bubble holds one sentence, the fix button (the texts already in `warn.fix.*`), and ×. × closes the words only; the sign stays.
A bubble that opened by itself never sits under the mouse, so a click meant for the map cannot land on it.

Edge arrows stay clear of the top bar, the left bar, the bottom bar and open panels.

## 6. Feedback
- **Serious:** red edge. **Can wait:** amber edge. **Good:** green edge. Each also has its own icon, so colour is never the only difference.
- The bubble grows out of the sign in 0.2 s and shrinks back into it (**PROPOSED**, `motion.seconds`).
- One soft sound for a new serious problem, at most one every 5 real seconds (**PROPOSED**, `sound.gapSeconds`). None for the rest.

## 7. Effects on other systems
Reads warnings, utilities, wear, fire, health, deathcare, schools, levels, builders and roads. It changes nothing in the city.
- **City talk:** the red number and the rows stay the same. Show flies to the building and opens its bubble.
- **Side messages:** only city-wide ones remain. "2 more" counts only those.
- **"Slow down for a serious warning" setting:** works the same for problems on buildings.
- **Residents' posts, the ticker and advisors:** no change.

## 8. Game balance
Not applicable - information only. No price, reward or rule of the city changes.

## 9. Game modes
The same in Classic, Tough, Scenarios and Sandbox. A mode that switches a problem off (no sickness in Sandbox) has no sign for it.
On the **Quiet** setting only serious bubbles open by themselves, and there are no green ones. Signs always show.

## 10. Data & saving
Nothing new is saved and the save version does not change. Signs are worked out from the city. What has been read is remembered only until the game is closed.

## 11. Undo/redo
Not applicable - reading a bubble changes nothing. A fix made from its button undoes as usual.

## 12. Performance
- Signs keep their few shared pictures and are looked at about 3 times a second, as today.
- Never more than 3 bubbles, 3 arrows and 1 green bubble on the page.
- Bubbles and arrows are placed again only when the camera or a problem moves. A quiet city still rests.
- The city of 50,000 residents must stay within `perf-budgets.json`, also with the whole city dark.
- REVIEW: the first download has about 3 KB left of its 0.80 MB limit (`docs/PROGRESS.md`). Load the bubble part after the start, like `src/fun/`.

## 13. Platforms & inputs
Mouse, touch and keyboard, in every supported browser. At 375 px: one bubble, at most the screen width less 16 px, with buttons at least 44 px high. A finger that drags the map never opens a bubble.

## 14. Languages & accessibility
- Every text is an i18n key, in English only until the MVP is built.
- A new serious bubble is read out once by a screen reader.
- Keyboard: City talk lists every problem with Show, which opens the bubble and puts the focus in it. Esc gives the focus back.
- Signs, bubbles and arrows follow the UI scale and the colour-blind modes. With Reduced motion they appear without moving.

## 15. Stability & errors
- A sign whose building no longer exists is dropped.
- A missing text shows no bubble and writes one line to the error log. The sign still shows and opens the card.
- If the bubble part fails to load, place messages go back to the side, so no warning is ever lost.

## 16. Art & assets
New icons, drawn by us in code in the style of the present ones: fire, empty house, falling arrow, illness, resting place, full school, full cemetery, wrong zone and busy road.
They are recorded in `docs/ASSETS.md`. They are flat pictures, so no levels of detail are needed.

## 17. Testing
Each line needs an automatic test. Those marked (B) are also played in the browser at 1440 and 375 px.

**Rules**
- Given a home that loses power, when the hour passes, then a sign stands over it, one bubble opens, and nothing shows at the side. (B)
- Given an open bubble, when its 6 or 10 seconds pass, then it closes and the sign stays. The same at 1x and 4x.
- Given a pause or the mouse on the bubble, then its time stands still.
- Given a sign, when the mouse rests on it, then the bubble opens, and the mouse can reach the fix button. (B)
- Given a phone, when a sign is tapped, then the bubble opens; a second tap opens the card. (B)
- Given 5 problems in different places, then 3 bubbles open, worst first, and the rest follow. On a phone 1.
- Given 6 dark homes close together, then one sign says 6 and one bubble speaks for all.
- Given a group that grows from 6 to 7, then no new bubble opens.
- Given a building with 3 problems, then the worst shows and the bubble says "and 2 more".
- Given a problem off the screen, then an arrow shows, and a click flies there. An "it can wait" problem has no arrow. (B)
- Given a new level on the screen, then a green bubble shows and leaves no sign. Off the screen: only the list.
- Given a city-wide warning, then it stands at the side as before and stays until closed or fixed. (B)

**Validation and edge cases**
- Given a problem fixed before its turn, then its bubble never opens.
- Given an unknown cause, then the bubble says so.
- Given a tool in hand, then no bubble opens, the green or red preview works under a sign, and the bubble opens after the tool is put down. (B)
- Given an open panel or the guide, then no bubble covers it. (B)
- Given bulldoze, undo and redo, then the sign goes and returns.
- Given a loaded city with old problems, then signs show and no bubble opens. (B)
- Given Photo mode, Walk or Drive, then none of it shows.
- Given Quiet, then only serious bubbles open by themselves.
- Given a failed load of the bubble part, then the message shows at the side.

**Variants and changes of state**
- One test for each row of §19: right place, right words, right button, and gone when fixed.
- One test for each row of §20.
- Speed: 50,000 residents with no power stays within the limits.

## 18. Documentation & sign-off
Status **approved** 2026-12-29. Owner sign-off ☑ 2026-12-29: "Approve all four". Way of showing chosen by the owner on 2026-12-29: sign first, then words.
When built: update `city-info-feed.md` §2, `hud-toolbar.md` and `docs/DECISIONS.md`.

## 19. Variants

**On the building or road**, worst first. This order also picks the sign when a building has several problems.

| # | Problem | Sign today? | Level | Fix button |
| --- | --- | --- | --- | --- |
| 1 | On fire | No | Serious | None: engines go by themselves |
| 2 | Plant broken down | Yes | Serious | Repair |
| 3 | Plant without a road, or a broken road that cuts buildings off | Yes | Serious | Draw a road |
| 4 | No power | Yes | Serious | Add power |
| 5 | No water | Yes | Serious | Add water |
| 6 | No sewage | Yes | Serious | Add treatment |
| 7 | People leave: ill for a week and no clinic had room | No | Serious | Build a clinic |
| 8 | Somebody waits to be laid to rest | No | Serious | Open deathcare |
| 9 | Wrong zone: will be left empty | No | Serious | Open zones |
| 10 | Going downhill | No | Serious | Open the card |
| 11 | Cemetery full | No | Serious | See the choices |
| 12 | Rebuilding stopped | Hourglass only | Serious; can wait if the player paused it | See what to do |
| 13 | Road nearly full or full | No | Serious | Traffic layer |
| 14 | Abandoned | No | Can wait | Open the card |
| 15 | No rubbish pickup | Yes | Can wait | Add a landfill |
| 16 | Plant in poor condition | Yes | Can wait | Repair |
| 17 | School full, cemetery nearly full | No | Can wait | See the choices |
| 18 | Road that will fill up soon | No | Can wait | Traffic layer |
| 19 | Smoke at home | Yes | Can wait | Open the card |
| 20 | Tall building far from a fire station | No | Can wait | Add a fire station |
| 21 | Plant a little worn | Yes, small | A hint: never opens by itself | Repair |
| 22 | Building work: ring, hourglass | Yes | Work: never opens by itself; the bubble says who works there or why it waits | Open Builders |

**Good news on the building:** a new level; a landmark, or one of its stages, finished.

**Stays at the side:** money, loans and credit rating, an approval drop, weather and power for the coming days, a utility nearly full, too few rubbish trucks, slow growth,
things people ask for (City needs), city decisions, the long line for builders, a new builder team, badges, new city stages, disaster alerts, the cat, the goat and the surprises,
and every answer to the player's own click ("Detached house placed", "This road was not built").

## 20. Lifecycle

```
No problem → Waiting for its turn → Bubble open → Sign only → Gone
                                        ↑______________|  (hover, tap, Show)
```

| From | To | When | What blocks it |
| --- | --- | --- | --- |
| No problem | Waiting | The problem starts. The sign shows at once. | - |
| Waiting | Bubble open | There is room, by rule 6 | Tool in hand, a panel over the spot, off the screen, Quiet (unless serious) |
| Waiting | Sign only | The player reads it by hover or tap first | - |
| Bubble open | Sign only | Time is up, ×, Esc, tool picked up, or the place leaves the screen | Pause, or the mouse on the bubble, holds the time |
| Sign only | Bubble open | Hover, tap, or Show in City talk | Tool in hand |
| Any | Gone | Fixed, or the building is gone | - |
| Gone | Waiting | The problem comes back after more than one game day | Sooner than that: sign only |

People, money and vehicles are never touched.

## 21. Combinations & conversions
- **Same problem close together:** one sign with a number. The bubble names the number; its fix button works for all where the panel does.
- **Different problems on one building:** the worst shows. When it is fixed, the next takes its place, with a bubble only if that one has not been read.
- **Different problems close together:** signs side by side, never joined.
- **A problem that gets worse** (poor plant to broken, road filling up to full): the sign changes and the bubble opens again.
- **A cause and what follows from it:** a broken plant opens its bubble first. The dark homes show signs, and their bubble follows in turn.

## Out of scope
- A switch to put all messages back at the side.
- Choosing which kinds of signs to see.
- Signs in Walk and Drive.
- New kinds of problems. This only changes where the present ones are shown, and adds words to signs that have none.

## Open questions
**All closed 2026-12-29:** the owner approved all four recommendations.

1. **May the words of a serious building problem close by themselves after 6 to 10 seconds, while the sign stays?** Recommended: yes. Otherwise three bubbles would always cover the town. It changes the rule of 2026-12-28.
2. **No bubbles while a tool is in hand?** Recommended: yes, signs and arrows only. The other choice is to let fire alone through.
3. **Green bubbles for good news?** Recommended: yes, at most one every 20 seconds. The other choice is to keep good news in the list only.
4. **The PROPOSED numbers:** 3 arrows (1 on a phone), a good bubble 4 s and every 20 s, hover 0.2 s and 0.4 s, no repeat within 1 game day, movement 0.2 s, sound at most every 5 s. Recommended: all as written.
