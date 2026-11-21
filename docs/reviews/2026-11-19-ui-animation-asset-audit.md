# UI, animation and asset audit — played 2026-11-19

Played in the running game (dev server, Chromium, 1440×900 and 390×844): title → New City wizard → build
(roads with hover/drag preview, zones, house placement, inspect) → every bottom-bar category → every left-rail
panel → Esc menu → phone width. No console errors (only a WebGL "GPU stall" perf warning). Screenshots were
kept in the session scratchpad, not in the repo.

Status column: **Fix** = fixed in this session, **Open** = written down, not fixed here.

## A. Layout and overlap bugs

| # | What I did | Expected | What happened | Status |
| --- | --- | --- | --- | --- |
| A1 | Start any city at 1440 px | Headline ticker sits *below* the top bar | Ticker is placed at a fixed `4.2rem` but the bar is ~94 px tall (the city card wraps to 3 lines), so the ticker lies **inside** the bar and covers the stats; the left rail's "F" button also pokes under the bar | Fix (bar height is measured and shared as `--topbar-h`) |
| A2 | Look at the right of the top bar | "NOTIFICATIONS" label readable | The label is cut off by the clock pill ("NOTIFICATION") — stats do not shrink | Fix |
| A3 | Place a building / draw a road | Toast ("Detached house placed", "Road built") clear of the ticker | Toast is drawn **on top of** the ticker, both texts garbled | Fix (toast now starts under the ticker) |
| A4 | Click **4x** (or 2x) then move the mouse away/stay | Selected speed stays green with white text | Selected speed button turns **white on white** (global `button:hover` beats `.speed.active`) — the label vanishes | Fix |
| A5 | Phone width (390): bottom bar | Category names or icons readable | Only the tiny keyboard-hint chips (`t , l z y u o j`) show — the names are hidden under 900 px and there are no icons, and a phone has no keyboard. The bar is unusable by touch | Fix (icon per category, hint chips hidden on narrow screens) |
| A6 | Phone width: top bar | Small strip | Top bar + ticker take ~240 px (28 % of the screen); ticker overlaps the "Population" label | Fix (tighter phone bar) |
| A7 | Phone width: open Housing / Roads | Map still visible | Panel fills ~65 % of the height | Open — needs a collapsible/half-height panel design |
| A8 | Housing panel | Cards left-aligned like the other panels | Three cards are centred, other panels (Services, Utilities) start at the left edge | By design — `place-cards.centered` is deliberate for 4 cards or fewer; no change |
| A9 | More panel | One heading | "More" is shown twice (title and sub-heading); two buttons in a mostly empty card | Fix |
| A10 | Rail (F A Q C R D) | Recognisable icons | Cryptic single letters; the meaning is only in a tooltip | Fix (small inline icons; letters kept as the accessible name) |

## B. Animation and motion

| # | Finding | Status |
| --- | --- | --- |
| B1 | The whole stylesheet (4,300 lines) has only 4 keyframes and a handful of `transition`s. Panels slide up once; nothing leaves (no exit), nothing else enters | Fix (shared enter animation for panels, popovers, wizard steps, toasts, cards) |
| B2 | Toast pops in with no motion | Fix |
| B3 | Bottom-bar buttons and cards have no hover/press feedback beyond a shadow; selected tab jumps | Fix (lift on hover, soft press, smooth tab fill) |
| B4 | No `prefers-reduced-motion` support anywhere | Fix (all new and old CSS animation is switched off for those players) |
| B5 | Newly placed buildings appear as an instant construction pen; roads/zones appear instantly | Buildings and services: Fix (1.2 s rise-in on placement and again when construction finishes, in the vertex shader). Roads and zones: Open |
| B9 | Fire: flames were two static wedges, smoke two static boxes, only an opacity pulse | Fix (seven tongues in three colours that flicker and sway, three smoke puffs that billow; moved in the shader from a time uniform) |
| B6 | Cars are plain dark boxes that slide with no wheel/turn smoothing visible at normal zoom | Open (asset/art piece) |
| B7 | Day/night goes very dark and flat at ~20:00 (map hard to read, no street-light glow) | Open |
| B8 | New City wizard: map thumbnails show a striped placeholder for ~2 s before the picture draws | Open (pre-render the 4 thumbnails earlier or show a shimmer; the `thumb-pulse` keyframe exists but the stripe is static) |

## C. Assets and art

| # | Finding | Status |
| --- | --- | --- |
| C1 | **Services thumbnails**: the Education cards were all the same blue-roofed block | Fix — each card has its own silhouette in `src/render/serviceMesh.ts` (toy roof blocks, brick wings and flagpole, columns and steps, clock tower and turrets; ambulance bay and helipad; beacons; one to three fire doors) and the 27 thumbnails were regenerated. The map and the cards use the same code |
| C2 | Utilities thumbnails: Coal plant and Gas plant are near identical; Hydro dam looks like a grey box | Open |
| C3 | Trees: low-poly "ball" trees lean at odd angles and the pine shadows sit apart from the trunk (read as floating); terrain colour is a blurry blotchy blend with no texture detail | Open |
| C4 | Yard, Landmarks tabs only show "The full … list arrives in a later update" (Phase 13B in progress) | Open — Phase 13B |
| C5 | Bottom bar has no icons at all (text only) | Fix (see A5) |

## E. Services vs the building models (compared 2026-11-19)

- **Bug found and fixed:** `box()` in `src/render/utilityMesh.ts` built every face with its normal pointing inward, so tops and walls were culled from the camera. Every service and utility building looked hollow (an open tub with two walls). Faces now point outward; all 27 service thumbnails regenerated.
- **Wired (2026-11-19):** 20 cards now draw the approved models (`src/data/cardModels.json`, `src/render/cardModel.ts`): the three schools, clinic and medical centre, police post and station, both fire houses, pocket park, playground, town square, park, sports court, stadium, water tower, wind turbine, gas plant, sewage plant and landfill. Each model is turned to face the street and scaled down to the card's footprint; thumbnails regenerated. The three school cards share one model (different sizes only). Cards without a model keep their boxes.
- **Quality gap (was; now only the unmapped cards):** the 40 American Hometown models have windows, pitched roofs, porches, fences and trees (up to 5,000 triangles each). Services and utilities are single flat-coloured boxes with a flat grey roof and no windows. Parks: four cards use the same green blocks. Cemetery is a green slab with dots.
- **Approved models that already exist but are not used by services:** town hall, engine house (fire), sheriff office (police), family clinic, elementary school, pocket park, playground, town green, picnic grove, ball field, hometown stadium, water tank, wind turbine, gas plant, sewage plant, county landfill (`src/data/americanModels.json`).
- **No model yet:** hospital, university, library, HQs, cemetery, crematorium, carousel, petting farm, seasonal market, sports court.

## Fix pass (same day)

Changed: `src/styles.css` (ticker/toast/rail offsets from `--topbar-h`, speed-button hover, stat padding, bottom-bar and rail
icon styles, phone bar, shared enter animations, hover/press feedback, `prefers-reduced-motion`),
`src/ui/useTopbarHeight.ts` (new), `src/ui/CategoryIcon.tsx` (new, original line icons), `src/ui/GameScreen.tsx`,
`src/ui/LeftRail.tsx`, `src/i18n/locales/en.json` (`panel.moreTitle`). Re-played at 1440 and 390 px: ticker and toast no
longer overlap, 4x stays readable, icons show on the phone bar, no console errors. Checks: eslint, `tsc -b` clean;
Playwright `panel-ui`, `phase0`, `phase05` 23/23 pass. Three engine unit tests (`budget`, `districts`, `policies`) fail
because another session is editing those engine files right now — not touched here.

## Second fix pass (same day, after "fix all issues")

| Item | Result |
| --- | --- |
| A7 phone panels cover 65 % | Fixed: tool panels are capped at 52 % of the screen height under 700 px and scroll inside |
| B6 cars are dark boxes | Fixed: private cars take a bright body colour from an 8-colour palette; cabins are pale glass |
| B7 night too dark / jumps | Fixed: dawn and dusk blend smoothly, night is a readable blue moonlight |
| B8 wizard thumbnails pop in | Fixed: they fade in (the placeholder still pulses while the 4 maps are drawn) |
| C3 floating tree shadows | Improved: the sun's shadow `normalBias` went from 0.6 to 0.25, so a shadow starts at the trunk; terrain texture detail not changed |
| Utility checklist, building and plant info, road-wise overlay, hint toast | Done — see `2026-11-19-sandbox-all-cards-and-utility-coverage.md` §4 and the status block there |
| B5 roads and zones rise-in | **Not done on purpose**: fading a road in means dimming the whole road mesh on every edit; a proper per-segment grow needs a road-mesh change (Claude-only road code) |
| C1/C2 service and utility thumbnails | Done for the 20 mapped cards; 22 cards still need NEW models (owner approval of preview sheets needed) |
| C4 Yard, Landmarks placeholders | Phase 13B (another session is building them) |

## D. Not a bug / noise

- Clicking **Surfaces** once sent the page back to the title screen during the first pass. It did not repeat in a clean run (no console error); it coincided with a dev-server hot reload while other files in `src/` were being edited. Watch for it again.
- "GPU stall due to ReadPixels" console warnings come from picking; harmless but worth a look in Phase 15 performance work.
