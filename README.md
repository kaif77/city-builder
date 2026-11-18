# Terra Nova

Terra Nova is an original browser city-building game made for 4BEX. You shape the land, lay roads, and grow a city from a handful of homes into a busy town — keeping an eye on money, power, water, services and the happiness of your residents.

Everything in the game (the name, art, buildings, text and code) was created for this project. It is not a copy of any other game.

## What you can do

- **Shape the land** with terrain tools, then paint zones for homes, shops, offices and industry.
- **Build roads** by dragging, with junctions, bridges and roundabouts.
- **Keep the lights on** with power and water utilities.
- **Run the city** with services: police, fire, health, education, deathcare and parks.
- **Manage the books** with taxes, service funding, loans and city policies.
- **Watch your city grow** as people move in, find jobs, get an education and react to how well you run things.
- **Look at map layers** for crime, fire, health, education and parks to see where help is needed.

The game is still under active development. Features are added one phase at a time, and each new piece is tested before it is added.

## Getting started

You need [Node.js](https://nodejs.org/) (with npm) installed. Then, in a terminal, from this folder:

```bash
npm install     # install the dependencies (only needed once)
npm run dev     # start the game
```

Open the address that Vite prints in the terminal (usually `http://localhost:5173`) in a modern browser. Pick a map such as **Classic** or **Green Valley** to begin.

The game works in current Chrome, Edge, Firefox and Safari, and is playable on a phone browser.

## How to play

- Pick a tool from the bottom toolbar (roads, zones, buildings, services, terrain, bulldoze).
- Move the pointer over the map before clicking: a square shows where the tool will act, green if it is allowed or red with a reason if it is not.
- Click or drag on the map to build. Press **Esc** or right-click to put a tool away.
- Use the buttons in the top bar to open the Budget, Services, Layers and other panels. Watch the money, population and demand numbers at the top.
- Common shortcuts: **B** for Budget, **C** for Services, **K** for Parks, **L** for Layers, and **M** for money.

## Commands for development

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the game with live reload while you work |
| `npm run build` | Type-check and build the game for release into `dist/` |
| `npm run preview` | Preview the built game from `dist/` |
| `npm run lint` | Check the code for style and mistakes |
| `npm run typecheck` | Check the TypeScript types |
| `npm test` | Run the unit tests |
| `npm run test:watch` | Run unit tests and re-run on changes |
| `npm run test:e2e` | Run the browser tests (Playwright) |

## Where things live

- `src/engine/` — the game rules and simulation (money, population, services, etc.).
- `src/data/` — the numbers and definitions (prices, balance, services, policies). Game rules and numbers belong in data files, not hard-coded.
- `src/render/` and `src/ui/` — the 3D view and the panels you click.
- `src/i18n/` — the player-facing text. Every string is a translation key; English is the only language until the MVP is complete.
- `src/save/` — saving, loading and migrations, so older saves keep working.
- `tests/e2e/` — browser tests.
- `docs/` — the build guide, feature specs, phase plans, progress and decisions. Start with `docs/PROGRESS.md` for the current state and `docs/prompts/NEXT_SESSION_PROMPT.md` for the next piece of work.

## Documentation

- `docs/PROGRESS.md` — what is done, what is next, and known issues.
- `docs/DECISIONS.md` — important technical choices and why.
- `docs/specs/README.md` — the index of feature specs and their approval status.
- `AGENTS.md` — the rules followed by the AI agent that builds the game.
