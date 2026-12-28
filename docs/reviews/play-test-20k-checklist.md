# Test checklist: fixes from the 20,000-resident play-test

Use this **after** the fixes are done. Nothing here is fixed yet (written 2026-12-28).
The numbers in brackets are the findings in `play-test-20k-2026-12-28.md`.
Tick a box if you see what is described. If not, write what happened next to it.

You need two cities:
- **New city:** Green Valley, Classic, default settings.
- **Big city:** a copy of "Valley Twenty". Load it and save it under a new name first.

## A. New city, first 10 minutes

- [ ] The clock waits until you do something. (1)
- [ ] Advisors do not complain about spending before you build. (2)
- [ ] "Show me" on guide step 1 shows you what to do. (3)
- [ ] Hiding the guide asks first, or tells you how to get it back. (4)
- [ ] The guide no longer tells you to put the power plant near homes. (17)
- [ ] You can see which way the wind blows. (18)
- [ ] Press ? in Zones and Utilities. The help is correct and explains how power and water travel. (7, 8)
- [ ] Hold a power plant over the map before clicking. You see how far it reaches and where its smoke will go. (9, 67)
- [ ] Press P. The game pauses and you can still look around and build. (19)
- [ ] Medium and High density clearly look locked before 500 people. (26)
- [ ] Zone a box slightly too deep. The part that is allowed gets zoned. (24)
- [ ] At 100 people, the Village card is centred and the headline uses your city's name. (22, 23)

## Clicking buildings (do this first)

- [ ] With no tool in hand, click a school, clinic, police station, fire station, cemetery and park. Each opens a card about that building. (132)
- [ ] Click a home, then a clinic, then a power plant. The card changes each time and only one is open. Click empty ground and it closes. (132)
- [ ] Click a landmark, a bus stop and a decoration. Each says what it is. (132)
- [ ] Pick a build tool and click a clinic. No card opens. (132)

## B. Tools and accidental spending

Do this with Roads, Zones, Utilities, Services and Bulldoze.

- [ ] Pick something, close the panel with X, then click and drag the map. Nothing is built or removed, and the money does not change. (84, 90)
- [ ] With Bulldoze, drag a box over several buildings. You get one clear question, then they all go. (25, 102)
- [ ] Bulldoze a small building beside a street. The street stays. (112)
- [ ] De-zone an area with working factories. Before you click, the game says they will be abandoned after 7 days. (101)
- [ ] Zone shops over existing homes. Before you click, the game says the homes will be abandoned after 7 days. (56)
- [ ] Zone High density over a street of Low homes. Before you click, you see how many homes will be rebuilt and how many people will move out. (125)
- [ ] Run a few days. The homes are rebuilt a few at a time, for free, and none is abandoned. (125)
- [ ] Paint the old density back halfway. Homes that have not started stay as they are. (125)

## C. Panels and messages

- [ ] Click through every tab in Utilities, Services, Budget and Layers. The tabs stay in the same place. (5, 13, 43, 61)
- [ ] Collapse Roads, close it, open it again. It is still collapsed. (6)
- [ ] Zones and Utilities can be collapsed too. (10, 32)
- [ ] The Zones buttons do not move when the density or hint changes. (27, 57)
- [ ] The Transport panel's buttons do not move while you make a line. (54)
- [ ] Messages do not cover an open panel or block a road drag. (34, 44, 69, 106)
- [ ] You can find and open an old message again after it fades. (117)
- [ ] Play a busy city at 4x. You can read each message before it goes, and a new one does not wipe out the old one. (126)
- [ ] Several buildings with the same problem give one message, not many. (126)
- [ ] A serious warning stays until you close it or fix the problem. (126)
- [ ] The City talk button shows how many problems are open. Inside, the worst one is first and has a Show button. (126)
- [ ] Fix a problem. It turns green, says "Resolved" and moves to "Fixed today". Only closing the warning does not count as a fix. (126)
- [ ] Residents' posts have drawn faces, match what is really happening, and do not come too fast. (126)
- [ ] Centre keeps your zoom. (30)
- [ ] Dragging from a panel does not turn the text blue. (11)
- [ ] The "Turn this city into Sandbox" button is hard to press by accident. Do not press it. (13)

## D. Water, power and roads

- [ ] Build a water intake or dam one tile from a road. It joins the road, or a pin and a checklist line say it is not connected. (45, 49, 75)
- [ ] Connect it while paused. The warning goes away at once. (50)
- [ ] Run short of water, then build an intake. The checklist says one is already being built. (36)
- [ ] The allowed river tiles are shown while you place an outfall or waterworks. (39, 63)
- [ ] End a road one tile before another road. It joins, or you are told. (96)
- [ ] Draw a road very close to a junction. The message shows a real number, not {n}. (79)
- [ ] A finished dam can be seen clearly. (76, 121)
- [ ] When snow comes, you are warned that power use goes up. (120)

## E. Offices, schools and demand

- [ ] Zone offices with no high school. The game gives the real reason why offices are not growing, and what to do. (82, 123)
- [ ] Build a high school near homes and let it finish. The Offices bar rises and office buildings appear, or the game says how many days are left. (82, 123)
- [ ] Keep playing for 10 more days. The Offices bar does not drop back to 0% for no stated reason. (82, 123)
- [ ] The Education panel shows each type of school separately. (51)
- [ ] Click each demand bar. It says why it is high or low. (65)
- [ ] Watch the Homes bar for two days. It does not jump from 100% to 20% and back. (35, 111)

## F. Big city: people, smoke and approval

- [ ] Health, Police, Education, Parks and Deathcare all use the same number of people, and it makes sense next to the population. (37, 89, 91, 110, 118)
- [ ] Approval explains who is counted. (86)
- [ ] The Approval card has a "Raise your approval" list. Each tip names the place, the cost and a small, medium or large gain, and opens the right tool without building anything. (130, 131)
- [ ] A tip offers two or three ways to fix the problem where the game has them, each with a good and a bad side. (131)
- [ ] The game warns you some days before a problem, such as a road filling up. If you act early, it does not happen. (131)
- [ ] Do the first thing on the list. After a few days approval rises, and the size fits what the tip said. (130)
- [ ] Click a home. You see how its people feel and why. (87)
- [ ] Build a hospital near ill homes. Over a few days the number of ill people and the Illness cost go down. (124)
- [ ] The Health layer names the main cause of illness. (124)
- [ ] Open Air pollution. The legend has colours and the affected homes are marked, also between tall buildings. (20, 99)
- [ ] It names the plants that make the most smoke. (40, 67)
- [ ] Remove a smoky plant. The game says the air is clearing and about how long it takes. (83, 108, 114)
- [ ] Open Traffic by day and by night. The streets are coloured and the legend matches. (41)
- [ ] You are warned before a main road jams. (93)

## G. Headlines and texts

Watch the headline strip for two game days.

- [ ] Fix a shortage. Its headline stops. (16, 64, 122)
- [ ] Money headlines match what the treasury really did. (116)
- [ ] When approval falls, the headline names the true reason. (95)
- [ ] The commute in the headline matches the Traffic layer. (42)
- [ ] There is no "1 place have" or similar wording. (88)
- [ ] Every policy and decree says what it does and for how long. (48, 85)
- [ ] There are no developer notes in Townsfolk or Policies. (21, 47)

## H. Buses

- [ ] Stops are easy to see when zoomed out. (53)
- [ ] While making a line, the chosen stops are numbered or marked, and a missed click tells you. (53, 103)

## I. Looks

- [ ] You can still build at night. (14)
- [ ] Wet roads keep their markings. (68)
- [ ] There is no jagged water or black corner when zoomed right out. (12)
- [ ] Large plants look like factories, not cottages. (105)
- [ ] Clinic, medical centre, fire house and school cards have different pictures. (52)

## J. Balance (depends on your answers to the questions)

- [ ] The City bond works the way you chose: how much it lends, how long you pay, and only one at a time. (66, 70)
- [ ] Taxes feel like a real choice. (115)
- [ ] A home in a good area shows a higher tax on its card, and the Budget shows the total. Approval does not fall because of it. (127)
- [ ] A Low home holds 5 people at level 1. When it goes up a level, the card says what was added. (128)
- [ ] Homes away from water can reach the level you chose. (129)
- [ ] Play past 10,000 residents. You still have to choose between things you want, not only top up water and power. (131)
- [ ] High-rises fill at a pace you can follow, or you can pause growth. (81, 92)
- [ ] Parks inside blocks work the way you chose. (72)

## K. These must still be good

- [ ] The arc road preview shows length, price and slope. (73)
- [ ] The road preview says "Not linked to the city yet". (80)
- [ ] The Traffic layer shows the jammed road and says what to do. (94, 97)
- [ ] One drag can change a whole block's zone. (107)
- [ ] Your older saved cities open and play normally.

## Your notes

| Step | What happened | Screenshot |
|---|---|---|
| | | |
