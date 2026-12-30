# The city cat and the runaway goat

> **Hold lifted by the owner's prompt of 2026-12-29. Built as part 10; the spec is `docs/specs/cat-and-goat.md`.**

Why: the owner asked for things that are simply fun. The rule for both: **they never punish the player.**

## Agreed for planning (owner, 2026-12-28)

- The player names the cat. The goat is always called Biscuit.
- The cat is easy to find at first, with hints, and gets harder later.
- The cat is built first, the goat second.
- **Real time, not game days:** the cat stays in one place for about 5 real minutes, the goat is out for about 3, at every game speed.
- **Both are hidden while the game is paused** (owner). They come back in the same place, with the same time left, when it runs again.
- **Photo mode is the one exception** (owner): they stay visible there even if the game is paused, so the player can take their picture.

## The city cat

A ginger cat with one white sock. The player names it when they first find it; until then the news calls it "that cat".

- **About every 5 real minutes it naps somewhere new:** a bench, a roof, a bus shelter, the fire station steps, a warm factory chimney.
- **Click it:** it stretches, purrs and shows a little heart.
- **Residents drop hints:** "There's a cat asleep on the library steps. Nobody dares to use the door."
- **A cat album** keeps a picture of each kind of place it was found, 12 in all. All 12 give it a tiny golden bell.
- **Moods:** it hides under a porch in rain, leaves paw prints in snow, and sits by the river to stare at a fish.

## The runaway goat

Biscuit lives at the petting farm. No petting farm, no goat.

- **It escapes about every 10 to 15 days.** The news says: "Biscuit is out. Again."
- **It wanders for about 3 real minutes** and gets into trouble: eating flower beds, standing on a bus shelter, holding up a queue of cars.
- **Click it three times to catch it.** It hops away the first two times, always to somewhere the player can see.
- **The prize:** 200 Coins and a funny photo for the album.
- **If missed,** it walks home by itself, looking pleased. The flowers grow back.

## The secret

Very rarely the cat is asleep on the goat. It is one extra, hidden photo in the album. Never mention it in hints, the guide or release notes.

## Rules for both

- They cost the player nothing and never slow real traffic. The queue of cars is only for show.
- They never appear during a fire or disaster.
- They work on a phone, and a switch turns them off.
- Our own models, recorded in `docs/ASSETS.md`. Only one of each, so the game stays fast.
- Every number is in the data files, easy to change.

## Needs care

- A click on the cat must not open the card of the building it lies on, and must do nothing while a build tool is in hand.
- The cat's place must really exist in the city. A new city has few places, so it needs some that are always there, such as a tree.
- The cat's place, its name, the album and the goat's day are saved with the city. Old cities start without a cat name.
- The place the cat sleeps on can be bulldozed: it wakes up and moves.
- Both clocks stop while the game is paused, so nobody misses the goat by taking a break. Hidden means they cannot be clicked either.
- They fade out and in softly, so it does not look like a fault.
- In photo mode they can be seen but not clicked or caught, and their clocks still stop if the game is paused. Opening photo mode while
  paused shows them where they were, so it can be used to look for them. That is accepted: finding the cat is only for fun.
- The goat still escapes every 10 to 15 game days, which is only 5 to 8 real minutes at 4x. Set a shortest real time between two escapes
  so it does not become a nuisance.
- With Reduced motion the goat steps to its next place without hopping. Purring and bleating follow the sound settings.
- Hints must fit the approved message rules: never a warning, and none on Quiet.
