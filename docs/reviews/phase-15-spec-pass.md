# Phase 15 — spec pass (2026-11-19)

> **Answered 2026-11-19:** the owner took every recommendation ("all recommended") on all 39 questions below. The
> nine specs are marked **approved** and the phase is split into **15A** (tutorial, settings, audio, accessibility,
> graphics presets, photo mode, day/night polish) and **15B** (weather, tourism, walk, drive — Claude-only). The
> answers are recorded per spec in each spec's §18 and in `docs/DECISIONS.md`. Nothing is built.

Nine of Phase 15's eleven specs are **drafts**: `tutorial`, `audio`, `accessibility`, `graphics-settings`,
`photo-mode`, `seasons-weather`, `tourism`, `walk-mode`, `drive-mode`. `languages` and `day-night` are approved
(and day/night's clock and dusk visuals already exist). Per `AGENTS.md` the phase cannot be built until the nine
are complete, checked against the engine, and approved by the owner.

This pass did three things: it read every draft in full, checked each claim against the code, and marked every
row that cannot be built as written with **REVIEW** in the spec. Nothing under `src/` was touched. The owner's
answers to the numbered questions below are the approval the specs are waiting for.

## What the engine already has (checked 2026-11-19)

| System | Reality today |
| --- | --- |
| Preferences | `src/prefs.ts` stores `language` and `uiScale`; **`uiScale` is never applied anywhere** |
| Settings | `SettingsModal` has the language picker only; no audio, graphics or controls sections |
| Graphics | `src/render/quality.ts → detectQuality` gives **`low` or `high`** only, with a `?quality=` URL override; shadows follow it; no settings UI, no MSAA/LOD/particle controls |
| Audio | **No audio code at all**; only `soundKey` strings on badge data |
| Day/night | Clock, smooth dusk and the day/night visuals are built (Phase 8) |
| Tutorial | No tutorial system; the feed, advisors and quests exist as hooks |
| Keys | `src/data/hotkeys.json` is the single key map (`system.hideUi` = **H** already hides the UI); Esc is fixed (`system.cancel`) |
| Weather | No weather or season system; `power.json` already has `wind` and `solar` fields; drought exists (`water.json`) and is Tough-only |
| Tourism | No hotels, visitors or tourism income; landmarks, parks, heritage and land value exist; **rail, harbour and airport are Phase 11B and unbuilt** |
| Walk | `population.ts` keeps **counts, not citizens**; no character models, no pedestrian agents, no physics |
| Drive | Traffic draws **eleven vehicle kinds**; **no physics dependency** in `package.json` |
| Photo mode | Orbit camera only; no free camera, no post-processing |

## Gaps marked REVIEW

1. **Tutorial** — none of the ten steps has a detection hook yet; each needs one trigger in data (`tutorial.json`).
2. **Audio** — everything is new; the mute key in the spec (**M**) is already **Budget** in `hotkeys.json`.
3. **Accessibility** — the 85–130 % UI scale is stored but not applied; colour modes must reach `layers.ts` and the
   zone/ghost palettes; key remapping can drive `hotkeys.json` but Esc must stay fixed (already in the spec).
4. **Graphics** — the four-preset table asks for Ultra shadows, MSAA levels and LOD distances the renderer does
   not expose; today it is a two-way switch. A preset UI over the existing switch is the honest v1.
5. **Photo mode** — depth of field and LUT filters need a post-processing pass that does not exist; the spec's
   key (**P**) is pause and **F12** is the browser's. §2's "H hides UI in normal play" is already true.
6. **Seasons & weather** — no system exists; the effect table needs hooks in `power.json` (solar/wind), traffic
   speed, pollution and tourism. Climate per map is not in `maps.json`.
7. **Tourism** — hotels and visitors do not exist, and **the access term (rail / harbour / airport) depends on
   Phase 11B, which is not built**. A v1 needs a road/highway-only access rule.
8. **Walk mode** — "citizens walk around you" cannot be simulated: the engine keeps counts, not citizens. The key
   **G** is `road.shape`. A character model and animation do not exist.
9. **Drive mode** — Rapier is a new dependency (~1.5 MB wasm) for a mode with no other physics; the eleven drawn
   vehicle meshes can carry the car picker instead.

## The question list (owner answers needed)

Each question gives the recommended option first. Answering "all recommended" signs every spec number below.

### Scope and builder
1. **Split the phase?** Phase 15 is eleven specs, two of them (walk, drive) the largest in the game.
   *(a)* Split: **15A** = tutorial, settings, audio, accessibility, graphics presets, photo mode, day/night polish;
   **15B** = seasons & weather, tourism, walk, drive. *(b)* Build all eleven in one phase. *(c)* Another split.
   **Recommended: (a).**
2. **Who builds walk and drive?** `AGENTS.md` marks them Claude-only; the owner's Freebuff hand-off rule allows a
   non-Claude builder that writes tests and marks the work unreviewed.
   *(a)* Keep Claude-only. *(b)* Freebuff builds with tests, Claude reviews. **Recommended: (a) for 15B.**
3. **Approve the nine specs after these answers** in one go, or spec by spec? *(a)* One go after the answers.
   *(b)* Approve 15A's specs now and 15B's later. **Recommended: (a).**

### Tutorial
4. **Approve the ten steps** (look around → street → homes → power → water + sewage → speed → budget → school →
   approval → style pen)? **Recommended: yes.**
5. **Where it shows by default:** first Classic, Tough or Sandbox city, hidden in scenarios? **Recommended: yes**
   (all free-play, hidden in scenarios, restartable from Settings).
6. **"Show me" depth:** pulse the matching toolbar button **and** open its panel, or pulse the button only?
   **Recommended: pulse + open the panel**, one level deep.
7. **Guide art:** reuse an existing advisor persona's portrait, or commission/draw a new one?
   **Recommended: reuse** (no new art).

### Audio
8. **Music and effects source:** licensed CC0 packs (recorded in `ASSETS.md`), commissioned tracks, or generated
   tones? **Recommended: licensed CC0 packs** for music and effects; no commission budget.
9. **Engine:** the browser's Web Audio API directly, or Howler.js as the spec says?
   **Recommended: Web Audio directly** (one less dependency, enough for four channels).
10. **Mute key:** `M` is already **Budget**. *(a)* `Shift+M`. *(b)* Settings only. **Recommended: (a).**
11. **Ambience:** simple loops that fade with zoom, or true positional audio? **Recommended: simple loops.**
12. **Approve the channel defaults** (master 100, music 70, effects 100, ambience 80) and the **15 MB** total
    audio budget. **Recommended: yes.**

### Accessibility
13. **Colour-blind scope:** overlays, zones and the green/red preview get safe palettes **and** patterns; the rest
    of the UI keeps its colours. Or re-theme the whole interface? **Recommended: overlays + patterns only.**
14. **UI scale:** apply the stored 85–130 % to the HUD and panels (not the 3D view). **Recommended: yes.**
15. **Remappable keys:** every entry in `hotkeys.json` except Esc. **Recommended: yes.**
16. **Keyboard-only scope:** menus, HUD and panels are reachable; placing on the 3D map still needs a pointer;
    screen-reader play of the map stays out of scope. **Recommended: yes.**

### Graphics
17. **Presets:** three (Low / Medium / High) over today's switch, or four with an Ultra that needs new art work?
    **Recommended: three.**
18. **First-launch pick:** today's capability check (`detectQuality`), or a timed benchmark?
    **Recommended: capability check.**
19. **Auto-drop** a preset when FPS stays under 25 for 10 s (once per session, with a toast, can be turned off)?
    **Recommended: yes.**
20. **Controls in v1:** shadows, resolution scale (0.5–2×), LOD distance, particles, show FPS; skip MSAA
    switching (it needs a renderer restart) and distance blur. **Recommended: yes.**

### Photo mode
21. **Key:** `Shift+P` (P is pause, H already hides the UI, F12 is the browser's). **Recommended: `Shift+P`.**
22. **Cut depth of field in v1**; keep five colour filters as a canvas tint; 2× capture on desktop only.
    **Recommended: yes.**
23. **Saving:** a PNG download; the phone share sheet comes later. **Recommended: download.**

### Seasons & weather
24. **Effects on by default**, with a cosmetics-only toggle in Settings? **Recommended: yes.**
25. **Seasons follow the game calendar month**, rather than a fixed season setting. **Recommended: calendar.**
26. **Climate per built-in map** (a small table: cold / temperate / tropical), custom maps temperate.
    **Recommended: yes.**
27. **Approve the six-state table** in §19 (solar, wind, traffic, pollution and the two "other" effects).
    **Recommended: yes.**

### Tourism
28. **Access in v1:** highway and road links only; rail, harbour and airport multipliers arrive with Phase 11B.
    **Recommended: yes.**
29. **Hotels:** two in v1 (guesthouse 20 beds / 3,000; hotel 120 / 12,000) and the grand hotel later?
    **Recommended: two.**
30. **Income guardrail:** tourism stays a bonus, capped near **15 %** of city income. **Recommended: yes.**
31. **Visitors:** aggregate daily counts plus a few decorative tour buses, not individual visitor agents.
    **Recommended: yes.**

### Walk mode
32. **Simulation while walking:** pause the clock automatically, or keep running at ×1?
    **Recommended: pause automatically** (calmer, cheaper, no disaster mid-walk).
33. **People around you:** ambient decorative walkers near the player only, not linked to population.
    **Recommended: yes.**
34. **Controls:** keyboard/mouse and touch; no jump; gamepad later. **Recommended: yes.**
35. **Key:** `F3` (G is road shape). **Recommended: `F3`.**

### Drive mode
36. **Physics:** kinematic road-following (no new dependency) rather than Rapier?
    **Recommended: kinematic**, with slope following and a hard reset for falls.
37. **Cars:** reuse the eleven drawn vehicle meshes plus a colour choice, rather than new models?
    **Recommended: reuse.**
38. **Car list:** the six in §19 (mapped onto the existing meshes) or three in v1? **Recommended: six.**
39. **Walk ↔ drive switch:** cut in v1, two separate modes? **Recommended: cut.**

## Not blocking, noted for the build

- The day/night spec is approved and its visuals exist; Phase 15 only needs the photo-mode time override to leave
  the simulation alone.
- `languages` stays English-only until the MVP; every new string in Phase 15 is still an i18n key.
- The reference comparison for Phase 15 will need the same "limit stated up front" note the Phase 14 one carries.
