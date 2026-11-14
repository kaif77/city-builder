# Road panel UI — prep notes (make it look like the terrain panel)

Written 2026-11-14 by **Freebuff** (not a Claude model). **No game code was changed.**
Phase 2 is Claude-only, and that includes "just the UI part", so this file is notes, spec
text and screenshots only. Step 2.1 is still uncommitted in the working tree; nothing was
staged, committed, stashed or reverted.

Read this instead of re-reading the two panels. Claude: the build steps are at the end
(section 12), each with the files to touch and the tests to update.

**Decision status (2026-11-14):** the three questions in section 13 were answered with the
recommended options (short tile names, price on every tile, "veh/h"). The owner asked for
the answers to be written in but did not name the options, so they are recorded as
**Freebuff's recommended answers, applied on request** — the owner can change any of them
and Claude should follow the owner's line. The paste-ready prompt for Claude is
`docs/prompts/claude-road-panel-ui.md`.

---

## 1. What I looked at and how

- Build: `npx vite --port 5211` on the uncommitted 2.1 tree → `http://localhost:5211`.
- New city "Amber Reach", Green Valley 128, Classic, American Hometown.
- Raspberry/Chromium browser at **1440 × 900** and **375 × 720**, 100 % UI scale.
- Panels opened by clicking the bottom-bar buttons (Terrain, Roads); no code hooks used.
- Numbers below are measured in the running game with `getBoundingClientRect()` and
  `getComputedStyle()`, not estimated from the CSS.
- Screenshots (our game, this build):
  - `docs/reviews/img/ui-terrain-1440.png`
  - `docs/reviews/img/ui-roads-1440.png`
  - `docs/reviews/img/ui-terrain-375.png`
  - `docs/reviews/img/ui-roads-375.png`
- Browser console during the whole pass: **no errors, no warnings** (only Vite's connect
  lines and the React DevTools note).
- Reference screenshots `screenshots/10-roads-panel.jpg` and `screenshots/16-terrain-tools.jpg`
  were opened for **layout logic only** (tabs on top, tiles/cards below, a toolbar row of
  shape controls, a level stepper, prices on every card). Nothing from them is copied: our
  tiles, glyphs, wording and grouping are our own design.

One correction to the brief: **capacity numbers already exist** in `src/data/roads.json`
(`"capacity": 600`, `400`, `900`, `2000`, …) and the spec's aspect 19 table already lists
them. So no new data is needed for capacity — only displaying it, and choosing the unit wording
(question 3 answered it as "veh/h").

---

## 2. Side-by-side: terrain panel vs road panel

Terrain = key `\`, `src/ui/TerrainPanel.tsx`. Roads = key `T`, `src/ui/RoadPanel.tsx`.
Measured at 1440 × 900, 100 % UI scale.

| # | Row | Terrain panel | Road panel | Verdict | What the road panel should do |
| --- | --- | --- | --- | --- | --- |
| 1 | Panel frame | `.tool-panel.terrain-panel`, 860 × 211.7 px, header: title + Elevation view + Close | same classes, 860 × 188 px, header: title + 4 tabs + Close | **match** | Keep the same frame, header and Close button. |
| 2 | Tile size | 50 × 46 px minimum; grows sideways for a long name ("Drain water" = 69 × 46). Locked "Hill"/"Mountain" tiles 55.5 × 54.8 | Cards 118 / 139 / 143 / 122.7 px wide × 88.3 px tall — nearly twice as tall, 2–3× as wide, and each card a different width | **differs** | One small square tile per type, `min-width: 50px; min-height: 46px`, growing sideways to fit the name (terrain rule). Card widths must stop being set by the amount of text. |
| 3 | Icon | Our own glyph character at 16.8 px (▲ ▼ ▬ ≈ ◢ ▭ ◍ ◉ ║ ◌ ◠ ⌒ ⋀ ∴) | A flat colour bar (`road-swatch`, 22 × 8 px, width `12 + widthCells*10`) in the type's colour — looks like a loading bar, not an icon | **differs** | Replace the bar with a small top-down road glyph per type, generated from data (section 6). |
| 4 | Name | 11.52 px (0.72rem), one or two short words | 11.52 px (0.72rem), but names run to three words ("Wide one-way street", "Street with parking", "Tree-lined street") and wrap | **differs** | Same size, but a **short** tile name per type (section 5) so the tile stays narrow; the full name lives in the tooltip. |
| 5 | Second/third text line | None. The tile is icon + name | 2–3 lines at **9.92 px with 0.75 opacity** (lanes+speed, cost, upkeep) — below the 0.7rem (11.2 px) floor and visibly faded | **differs** | Delete those three lines from the tile. Keep exactly **one** readable line: the price (section 5). Everything else moves to the tooltip and the live strip. |
| 6 | Grouping | Three small uppercase headings (10.88 px, letter-spaced, `--ink-soft`) with a hairline divider: **Land / Water / Landforms** | No headings at all — four tabs only | **differs** | Add the same headings **inside** a tab where the tab holds more than one kind (section 7), and keep the hairline divider. Tabs stay. |
| 7 | Settings row | 34 px row under the tiles, above the live strip, with a top border: **Size** S · 8 m / M · 16 m / L · 24 m / XL · 48 m, **Strength** slider + 50 %, **Edge** Soft / Hard | No settings row (nothing to configure yet in 2.1) | **differs** | Reserve the same slot and the same styles for step 2.2 (shape buttons + level stepper) and 2.5 (surface). Section 8 says where each control goes. |
| 8 | Live strip | `.terrain-live`, 28.8 px tall, 13.6 px text, one of three states: neutral / `.ok` green / `.bad` red | Same class and same three states (`road-live`) | **match** | Keep it exactly as is; only change **what it says** when a tile is hovered (section 9). |
| 9 | Locked look | Hatched (`repeating-linear-gradient(135deg …)`), opacity 0.65, plus a 9.6 px lock line "**500 people**" | Same hatch and opacity, plus a 4th line "**Unlocks at 500 residents**", which makes the tall cards taller still | **differs (partly)** | Keep hatch + 0.65 (already right) and use the **short** label "500 people" on the tile; the long "Unlocks at 500 residents" goes in the tooltip. |
| 10 | Armed look | `.armed`: dark fill (`--ink`), light text, dark border | Same `.armed` rule on `.road-card` | **match** | Nothing to change; make sure the new tile keeps it. |
| 11 | 375 px layout | Panel 360 px wide, 409.5 px tall, **no inner scroll**; the three groups stack (Land row, Water row, Landforms row) with their headings and dividers; tiles stay 50 px | Panel 360 px wide, 2 cards per row, but the panel itself **overflows sideways** (`scrollWidth > clientWidth`, its own horizontal scrollbar appears) because the header tabs + Close cannot fit 358 px | **differs** | Panel must fit 375 px with no inner horizontal scroll: let the tab row wrap (or shrink the chips) instead of scrolling. (Note: at 375 the page itself is 375 px wide, `document.scrollWidth === innerWidth`, so the sideways scrolling seen today is the **panel's own**.) |
| 12 | What a tile tells you | Name + glyph; the numbers appear only while the tool is in use, in the live strip | Lanes, speed, price, upkeep on the card; **capacity missing**; the tooltip is only the type name | **differs** | Tooltip: lanes · speed · capacity · price/tile · upkeep/tile (+ the full name and the unlock line). Live strip: the same five numbers for the hovered or armed type. |
| 13 | Sandbox price | No price on terrain tiles (nothing to price); the live label says "Free in Sandbox" | The cost line is **replaced** by "Free in Sandbox", so types cannot be compared (P2-B-13) | **differs** | Always show the catalogue price; add a tiny "Free" tag when the mode does not charge. |

### The three panel bugs from the bug hunt, folded in

- **P2-B-12 — capacity never shown.** `roads.json` has `capacity` for all 12 types and the
  spec asks for it, but neither the cards nor the tooltip show it. Fixed by row 12 above
  (tooltip + live strip). No data change needed; only the unit wording is open (Q3).
- **P2-B-13 — Sandbox hides prices.** `RoadPanel.tsx` swaps the price for
  `terrain.freeInSandbox`. Fixed by row 13: price always, plus a "Free" tag.
- **P2-B-11 — bottom bar labels hidden below ~900 px.** Not a road-panel bug (it is
  `styles.css` `@media (max-width: 900px) { .category-label { display: none } }` and it is
  the same family as the open **B-08** top-bar overflow). **Out of scope for this step.**
  Two things matter for us: (a) this change must not make it worse — the panel must not
  depend on the bottom bar for its own labels; (b) when the bottom bar is fixed, the new
  road glyphs are a ready-made icon set for its Roads button.

---

## 3. Target layout for the road panel

In words:

- Same frame as the terrain panel: title, tabs, Close.
- Tab chips stay (Streets / Curbside / Wide / Highway) but must wrap at 375 px.
- Inside the tab, small uppercase headings group the types (section 7).
- Under each heading: small square tiles, exactly the terrain tile recipe — icon on top,
  short name, one short line with the price per tile.
- Under the tiles: the shared settings row slot (empty today, named in section 8).
- Bottom: the same live strip. On a hovered or armed tile it lists the type's five numbers.

Sketch (proportions schematic, not to scale):

```
┌ Roads ──────────────────────────────────────────────── [Elevation view]* ── [Close] ┐
│  ( Streets )  ( Curbside )  ( Wide )  ( Highway )        *terrain only, not here    │
│                                                                                      │
│  TWO-WAY                 ONE-WAY                PEOPLE ONLY                          │
│  ┌────────┐ ┌────────┐   ┌─────────┐ ┌─────────┐  ┌─────────┐                        │
│  │ ▭▭▭▭▭  │ │ ▭▭▭▭▭  │   │ ▭▭▭▭▶   │ │ ▭▭▭▭▭▶  │  │ · ▪ · ▪ │                        │
│  │ Street │ │ Main   │   │ One-way │ │ Wide    │  │ Walking │                        │
│  │◉60/tile│ │ street │   │◉50/tile │ │ one-way │  │◉90/tile │                        │
│  └────────┘ └────────┘   └─────────┘ └─────────┘  └─────────┘                        │
│  ─────────────────────────────────────────────────────────────────────────────────    │
│  ( settings row — empty today: 2.2 shapes + level stepper, 2.5 surface )             │
│  ─────────────────────────────────────────────────────────────────────────────────    │
│  Street · 2 lanes · 600 veh/h · 40 km/h · ◉ 60/tile · ◉ 0.5/day                      │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

Every string above is our own wording. Nothing is taken from the reference game.

---

## 4. Tile recipe (the one shared shape)

Reuse the existing terrain tile, do not invent a second one:

- `min-width: 50px; min-height: 46px`, `padding: 0.3rem 0.2rem`, `border-radius: 10px`,
  `display: grid; justify-items: center; gap: 0.1rem`, `font-size: 0.72rem`,
  `line-height: 1.1`, `overflow: hidden` — i.e. the current `.terrain-tool` block, unchanged.
- Contents, top to bottom: **glyph → name → price**.
- A road tile is therefore **one text line taller than a terrain tile**: about
  **62 px** at 100 % scale instead of 46 px. That is the intended height (Q2 was answered
  in favour of a price on the tile), so do not shrink the tile back to 46 px by moving the
  price into the tooltip.
- No second colour, no gradient, no shadow: the glyph carries the type's colour.

---

## 5. Name and price on the tile

**Names.** The current names are too long for a 50 px tile ("Wide one-way street",
"Street with parking", "Tree-lined street"). Add a **short display name** per type
(answered in Q1, new i18n keys `road.short.<id>`), keeping the approved full names for the
tooltip, toasts and future info panels:

| id | tile name (PROPOSED, our wording) | tooltip still says |
| --- | --- | --- |
| `street` | Street | Street |
| `oneWay1` | One-way | One-way street |
| `oneWay2` | Wide one-way | Wide one-way street |
| `pedestrian` | Walking | Walking street |
| `curbParking` | Parking | Street with parking |
| `curbTrees` | Trees | Tree-lined street |
| `mainStreet` | Main street | Main street |
| `boulevard` | Boulevard | Boulevard |
| `fourLane` | Four-lane | Four-lane road |
| `avenue` | Avenue | Avenue |
| `highway` | Highway | Highway |
| `ramp` | Ramp | Highway ramp |

**Price line.** One line, always: `◉ 60 / tile` (PROPOSED key `road.tile.price` =
"`{cost} / tile`"). In Sandbox the same price stays and a tiny "Free" tag appears in the
tile corner (PROPOSED key `road.panel.freeShort` = "Free"); the tooltip reads
"◉ 60 per tile · free in Sandbox". This is the direct fix for P2-B-13.

Why "/ tile": it is 3 characters shorter than "per tile" and still means the same to a
player; the tooltip spells it out fully.

---

## 6. One icon per road type, generated from data

All 12 glyphs are a **tiny top-down SVG strip**, drawn in code from `roads.json` values —
no image files, no hand-drawn icon per type, and nothing resembling a real-world road sign,
shield or logo (deliberately: **no highway shield, no letters, no numbers**).

Field → drawing rule:

| `roads.json` field | What it draws |
| --- | --- |
| `widthCells` (1 or 2) | Strip height: 6 px for 1 cell, 9 px for 2 cells (a wide road looks wide) |
| `color` | Strip fill (the existing `#6f7378`, `#b8a88a`, … values) |
| `lanes` | Lane lines: `0` → no lines (a paved people-only strip); `1` → one solid edge line; `2` → one dashed centre line; `4` → three dashed lines (two inner lanes + solid edge lines) |
| `oneWay` | A small white arrow chevron in the middle of the strip |
| `lanes: 0` | Switches the surface to a paving pattern with 3–4 tiny dots (people), no lane lines |
| **new** optional `icon` object | The extras that no existing field can express |

New optional per-type data (PROPOSED, `src/data/roads.json`):

```json
"icon": { "surface": "asphalt", "marks": ["median"] }
```

- `surface`: `"asphalt"` (default) or `"paving"` (people-only).
- `marks`: any of `"median"`, `"sidewalk"`, `"bays"`, `"trees"`, `"diagonal"` (empty by default).

Then the 12 types need no per-type drawing code:

| id | Driven by data | What the tile shows |
| --- | --- | --- |
| `street` | width 1, lanes 2 | Grey strip, one dashed centre line |
| `oneWay1` | width 1, lanes 1, one-way | Narrow strip, arrow, no centre line |
| `oneWay2` | width 1, lanes 2, one-way | Strip, arrow, one dashed centre line |
| `pedestrian` | width 1, lanes 0, surface paving | Sand strip, no lane lines, a few dots (people) |
| `curbParking` | width 1, lanes 2, marks `bays` | Strip, centre dash, short white bay ticks along the top edge |
| `curbTrees` | width 1, lanes 2, marks `trees` | Strip, centre dash, two small green crowns on the top edge |
| `mainStreet` | width 1, lanes 2, marks `sidewalk` | Strip, centre dash, lighter paving bands on both edges |
| `boulevard` | width 2, lanes 4, marks `median` | Thick strip, three dashed lines, green planted median in the middle |
| `fourLane` | width 2, lanes 4 | Thick strip, three dashed lines, no median |
| `avenue` | width 2, lanes 4, marks `median` + `sidewalk` | Thick strip, median, paving bands |
| `highway` | width 2, lanes 4 | Thick strip, solid edge lines, wider carriageway, **no shield/no sign** |
| `ramp` | width 1, lanes 1, one-way, marks `diagonal` | Thin strip drawn on a slant with an arrow |

At 50 px the marks are texture more than diagram, so the **name** carries the meaning and
the **tooltip** carries the numbers. The glyph is a recognition aid, not the only cue —
which also keeps it readable for colour-blind players (shape and marks, not colour only).

Implementation note: one small component, e.g. `src/ui/RoadGlyph.tsx`, taking the road
type and returning `<svg viewBox="0 0 24 14" aria-hidden="true">` with
`data-width-cells`, `data-lanes`, `data-one-way`, `data-marks` on the root element so the
tests can assert the mapping without pixel-diffing.

---

## 7. Group headings inside a tab

Same heading style as terrain: 0.68rem uppercase, letter-spaced, `--ink-soft`, with the
hairline divider between groups (`.terrain-group + .terrain-group`).

| Tab | Headings (PROPOSED wording, ours) | Types |
| --- | --- | --- |
| Streets | Two-way · One-way · People only | street / oneWay1+oneWay2 / pedestrian |
| Curbside | none needed (all two-way traffic-calming streets) | curbParking, curbTrees, mainStreet |
| Wide | none needed | boulevard, fourLane, avenue |
| Highway | none needed (a street type plus a ramp) | highway, ramp |

A heading is only added where a tab genuinely holds more than one kind — headings
everywhere would be noise in the three small tabs. Data source: derive from
`oneWay`, `lanes === 0` and `id`, or add `"group"` to each type (PROPOSED, same style as
`tab`). **Recommendation: add `group` to the data** so future types (roundabout, one-way
ramp) slot in without code changes.

---

## 8. The settings row slot (do not design 2.2 here)

The row exists in the layout, directly under the tiles and above the live strip, with the
same 34 px height, top border and spacing as `.terrain-brush`. Today it renders **nothing**
(a blank 34 px band reads as a broken panel and costs phone height). Name the slots:

| Slot | Left to right | Arrives in | Data it needs |
| --- | --- | --- | --- |
| 1. Shape buttons | Straight · Curve · Arc · Free | step 2.2 | `roads.json` (none yet; curve radius rules are in the spec) |
| 2. Level stepper | `−` level `+` (e.g. "0 ground", "+1 above", "−1 below") | step 2.2 (height profile) | `road-structures.md` level rules |
| 3. Surface picker | Asphalt · Paving · Gravel … (a dropdown, like the reference's row, our own options) | step 2.5 | needs a `surfaces` list; not in `roads.json` yet |
| 4. Lane profile / other | Reserved, not designed | later | — |

Note for Claude: `docs/phases/phase-2.md` lists step 2.5 as "bulldoze roads + street
furniture"; the surface picker is in the roads spec aspect 5 and belongs with that
furniture/markings work. If the owner wants surfaces earlier, that is a phase-plan change,
not a UI change.

---

## 9. Tooltip and live strip contents

Both places show the same five numbers, in the same order, with the same keys:

1. **Lanes** — `road.panel.lanes` ("2 lanes") or `road.panel.noCars` ("People only");
   `road.panel.oneWay` ("one-way") appended for one-way types (already exists).
2. **Speed** — `road.panel.speed` ("40 km/h") (exists).
3. **Capacity** — new key `road.panel.capacity` = "{n} veh/h" (answered in Q3).
4. **Cost** — `road.panel.cost` ("◉ 60 per tile") (exists).
5. **Upkeep** — `road.panel.upkeep` ("◉ 0.5 a day per tile") (exists).

- **Tooltip** = the `title` attribute on the tile, multi-line:
  `Wide one-way street` / `2 lanes · one-way · 900 veh/h · 50 km/h` /
  `◉ 70 per tile · ◉ 0.6 a day per tile`. For a locked type, the first line becomes
  "Unlocks at 500 residents". (Native tooltips accept `\n`; no new component needed. They
  do not exist on touch, which is why the live strip matters.)
- **Live strip** = on `pointerenter` / focus of a tile, and while that type is armed, show
  the same five numbers joined by `·`; on leave, go back to `road.panel.pickHint` or
  `road.panel.hint`. Keep the existing `.terrain-live` classes and the three states, and
  keep `data-testid="road-live"`.
- Do **not** put the numbers back on the tile; the tile keeps only the price (section 5).
- Keep the strip wrapping freely at 375 px (it is a `<p>`; no truncation, no ellipsis).

---

## 10. Acceptance checklist for Claude (short, testable)

1. **Tile height** is the terrain tile height plus one 0.72rem price line: **≈ 62 px**
   at 100 % scale (decided in Q2), never the 88 px card it is today, and never taller.
2. **Tile width** starts at `min-width: 50px` and grows only to fit the short name; no
   card is wider than ~90 px at 100 %.
3. **No text under 0.7rem (11.2 px)** anywhere on a tile; the 9.92 px faded `.road-meta`
   lines are gone.
4. **Price on every tile**, in every mode; in Sandbox the price is still there and a
   "Free" tag sits in the corner (P2-B-13).
5. **Tooltip lists all five numbers** from `roads.json`: lanes, speed, capacity, cost,
   upkeep (P2-B-12). A content test covers all 12 types, not one sample.
6. **Live strip** shows those five numbers for the hovered tile and for the armed type,
   and returns to the hint afterwards.
7. **Group headings** appear in Streets (Two-way / One-way / People only) in the terrain
   heading style, with the hairline divider.
8. **Settings row slot** is styled like `.terrain-brush` and is empty today (no visible
   blank band); 2.2 and 2.5 can drop controls in without touching the frame.
9. **Armed tile** is dark like a terrain tile; **locked tile** is hatched, opacity 0.65,
   with the short "500 people" label, and clicking it does not arm it.
10. **Every one of the 12 types has a glyph** built from data (width, lanes, one-way,
    surface, marks); a test asserts the mapping per type; no glyph uses letters, numbers,
    real-world signs or a shield.
11. **375 px**: the panel fits 360 px with **no inner horizontal scroll** (tab row wraps)
    and no page-level sideways scroll from the panel. *(The top bar clips APPROVAL at
    375 px — that is B-08, not part of this step.)*
12. **Existing test ids still work**: `tool-panel`, `panel-close`, `road-card-<id>`,
    `road-tab-<tab>`, `road-live`. `e2e/phase2.spec.ts` (lines 60–65) must pass unchanged.
13. Lint, typecheck, unit tests and e2e pass; the console stays clean on panel open,
    tile hover, arm, tab switch and close.

---

## 11. Shared rule for ALL future build panels (PROPOSED — for the owner or Claude)

Copy-ready paragraph for `docs/standards/FEATURE_STANDARD.md`, section "The cross-cutting
rule" (I did **not** edit that file):

> **Build panels share one layout.** Every build panel in the game — Roads, Zones,
> Utilities, Services, Parks, Landmarks, Surfaces, Bulldoze, Terrain — uses the same
> pieces, in this order: (1) a header with the panel title and a Close button; (2) tabs
> when there is more than one family of item; (3) small uppercase group headings with the
> hairline divider when a tab holds more than one kind; (4) square tiles of the same
> minimum size (50 × 46 px), each with an icon on top, a short name, and one short line
> carrying the one number a player compares before choosing (usually the price); (5) one
> settings row (34 px, top border) for the controls that apply to the whole panel — shape,
> size, level, surface, mode; (6) one live strip (28.8 px) that is neutral, green or red,
> and that repeats the numbers and the reason for a hovered or armed item. Numbers that do
> not fit on the tile go in the tooltip and in the live strip, never in a third faded line
> on the tile. No panel may invent its own tile size, type scale, locked look or live
> strip: a new panel is a new data list, not a new look. Panels are checked at 375 px with
> no inner horizontal scroll and at 100 % UI scale for the type scale floors (≥ 0.7rem on
> tiles). Every panel keeps stable `data-testid` hooks for its tiles and tabs (`<panel>-card-…`,
> `<panel>-tile-…`, `<panel>-tab-…`).

Why this rule: the road panel grew a second, taller look because nothing said panels must
match, and the owner read the result as two different games. One written rule stops the
same drift in Zones, Utilities and Services, which are all built by cheaper models.

---

## 12. Steps for Claude (one Sonnet session, no re-reading needed)

Do them in this order; each one leaves the game playable.

**Step A — text and data (no layout yet).**
Files: `src/data/roads.json`, `src/i18n/locales/en.json` (and the si/ta files left alone —
they may stay a subset).
- Add the optional `icon` object to all 12 types (section 6): `surface`, `marks`, and
  `group` for the Streets tab (section 7). Keep `_note` truthful.
- Add keys: `road.short.<id>` × 12, `road.tile.price`, `road.panel.capacity`,
  `road.panel.freeShort`.
Tests: extend the roads data test (12 types, every `icon.marks` value in the allowed set,
`group` only where the spec says) and the i18n key test (all 12 short names exist).

**Step B — the glyph component.**
Files: new `src/ui/RoadGlyph.tsx`, new `src/ui/RoadGlyph.test.tsx`.
- Pure SVG from the type: strip height by `widthCells`, fill by `color`, lane lines by
  `lanes`, arrow for `oneWay`, paving+dots for `lanes === 0`, extras from `icon.marks`.
- `aria-hidden="true"`; `data-width-cells`, `data-lanes`, `data-one-way`, `data-marks`.
Tests: one per type asserting those data attributes and the number of lane lines
(0 lanes → 0 lines, 1 → 1, 2 → 1 dashed, 4 → 3).

**Step C — panel markup.**
File: `src/ui/RoadPanel.tsx` only.
- Tiles become the terrain recipe: `<span class="road-glyph">` + `.terrain-name` +
  one `.road-tile-price` line. Remove the `.road-meta` lines and the `.road-swatch` bar.
- Group by `group` under `.terrain-groups` / `.terrain-group` / `h3` (reuse the terrain
  markup exactly, including the divider).
- Tooltip = full name (or "Unlocks at N residents") + five numbers (section 9).
- Live strip: hovered tile first, else armed type, else the hint. Keep `road-live`,
  `road-card-<id>`, `road-tab-<tab>`, `tool-panel`, `panel-close`.
- Sandbox: price always + "Free" tag.
Tests: update `e2e/phase2.spec.ts` only if needed (it asserts ids and `data-locked`, not
text — lines 60–65 should keep passing untouched). Add one Playwright check that hovering
a tile puts "veh/h" in `road-live`, and one that Sandbox shows a price on `road-card-street`.

**Step D — styles.**
File: `src/styles.css` (the `.road-*` block only; do not touch `.terrain-*` rules).
- `.road-glyph { display: block; line-height: 0; }`
- `.road-card` → `min-width: 50px` (drop 118px), `padding: 0.3rem 0.2rem`.
- `.road-tile-price { font-size: 0.72rem; }` — delete `.road-meta` and `.road-swatch`.
- Tab row at ≤ 480 px: `flex-wrap: wrap` on `.road-tabs` (or smaller chip padding) so the
  panel stops scrolling sideways at 375 px.
- Confirm with the browser at 1440 × 900 and 375 × 720; measure the tile box and the
  smallest font size, not just look.

**Step E — finish.**
`npm run lint`, `npm run typecheck`, `npm test`, `E2E_PORT=<free port> npm run test:e2e`;
one sentence in `docs/DECISIONS.md` if the owner approves the shared-panel rule; refresh
`docs/PROGRESS.md` (P2-B-12 and P2-B-13 can be closed). No commit without the owner's OK.

Risks worth knowing before starting: the shared `.terrain-tool` class means a change to
tile padding affects **both** panels (that is the point, but it means the terrain panel
must be re-checked after step D); and a road tile with three text rows at 0.72rem inside
`overflow: hidden` will clip instead of wrapping if `min-width` is left at 50 px for a long
short name.

---

## 13. Questions for the owner, and the answers applied

**Answers applied 2026-11-14 — all three are the recommended options:**

| # | Question | Applied answer |
| --- | --- | --- |
| Q1 | Tile names | **(a)** short tile name per type (`road.short.<id>`), full name in the tooltip and everywhere else |
| Q2 | Price on the tile | **(a)** price on every tile, Sandbox included with a "Free" tag; road tile ≈ 62 px tall, one text line more than a terrain tile |
| Q3 | Capacity wording | **(a)** "600 veh/h" via `road.panel.capacity` |

These were written in on the owner's instruction to "write them in". The owner did not name
an option, so they are Freebuff's recommendations, clearly marked as such in
`docs/specs/roads.md` aspect 5 and `docs/DECISIONS.md`. If the owner prefers (b) or (c) on
any row, the only affected places are: `road.short.*` keys and the tile markup (Q1); the
`.road-tile-price` line, the `freeShort` tag and the 62 px height (Q2); the
`road.panel.capacity` string and its tests (Q3). Nothing else changes.

**Q1. Short names on the tiles, or keep the full names and let them wrap?**
- (a) **Recommended:** add short tile names ("One-way", "Wide one-way", "Parking",
  "Trees", "Walking") and keep the approved full names in the tooltip and everywhere else.
  Tiles stay small and the panel reads at a glance.
- (b) Use the full names on the tiles and allow two lines. Honest, but tiles become ~90 px
  wide and the panel looks like the cards we are replacing.
- (c) Use the full names with an ellipsis. Cheapest, but "Wide one-way st…" and
  "Street with p…" are unreadable.

**Q2. Price on the tile, or only in the tooltip and live strip?**
- (a) **Recommended:** price on every tile, Sandbox included with a "Free" tag. The tile
  is then one text line taller than a terrain tile (~62 px vs 46 px), and comparing types
  works without hovering each one.
- (b) Keep the tiles exactly as short as a terrain tile (46 px) and show the price only in
  the tooltip and the live strip. Prettier grid, but the player must hover 12 tiles to
  compare prices — the reason P2-B-13 was reported.

**Q3. How should capacity read?**
- (a) **Recommended:** "600 veh/h" — short enough for the tooltip and the strip.
- (b) "600 vehicles an hour" — clearest in plain language, but long at 375 px.
- (c) "600 cars an hour" — friendliest, slightly wrong for buses and lorries.

---

## 14. Files touched by this prep

- **Created:** `docs/reviews/road-panel-ui-prep.md` (this file),
  `docs/prompts/claude-road-panel-ui.md` (paste-ready prompt for Claude),
  `docs/reviews/img/ui-terrain-1440.png`, `docs/reviews/img/ui-roads-1440.png`,
  `docs/reviews/img/ui-terrain-375.png`, `docs/reviews/img/ui-roads-375.png`.
- **Edited (additions only, nothing deleted or reworded):** `docs/specs/roads.md`
  aspect 5 (four PROPOSED lines + one REVIEW line), `docs/DECISIONS.md` (one PROPOSED
  entry).
- **Not touched:** anything under `src/`, `tests/`, `public/`, any config file,
  `docs/standards/FEATURE_STANDARD.md`, `docs/PROGRESS.md`, git history. Step 2.1 remains
  uncommitted.

## 15. What I did not check

- Cross-browser: only Chromium was used. Firefox and Safari were not opened.
- Touch: only a 375 px mouse pass; real finger taps and the panel on a phone were not
  tried.
- The armed/hover states were read from the 2.1 build as it is; nothing was built to
  prove the target layout, so the sketch is a design, not a screenshot of working code.
- FPS and the 384 map were not measured (not relevant to a panel layout).
