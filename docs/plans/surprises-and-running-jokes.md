# Surprises and running jokes

> **Hold lifted by the owner's prompt of 2026-12-29. Built as part 11; the spec is `docs/specs/surprises.md`.**

Why: the owner wants moments that make a player say "what?!", and jokes that come back until the player says "oh no, not again".

Three rules: **keep them rare**, **never punish the player**, and **never explain the joke**.

## "Wait, what?!"

- **The wrong delivery** (top three): the player orders a park bench and a giant rubber duck arrives. Keep it as a landmark, or send it
  back.
- **The house that moved:** one morning a small house is across the street. Its owner says: "Better view."
- **The mystery door:** a door appears in a hillside. It opens once a year, and something different comes out each time.
- **Tiny city:** zoom right into one garden and find a perfect mini model of the player's own city.
- **Upside-down day:** once a year the news is printed upside down and nobody mentions it.

## "Oh no, not again..."

- **Gary and the roundabout** (top three): Gary has been driving round it since spring. The news keeps count: "Day 41. Gary waves."
- **The same pothole:** the builders fix it, everyone claps, and it comes back.
- **The mayor's rival:** Mr. Pemberton runs against the player every year with worse and worse promises: "Free soup. Hot OR cold."
- **The statue swap:** someone keeps putting a traffic cone on the mayor's statue. The cones get bigger.
- **The pigeon king:** one pigeon steals a sandwich, then a hat, then a whole picnic table.

## The mayor's statue (added by the owner, 2026-12-28)

The citizens put up a statue of the player, as a thank-you they did not ask for. It is funny, and it shows how the city feels:

| Approval | The statue |
|---|---|
| 60 % or more | polished, with flowers at its feet |
| 45 to 59 % | a little dusty |
| below 45 % | a pigeon sits on its head |

**Agreed (owner, 2026-12-28):** it arrives at 2,000 residents, and the lines are 60 % and 45 %. They are the same as in "Low approval slows
growth" (`docs/DECISIONS.md`), so the pigeon also says that growth is slowing. Both must read the same numbers and the same 3-day average.

The traffic cones and the pigeon king both use the statue.

## The big one (top three)

After months of small hints all the jokes meet. Gary finally leaves the roundabout, straight into Mr. Pemberton's soup stand, while the
pigeon king wears the traffic cone. It happens **once in each city**, and is never mentioned in the guide or release notes.

## Needs care

- **It must never look like a fault.** A wrong delivery or a moved house needs a sign that it is on purpose: a note, a face, a news line.
- **The wrong delivery** must not cost money or leave the player without the bench: the bench comes too. Never for a building that matters.
- **The house that moved** needs an empty plot with a road and supplies, must not touch zones or other buildings, and must work with undo.
- **Gary** needs a roundabout. If it is removed he looks for another, or parks and waits. His car is for show and never causes a jam.
- **The mayor's rival** is only a joke: the player cannot lose the city to him.
- **The mayor's statue** is free and needs a small open place by a road. The player can move it or take it away, and the jokes that use it
  then wait. It is only for show: no land value, no approval. It is not the Founders' Monument, which is a landmark already in the game.
- **The statue** must not show a real person or ask what the player looks like: a plain figure with a hat and a plan is enough. A cone and
  the pigeon can be there at the same time, so decide how they stack.
- **The pothole** is for show: it does not slow traffic or cost money. Roads are not planned to wear out.
- **Upside-down day** must keep real warnings the right way up, and stay readable for screen readers.
- **Tiny city** has to pass the speed targets, so it is a simple picture of the city and not a second city.
- **The big one** needs a roundabout and the other jokes to have been seen. Decide what happens in a city without them.
- A switch turns all of it off. Nothing during a fire or disaster. How far each joke has come is saved with the city.
- All names, lines and models are our own.
