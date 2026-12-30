# Builder teams

Status: approved by the owner's prompt of 2026-12-29, numbers marked PROPOSED to confirm · Steps 1 to 3 built 2026-12-29, unreviewed · Related: [services](services.md),
[buildings](buildings.md), [utility-wear](utility-wear.md), [game-modes](game-modes.md)

Design: `docs/plans/builder-teams.md` (owner, 2026-12-28). Numbers: `src/data/builders.json`. Code: `src/engine/builders.ts`, `buildersState.ts`,
`src/ui/BuildersPanel.tsx`, `src/render/sitePins.ts`. Steps 2 (choices) and 3 (pure fun) are described in §22 and §23 when they are built.

## 1. Purpose
The player decides what is built first, and gets to know the people who build it.

## 2. Core functionality
- 5 teams at the start, 1 more at 1,000, 4,000, 10,000 and 25,000 residents (never taken back), 3 more for each builders' yard. 15 at most.
- A team does one job at a time: a building the player places, a plant, an extension, a repair, a ruin built up again. When it is done the next in line begins.
- No team: roads, lines, terrain, decorations, bulldozing, and small green places (tree, field, pocket park, park, town square, playground).
- Zones have private builders: 10 sites at once, 1 more for every 1,000 residents. This is the only limit; the older pace per waiting plot does not count then. Homes being rebuilt for another density have builders of their own and take none of these (owner, 2026-12-29). Few
  jobs or homes wanted, or a low approval, mean fewer of those sites are used.
- Building times as before: plants 1 day, services 2, the rest 0.5 to 2. An extension takes 1 day, a repair 0.25, 0.5 or 1 (worn, poor, broken; PROPOSED).

## 3. Validation
- 10 buildings may wait. The eleventh is refused: "10 buildings already wait for a team."
- A third builders' yard is refused.

## 4. Edge cases
- Below 100 residents (PROPOSED), before the first milestone, helpers from the next town build everything at once, so a new player never gets stuck.
- Repairs, replaced plants and rebuilt ruins go before the line, after the jobs already begun, and are not counted in the 10.
- When a yard closes, its teams finish the job they are on and leave.
- What is repaired or extended goes on working as it was.
- Moving, stretching or undoing a site frees or keeps its team by itself: the list of jobs is read from the city.

## 5. Controls & UI
Left bar: Builders (a hard hat), with the number that waits for a team. **All work is in one list (owner, 2026-12-29):** Working now, Waiting, Stopped. It holds the teams' jobs, zone sites, homes being rebuilt,
empty plots, homes still to be rebuilt, and what stands still with its reason and a button to what helps. Alike things share a row; it works with the teams switched off too (`workList.ts`). A bar shows how far each team and row is; a repaint says how many homes have begun. The panel: who does what and for how long, the line (Move up, Show, Cancel), the free teams, private builders, a button
to the yard, and the setting. The yard is a card of its own under Services.

## 6. Feedback
Before the click: "All teams are busy. It will wait in line." On the map: an hourglass, a fence and a sign over what waits; a hard hat in a ring that fills over what is being built. The zone builders' sites have the same ring and homes that wait to be rebuilt a small hourglass (owner, 2026-12-29);
from further away those of one block share a sign with their number (PROPOSED: 8 and 16 tiles, always above 150).
The building's card says who works there, or its place in line. "Needs you" from 5 waiting (PROPOSED).

## 7. Effects on other systems
Later power, water and services when the line is long. Cancelling what waits gives all the money back; after that the usual half.

## 8. Game balance
Yard: 8,000, 300 a day, from 1,000 residents (PROPOSED), 3 × 2 tiles. REVIEW: how much slower zones grow is measured in `docs/PROGRESS.md`, part 5.

## 9. Game modes
A choice on the new-city screen, on by default. Always off in Sandbox. The panel can switch it later. Campaigns and the Daily Challenge have it on.

## 10. Data & saving
`builders {on, teams [{id, name, built, job}], queue, helped, urgent, milestones}` and `work` on a service or plant. A save without it: teams on, milestones by
population, and every site already begun is finished without a team.

## 11. Undo/redo
Placing, extending, repairing and cancelling are one step each. Moving up in line is not a step.

## 12. Performance
The jobs are read in one pass over the city, with each step of the clock. The signs are drawn again only when a job starts, ends or its ring moves.

## 13. Platforms & inputs
All; the panel fits 375 px.

## 14. Languages & accessibility
Every sign on the map is also a sentence on the building's card and a row in the panel.

## 15. Stability & errors
Junk in a save is dropped. A job whose building is gone frees its team.

## 16. Art & assets
Builders' Yard model, hourglass and hard hat signs, the waiting plot: our own.

## 17. Testing
`builders.test.ts`, `approved-designs.spec.ts`.

## 18. Documentation & sign-off
Owner sign-off ☐.

## 19. Variants
16 team names for 8 personalities; build, extend, repair; first in line or not.

## 20. Lifecycle
Placed → waits → being built → done. Cancelled only while it waits.

## 21. Combinations & conversions
With [utility-wear](utility-wear.md): repair by itself uses the teams too. With [city-needs](city-needs.md): a building that waits counts as "being built".

## 22. Step 2: the choices
Code: `builders.ts`, `BuilderWork.tsx`, `BuildersPanel.tsx`, `landmarkMesh.ts`. Tests: `buildersChoices.test.ts`, `approved-designs.spec.ts`.
- **Names:** up to 24 letters. A name another team has is refused, whatever its capitals. An empty name gives the team's own name back. The personality stays.
- **Stars:** one for every 10 jobs, one for each big project, 3 at most; each saves 10 % of the time.
- **Two teams on one job:** 40 % less time. A free team can be sent from the building's card or the panel, and called back. The better team's stars count.
- **Speed**, on the card of what the player places: fast (30 % less time, 40 % dearer), normal, careful (30 % more time, same price). Open until a quarter of the work is
  done (PROPOSED), undoable, not for ruins built up again or plants replaced. A setting in the panel builds everything carefully unless chosen otherwise.
- **Careful** is worth +1 land value within 3 tiles, at most +3 on any spot (PROPOSED), and such a plant wears out 25 % more slowly.
- **Never less than a third** of the normal time, whatever adds up.
- **"Built by"** on the card: the teams' names as they were that day and the season, "private builders" for zones, nothing for buildings from before there were teams.
- **Big projects:** every landmark. The city needs 8 teams. 3 teams work 10 days, in 4 stages the player can watch: its own walls rise inside a scaffold. They come one by one and
  hold their place; work starts when all three are there. Before it stands it brings no approval, land value, visitors or shop income.
- **Pause** gives the teams back at once and keeps the stage. Going on again means standing in line. Money back in full only while nothing has been done.
- **When it is done:** a star for each team, a plaque beside it and the names on its card. A team that had 3 stars already gets the gold helmet, which changes nothing else.
- In Sandbox, and without teams, a landmark stands at once. Landmarks in older cities simply stand.
- Saved: `speed`, `by`, `byDay` on a building; `left`, `paused` on a landmark; `bonus`, `gold` on a team; `careful`, `day` on the builders.

## 23. Step 3: the pure fun
Code: `src/fun/` (loaded after the game has started), numbers `src/data/fun.json`, texts `src/fun/en.json`. Tests: `src/fun/crew.test.ts`, `approved-designs.spec.ts`.
- **Only for show.** The layer reads the teams and never changes them: the counter runs on through a tea break. Only an outfit is saved.
- **Who is shown:** three workers and a truck at the six sites nearest to the middle of the screen, close to the camera only. The truck drives up, stands at the kerb and leaves.
- **Poke:** click a worker and they wave, drop the hammer or cheer, and say something. The building's card stays closed. With a tool in hand a click builds, as always.
- **Turns of half a minute** (PROPOSED): 12 % a tea break, 8 % an oops, 25 % the crew's own joke, the rest work. A crew says at most one thing every 25 seconds by itself.
- **Tea break:** sandwiches on a beam. Click them and they jump up and work on.
- **Oops:** a door hung too high, or a sign upside down. Somebody scratches their head and puts it right within 12 seconds. It never starts after 70 % of the work, so it is right in time.
- **Eight crews:** songs, a tortoise that walks around the site, a measuring rod, Hal's jokes, pyjamas and head torches at night, a scarf on the scaffold and biscuits, bows, a plan
  held upside down. Each has 3 jokes and 3 closing lines of its own.
- **Outfits:** pink helmet, pirate hat, dinosaur suit, after 5, 15 and 40 finished jobs of all teams (PROPOSED). Chosen in the Builders panel under "Show all teams". A team with the gold
  helmet wears a gold star on the chest instead.
- **Quiet times:** during a fire or disaster everybody only works. With Reduced motion they stand still and only answer a click. No figures while walking or driving.
- Sound: one short squeak on a click, on the effects volume.
