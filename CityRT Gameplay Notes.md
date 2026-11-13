# CityRT Gameplay Notes

Nov 13, 2026 · @Kaif

> The full feature inventory, recreation blueprint, agent workflow and gaps now live in *CityRT Analysis and Recreation Guide.md*; screenshots are in `./screenshots/`. This file is the raw session log.

Research log from playing the reference game at https://cityrt.com/play/. Used to refine the City Builder Game — AI Agent Build Guide. Observations only; our game stays original (own names, art, text).

## Session 1 — Nov 13, 2026

### Access and onboarding

- `/play/` redirects to a Sign In screen (`/en/login?next=play`). Playing is free but needs an account.
- Sign-in options: Google, Telegram or Email. Player must tick "I accept the Terms of Service, Privacy Policy, and Code of Conduct" first.
- UI style on the login screen: hand-drawn notebook-page card with tape corners, sketchy rounded buttons, a blurred illustrated European-style city as the backdrop. Heart icon beside the title, a "Back / Esc" control.
- **For our game:** single-player with saves on the device means no login is needed. Skipping accounts is a simpler first-run experience.

### Main menu (after sign-in, https://cityrt.com/en/)

- Title: "CityRT: build a city on your own or online with friends" — so the reference game also has **online/friends play**; our guide deliberately skips this (single-player only).
- Account card: "Your city awaits. Free: three styles, three maps, campaigns, and the Daily Challenge." One big **Play** button.
- **Pass** upsell: "All of CityRT" at **$0.50 a month** (cheap, lower than the guide assumed). Page says "CityRT is a PC game. You can get Pass on your phone, but you play on a PC or laptop." — so it is not mobile-playable; our mobile target is a differentiator.
- Free tier includes **campaigns** and a **Daily Challenge** (not in our guide's feature table; consider adding to Phase 10).
- Menu entries: Styles, Building Catalog, How to Play, Anti-Bot Pass, My Account; footer: Rules, Changes (changelog), Support.
- Socials: Telegram, Discord, TikTok, YouTube, Instagram. Community is Telegram-led.
- 12 languages: English, Russian, Ukrainian, Spanish (LatAm), Portuguese (BR), German, French, Italian, Polish, Turkish, Simplified Chinese, Korean.
- Also ships **native desktop apps** (Windows ~106 MB, Mac M1+ ~121 MB, Mac Intel ~127 MB) besides the browser version. (Not downloaded.)
- "Anti-Bot Pass" exists as a menu item, suggesting bot/abuse prevention for online play.
- Visual style: hand-drawn notebook-paper UI with tape and dotted margins; warm, illustrated European-town backdrop.

### Game menu (Play → https://cityrt.com/play/)

- Version label: **CityRT 0.9** (still pre-1.0).
- **Continue** card: city name, residents, money, day, map ("River, medium map"), "saved 4 minutes ago". Autosaves.
- Menu: New Game, Campaigns, **Career (Pass-only)**, Challenges, **Online**, Load Game, Mayor Profile, Anti-Bot Pass, Settings, About, Sign Out, language picker. Keyboard hint: ↑↓ select, Enter open.
- The saved test city started with **₵1,000,000,000** and mode label "sandbox" (∞ money in top bar).
- **Loading screen:** paper-photo map thumbnail of the city (river, forests, red arrows at map edges = import/export or road entry points, a star = start spot), progress bar with stage text ("Marking up the map" → "Getting the game mode ready" → "Laying out your saved city"), and rotating tips, e.g. "A road across water turns into a bridge by itself", "Buildings stretch like furniture: drag an outline, and the building rebuilds itself on the fly", "A style is a pen. Pick one at the bottom left, and your new district grows in that style." Load took roughly 25–30 s on first run.

### In-game UI

- **Top bar (left to right):** city name + "blank page" label; residents, money (∞ in sandbox), approval; game clock (hh:mm), day/night weather dropdown; pause / play / 2x / 3x; undo / redo; utility meters (power, water, etc. as small bars with icons) and a toggle; four stacked gauges labelled **H S I O** (likely Housing, Shops, Industry, Offices demand bars).
- **Left icon column:** newspaper/chronicle, mayor portrait (badge "1"), map, magnifier/search, notification bell. "Region: neighboring towns, deals, district manager" button exists (multi-town / trade layer). A "Walk Around Town" button (key **G**) exists.
- **Bottom toolbar:** roads, lines/pipes (infrastructure), power, **zones**, housing, shops, offices, industry, civic/service, parks, benches/props, monuments, walls/fences, terrain. Tools open a second sliding bar above.
- **Camera:** scroll to zoom, right-drag/middle to rotate, WASD to move, double-click a building to fly to it. Warm, soft-shaded low-poly 3D with blob trees, rocks, street lamps. Day/night with the clock.
- **"First Steps" tutorial card** (top right): 10 steps (progress dots), step 1 "Look around". Can be dismissed with "I know this, hide it". The next steps advance automatically when you do the task (dot 2 lit after I drew a road).
- **Keyboard shortcuts seen:** T roads, Z zones, Y housing, G walk, Esc pause/menu, 2 / 3 speed, Ctrl+1…9 select a style "pen". Tooltips show the shortcut next to the name.

### Roads (T)

- Bar: straight, curve, arc, roundabout-style/arched variants, two further tools (junction/viaduct-like icons), **level − / +** (height, 0 = ground), material dropdown (**Asphalt**…), lane type/road profile dropdown, and a roundabout ring button.
- Dragging a road from the existing road snapped to the street edge and automatically created a **T-junction, crosswalks, street lamps and kerbs**. The road bent along the grid to reach the endpoint (L-shaped result, not a perfect diagonal).
- Placement shows a green ghost with a footprint on a **tile grid** while dragging; undo/redo available in the top bar.
- Street tooltip: "one lane each way, capacity ×1 of a street, free flow, no curbside: you can run parking or a tree walkway (Roads → Curbside), G to take a walk here."

### Zones (Z)

- Zone bar shows a style chip (current pen, e.g. "European") and cards: Houses, Townhouses & Houses, Apartment Blocks, Small Shops, Malls, Industry... (scrolls sideways). Collapse and close buttons on the panel.
- Tooltip: "Homes, shops, factories, and offices grow on their own in your pen's style."
- Zone painting happens on tiles along a street. (My first paint attempt just closed the panel; the exact painting gesture still needs a second try.)

### Social feed / advisor system (notable)

- The game talks to you through a **fake social-media feed**: posts with name, @handle, in-game timestamp (e.g. "1950, 10:30"), likes and reposts. Posters: **Cubie @Advisor** (the tutorial hints, e.g. "Your first street! Now open Zones (Z)…"), **City Hall @City_Hall** (daily balance report, "Day 2. Yesterday's balance: −₵7.", Chronicle reminder), and citizens such as "Neighbor Vic" ("The crane at the site keeps swinging back and forth…").
- Cards stack at the top left and fade out. Likes/reposts counters update.
- The game starts in **1950** and uses real calendar years ("first year is behind us"). A **Chronicle** (click the population) shows residents by decade, oldest homes and tourists.
- **For our game:** this is a strong way to deliver warnings, news and tutorial hints without panels. It maps to our "news ticker" and "advisor warnings" (Phase 5) — consider replacing a plain ticker with a feed.

### Feature ideas we do not have yet (candidates for the Build Guide)

| Area | Observation | Idea for our game |
| --- | --- | --- |
| Buildings | "Stretch a House": drag a rectangle and the house model resizes to fit the lot exactly | Offer free-size lots instead of fixed 1x1–4x4 (Phase 3) |
| Styles | A style is a "pen"; each district can use a different style (Ctrl+1…9) and styles mix in one city | Allow per-district style, not per-city (Phase 7) |
| Roads | Auto crosswalks, lamps, kerbs, junctions; auto bridge over water; height level control | Already in Phase 2; add auto street furniture and "level" stepper |
| Progress | City stage names: village → small town → town → … metropolis | Add named city tiers to Phase 6 |
| Time | Real years (starts 1950), windows light up one by one in the evening | Optional era/year setting; staggered window lights (Phase 9) |
| Feedback | Social-feed advisor, daily balance post, Chronicle of residents by decade | Replace news ticker with a feed (Phase 5) |
| Modes | Campaigns, Career (paid), Challenges incl. Daily Challenge, Online, Region (neighbour towns, deals, district manager) | Add campaigns + daily challenge to Phase 10 |
| Onboarding | 10-step "First Steps" card that auto-advances as you act | Model our tutorial (Phase 11) on this |
| Loading | Map photo + staged progress + rotating tips | Nice polish item (Phase 12) |
| Money | Uses a fictional currency symbol (₵); "blank page" = empty-city label | Pick our own currency symbol |

### Bugs / friction noticed

- _none yet_

### Questions to check next

- [ ] What does the first-run tutorial cover?
- [ ] Starting map and city style choices
- [ ] Toolbar layout and which tools are visible first
- [ ] How zoning, roads and budget panels look and feel
- [ ] Performance and load time
