# Builder teams

> **Hold lifted by the owner's prompt of 2026-12-29. Being built: `docs/specs/builder-teams.md`.** (It was on hold from 2026-12-28.)
> The answers below are agreed for planning. They are not a go-ahead to write code, and the plan is still being brainstormed.

## The idea (owner)

The player starts with a number of builders. Every building takes time and shows a counter while it goes up. With no builder free, a
building waits for one. New buildings and upgrades need a builder; bulldozing does not.

## Two groups

- **The player's teams** build what the player places: services, utilities, landmarks, and homes or shops placed by hand. They also do
  upgrades the player chooses, and big repairs.
- **Private builders** handle zones, and homes that level up by themselves. They grow with the city.
- **No team needed:** roads, trees, small decorations, bulldozing.

## Agreed for planning (owner, 2026-12-28)

- **5 teams** at the start.
- **A setting when starting a city**, on by default, always off in Sandbox.
- **It comes after the message work**, because "waiting for builders" must be easy to see.

## Starting numbers (all in the data files, easy to change)

| What | Number |
|---|---|
| Teams at the start | 5 |
| More teams | +1 at each of 4 city milestones |
| Builders' yard | +3 teams, 8,000 to build, 300 a day, at most 2 |
| Most teams | 15 |
| Building times | as today: utilities 1 day, services 2 days, zoned buildings 0.5 to 2 days |
| Private builders | 10 sites at once, +1 for every 1,000 residents |

A service takes about 4 real minutes at 1x and 1 minute at 4x.

## When every team is busy

- The building waits in line, up to 10. The player can move it up, or cancel it for a full refund. It is paid for when placed.
- Emergency repairs go first, after the job a team is already doing.

## Fun parts chosen

- **Names:** each team has a name the player can change.
- **Stars:** one for every 10 buildings, up to 3. Each makes the team 10 % faster.
- **Two teams on one job:** 40 % less time, not half.
- **Big projects** (added by the owner, 2026-12-28): a landmark needs several teams for many days and goes up in stages the player can
  watch. It gives a large city something to work towards; past about 7,000 residents that was missing.
- **Build speed, a choice for each building** (added by the owner, 2026-12-28): fast, normal or careful.
- **"Built by"** (added by the owner, 2026-12-28): a building's card says who built it and when, "Built by the Early Birds, spring 1950".
- **Careful buildings look a bit nicer and raise land value slightly** (agreed 2026-12-28), so the choice is worth something for every
  building. Utilities also wear out more slowly.
- **Big projects need a city with at least 8 teams** (agreed 2026-12-28), and the player can pause the work at any time.
- **A plaque** (agreed 2026-12-28): when a big project is finished, every team that worked on it gets a star, and their names go on a
  small plaque beside it.
- **A gold helmet** (agreed 2026-12-28) for a team that already has 3 stars when it finishes a big project. Its workers wear it. It is
  only for looks and does not make the team faster.
- **Never less than a third of the normal time** (agreed 2026-12-28), however stars, two teams and fast add up.

### Starting numbers for these (agreed 2026-12-28, to be tuned after a play-test)

| What | Number |
|---|---|
| Big project | 3 teams for 10 days, in 4 stages |
| Fast | 30 % less time, 40 % dearer |
| Normal | as in the table above |
| Careful | 30 % more time, same price, +1 land value close by; utilities also wear out 25 % more slowly |

## Animations

A truck arrives, small workers build, a ring counts down, and they wave when it is done. Waiting plots get a fence and a sign. Only
sites near the camera show workers.

## Pure fun (chosen by the owner, 2026-12-28)

None of this changes how fast or how well a team builds, and the player never has to do any of it.

- **Poke a builder:** click one and they wave, drop a hammer or shout something funny.
- **Tea break:** now and then a team sits on a beam with sandwiches. Click them and they jump up, embarrassed, and rush back to work.
- **Oops moments:** a door on the second floor, or a sign hung upside down. They notice, scratch their heads and put it right.
- **Team personalities:**
  - The Early Birds start singing at sunrise.
  - Slow & Steady bring a tortoise to every site.
  - The Perfectionists measure everything three times, then once more.
  - Hal's Crew: Hal tells a terrible joke at every opening.
  - The Night Owls yawn all day and wake up at sunset, wearing head torches and pyjamas.
  - The Grandmas knit scarves for the scaffolding and hand out biscuits to anyone who walks past.
  - The Drama Club act out every job: a dropped nail is a tragedy, a finished wall gets a bow.
  - The New Kids hold the plan upside down, and are amazed every time a building stays up.
- **Dress them up:** pirate hats, dinosaur suits, pink helmets. Finishing buildings unlocks them.
- **Outfit and gold helmet** (agreed 2026-12-28): the outfit shows, and a team that earned the gold helmet wears a gold star on the chest
  instead. Without an outfit it wears the gold helmet.
- **These 8 personalities are all chosen** (owner, 2026-12-28), so with 15 teams each one appears about twice.

## Needs care

- **Fun is only for show.** The counter keeps running through a tea break or an oops, and an oops is always put right before the building
  is finished. It must never look like a fault in the game, so the builders react to it where the player can see.
- A renamed team keeps its personality. Two teams with the same one must not get the same name.
- Slow & Steady is only a name: it builds as fast as the others. The same goes for the New Kids and the Night Owls.
- A click on a builder must not open the building's card, and does nothing while a build tool is in hand.
- Keep them rare enough to stay funny, with several lines for each. Jokes are our own writing. They follow the sound and Reduced motion
  settings, and stop during a fire or disaster.
- A new player's first steps must never get stuck waiting.
- Old cities load without stopping work already begun.
- It has to pass the 50,000-resident speed targets.
- Private builders replace or join the present zone pace (`buildings.json`, `startPace`): never both limits by accident.
- The slower growth is a rough estimate, not measured.
- **Careful land value must not add up without end.** Many careful buildings side by side need a limit, like parks have.
- **A paused big project** gives its teams back at once and keeps the stage it reached. Repairs still go first.
- **The plaque keeps the names as they were**, even if a team is renamed later.
- **"Built by" for zoned buildings** names the private builders. Buildings in old cities have no builder, so their card leaves the line out.

## Suggested order, when the owner lifts the hold

1. Teams, waiting in line, the counter, private builders and the Builders' yard.
2. Names, stars, two teams on one job, build speed, "Built by", big projects, the plaque and the gold helmet.
3. The pure fun part. Poking and tea breaks could come earlier, because they are small.

It still needs a full spec (`docs/standards/FEATURE_STANDARD.md`) approved by the owner before any code.

## Ideas for a later version, not chosen

Specialist teams; snow slows building; surprise finds while digging; opening day for a big building; follow a team; a yearly board of the
busiest teams; lending a team to a neighbour town; storm damage with many small repairs; apprentices from the high school.

More fun for later: a finishing dance for each team, cheering them on, painting the truck, the one who only points, and visits from the
cat and the goat ([cat-and-goat.md](cat-and-goat.md)).

Suggested to leave out: rest days, because they could become a chore.
