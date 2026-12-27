# Game improvement plan — from a real playthrough (2026-12-27)

Played by Claude Opus 5.6 while the owner watched. **Green Valley, 256 × 256, Classic, Casual, American Hometown.**
Goal: 10,000 people. **Reached 11,075 on Day 102**, with 133,548 coins and 750 buildings on Day 104.

How it was played: real panels, real clicks and drags, normal prices and locks. No money was added. Time was skipped with
the developer panel's "skip day", which runs the same daily rules. At 4x without skipping, 102 days is about 51 minutes.

The "Status" column says what is built. "Next" means it is planned, not built.

**After the fixes, in the same city:** 7,980 people became 14,010 in 14 days instead of falling. Income rose from 6,400
to 18,700 coins a day.

## 1. What the playthrough looked like

| Day | People | Coins a day | What a player feels |
| --- | --- | --- | --- |
| 1–8 | 0 → 390 | +61 | Building is quick and fun. Then the money stops. Approval is 32 % though every need is met. |
| 9–15 | 684 | +78 | A second power plant costs 15,000: about 190 days of saving. **A casual player quits here.** |
| 16 | 684 | about +650 | Only raising taxes to 9 % gets the city moving. Nothing in the game suggests it. |
| 17–60 | 1,500 → 3,500 | +2,000 to +5,000 | Good growth, but homes keep emptying for reasons that are hard to find. |
| 61–102 | 3,800 → 11,075 | +5,000 to +13,500 | Easy money, no hard choices. Each new district leaks people again. |

## 2. Pain points and what to do

### A. The player gets stuck or lost

| # | Pain point | Cause | Fix | Status |
| --- | --- | --- | --- | --- |
| A1 | **No way to save or leave.** The owner thought the game had neither. | Both exist, but only behind Esc. No button leads there; a phone has no Esc at all. | A Menu button and a Save button always in the top bar | Built |
| A2 | "Home" looks like the way to the main menu, but only moves the camera | Wording | Call it "Centre" | Built |
| A3 | "Save your city first?" right after saving, and it talks about "a new city" when going to the menu | The prompt looks at the undo list, not at whether the save is current | Ask only when something changed; wording for each case | Built |
| A4 | "Continue" on the title opens the list of cities | Same action as Load Game | Open the last played city | Built |
| A5 | The bottom bar is cut off after "Terrain"; Bulldoze is hidden | 16 buttons in one scrolling row | Smaller buttons that fit, wrapping when needed | Built |

### B. The city is hard to see and looks dull

| # | Pain point | Cause | Fix | Status |
| --- | --- | --- | --- | --- |
| B1 | **Every home looks like a charcoal box.** The walls are really cream. | The sun shines from behind the city as seen from the starting camera, with little soft light | Sun on the camera's side, more soft light | Built |
| B2 | **Night is almost black** and comes every 30 seconds at 4x. Building is impossible. | Night light is 0.06 sun and 0.12 sky | A blue moonlit night that still shows the ground | Built |
| B3 | An apartment district is one flat grey slab | Every block has the same height, colour and full lot width | Different heights, wall and roof colours, gaps between towers, roof details | Built |
| B4 | No windows by day | Windows are only drawn as night lights | Real windows on every wall | Built |

### C. The rules work against the player without saying so

| # | Pain point | Cause | Fix | Status |
| --- | --- | --- | --- | --- |
| C1 | **People who leave never come back.** 1,829 of 8,340 places (22 %) stood empty while homes demand said 100 %. | A home fills once, on its move-in day, and never again | Empty places refill day by day while there is demand and the home has its utilities | Built |
| C2 | **One in five people is ill by Day 8.** | A landfill reaches 6 tiles, so 213 of 214 tonnes a day were never collected, and rubbish makes people ill | Garbage trucks drive the streets: a much longer reach, limited by tonnes a day | Built |
| C3 | "Needs a power plant with a road" when the plants are connected but full | The checklist cannot tell "not connected" from "not enough" | Show used and available, and "short by 27 MW" | Built |
| C4 | Approval is 32 % and nothing says why | The reasons are only in a hover tip, with no numbers. Smoke alone cost 14 points. | Click Approval to see each reason, its points and what to do | Built |
| C5 | The first 15 days run out of money | A 300-a-day plant against 400 a day of tax | Casual only: a daily starter grant until the town reaches 1,000 people | Built |
| C6 | A street cannot be made one tile longer: "too short", or "Already a Street here". A 6,500-coin water intake sat one tile from the road. | A 1-tile drag is under the 8 m minimum | Accept a one-tile extension from the end of a street | Built |
| C7 | 2,697 people without work while homes demand says 100 % | Unemployment barely lowers homes demand | Tune the weight, with the 50-year test | Built: only jobs the city cannot fill itself draw newcomers |
| C8 | Nothing says medium homes opened at 500 people | Only the seven stages are announced | "Now open: townhouses" message with a button | Built |

### D. Messages get in the way

| # | Pain point | Cause | Fix | Status |
| --- | --- | --- | --- | --- |
| D1 | Badge cards never close by themselves and cover the tools | **Bug:** the 5-second timer restarts four times a second | Fix the timer | Built |
| D2 | "Long lines at the doctor's" every single day | No memory of what was said | Say it again only after 10 days | Built |
| D3 | Messages are drawn over the guide card and the headlines | Three things share one corner | Messages keep clear of the guide | Built |
| D4 | The guide stays open on its last, optional step for the whole game | The style step never completes by itself | Fold it away once the town has 500 people | Built |

### F. Found while building one of everything (Day 109 to 142)

Same city, real menus and normal prices. Large buildings were bought as the city earned the money.

| Group | Tried | Built | Not built |
| --- | --- | --- | --- |
| Homes, shops, offices, industry (placed by hand) | 23 | 21 | **Managed wood** and **ore mine**: no tile of Green Valley has forest floor, and none of its rock can take a mine |
| Services and parks | 27 | 27 | None |
| Power, water, sewage, garbage | 17, and a power line | All | None |
| Landmarks | 5 | 3 | Theatre (12,000 people) and stadium (15,000) are still locked |
| Yard items and ground surfaces | 40 | 40 | None |
| Roads | 12, and a roundabout | 10, and the roundabout | Highway and ramp: see F2 |
| Bus | 3 stops, 1 line | All | None |

| # | Pain point | Cause | Fix | Status |
| --- | --- | --- | --- | --- |
| F1 | **The city shrank from 10,870 to 7,980 people in 38 days**, and income from 15,000 to 6,400 a day, with homes demand at 100 % | Same as C1: nobody ever moves back in | C1 | Built (C1) |
| F2 | **Highways locked again** when the city fell under 10,000 people, though the menu still showed them open | **Bug:** an unlock is meant to be permanent. The menu checks that, but placing on the map only checks today's population | Every tool uses the permanent unlock | Built |
| F3 | **10 of 21 hand-placed buildings were abandoned after 21 days**, the 16,200-coin office tower among them | They had no power or water. Nothing said so when placing, and "No utility" reads 0 again once they are abandoned | Say "no power here" or "no water here" before the click | Built |
| F4 | Managed wood and ore mine look buyable but can never be built on this map | The card does not look at the map | Mark the card "Not on this map" | Built: a mine works rock within 6 tiles, and managed wood needs 4 trees within 2 tiles |
| F5 | A recycling centre and an incinerator changed nothing: 0.5 of 222 tonnes collected | Same as C2: their reach is 8 and 10 tiles | C2, for all three garbage buildings | Built (C2) |
| F6 | The Services panel hides more than half of the map | Cards, a status line and a row per building are stacked | Later: a shorter panel | Built: the list of buildings stays shut until asked for |
| F7 | After placing, the spot turns red with "Blocked by" the thing just built | The tool stays armed on the same tile | No red until the pointer moves to another tile | Built |

## 3. Animation and feel

| # | Idea | Why | Status |
| --- | --- | --- | --- |
| E1 | Money and population roll to their new number, with a short green or red glow | The numbers are the reward, and today they just change | Built |
| E2 | Confetti and a pulse when the city reaches a new stage | Reaching 10,000 was a small dark box | Already there |
| E3 | Coins float up from the treasury when a day closes in profit | Makes the daily income felt | Built with E1 |
| E4 | Buttons and panels ease in; the tool bar lifts under the pointer | The interface feels stiff | Already there; tool bar and panels checked |
| E5 | People walking on the pavements near the camera | Streets have cars but no life | Built |
| E6 | A soft ring spreads from a new school, clinic or park to show who it reaches | Teaches coverage without a panel | Built: the glow follows the streets the building really covers |

All of it must stop when "reduced motion" is on.

## 4. Order of work

1. **Built on 2026-12-27:** A1–A5, B1–B4, C1–C5, D1–D4, E1–E4, F1–F5, F7. These are what made the playthrough hard or dull.
2. **Built the same day, second pass:** C6, C7, C8, E5, E6, F6.
3. **After that:** a reason to choose. From 4,000 people money is never a problem again. Ideas: district requests,
   rising service costs, a rival town, a yearly city review.
