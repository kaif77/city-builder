# Maps & New City Wizard

Status: approved · Phase: 1 · Owner sign-off: ☑ 2026-11-13 · Related: [terrain](terrain.md), [game-modes](game-modes.md), [saves](saves.md), [city-styles](city-styles.md)

## 1. Purpose
Lets the player pick where and how to start a city: a map, a size, a starting style and a mode. Good maps give variety (coast, mountains, river) and replay value.

## 2. Core functionality
- Wizard in 3 steps: **1 Map** (carousel + grid of thumbnails, name, one-line description, tags), **2 Your city** (name, style pen, mode, difficulty, start year, size), **3 Start** (summary + Build here).
- Maps live in `maps.json`: `{id, nameKey, descKey, tags[], sizes[128|256|384], seed, heightmap, waterBodies, edgeConnections[], startHint}`.
- v1 ships 4 original maps; target 20 (`maps.json` grows).
- Edge connections: points where highways, rail and water meet the map edge (used by trade and traffic).
- Start year default 1950 (`balance.json → time.startYear`), range 1900–2000.
- Starting money by mode (`modes.json → <mode>.startMoney`): Sandbox ∞, Classic 100,000, Tough 50,000 (PROPOSED).
- City name: 1–32 characters; default from a name generator in the chosen language.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Empty name | `msg.city.nameEmpty` → "Give your city a name." |
| Name longer than 32 characters | `msg.city.nameLong` → "That name is too long (32 letters max)." |
| Size not offered by the map | Option hidden; no message |
| Locked map (Scenarios only) | `msg.lock.scenario` → "Finish {scenario} to unlock this map." |
| Not enough storage for a new save | `msg.save.noSpace` → "Your browser storage is full. Delete or export a city first." |

## 4. Edge cases
- Starting a new city with unsaved changes: ask "Save your city first?" (Cancel / Don't save / Save).
- Same name as an existing city: allowed; album shows date to tell them apart.
- Very small screens: wizard becomes a single scrolling column.
- Map file fails to load: fall back to the next map and show `msg.map.loadFailed`.

## 5. Controls & UI
Arrow keys or swipe to change map; Enter = next; Esc = back. Tags as chips. Preview thumbnail is a rendered top view.

## 6. Feedback
Map card bounces in; loading screen shows a paper-style map thumbnail, staged progress text ("Shaping the land", "Placing water", "Getting ready") and rotating tips in our own words.

## 7. Effects on other systems
Sets terrain, water, edge connections (trade, traffic), start money, start year (eras, chronicle), mode rules, default style.

## 8. Game balance
Hard maps (mountains, islands) give a bonus start money of +20 % (PROPOSED) to offset terrain costs. Exploit: restarting to reroll a seed — not an issue (maps are fixed).

## 9. Game modes
All modes use the wizard. Scenarios skip steps 1–2 (map and rules are fixed).

## 10. Data & saving
Save stores `mapId`, `mapVersion`, `size`, `seed`, `startYear`, `mode`, `difficulty`, `styleDefault`. If a map's version changes, old saves keep their own copy of the terrain.

## 11. Undo/redo
Not applicable - the wizard creates a new city; Back buttons step through the wizard instead.

## 12. Performance
Map thumbnails are pre-rendered images (< 60 KB each). Loading a 384 map < 8 s on a mid laptop, < 15 s on a phone on Low.

## 13. Platforms & inputs
Mouse, keyboard, touch. Gamepad: d-pad selects, A confirms (optional).

## 14. Languages & accessibility
Map names and descriptions translated. Tags have icons plus text.

## 15. Stability & errors
If generation fails, return to step 1 with a message; never create a half-made save.

## 16. Art & assets
Thumbnail per map and size; loading illustration; licences in `ASSETS.md`.

## 17. Testing
- Given the wizard, When a name is empty and Next is pressed, Then `msg.city.nameEmpty` shows.
- Given a 33-character name, Then `msg.city.nameLong` shows.
- Given each map × size, When Build here, Then a city loads with that terrain and edge connections (one test per variant row).
- Given unsaved changes, When New City, Then the save prompt appears.
- Given storage full, When Build here, Then `msg.save.noSpace` shows and no save is made.
- Lifecycle: one test per transition.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

**Built and tested 2026-11-14 (Phase 1 slice):** 3-step wizard, four maps × sizes, name/size/lock/storage validation, start bonus, unsaved-changes prompt, loading screen with staged text and tips, generation failure back to step 1. Tests: `src/engine/mapGen.test.ts`, `src/engine/wizard.test.ts`, `tests/e2e/phase1.spec.ts`. Thumbnails are drawn at runtime from the generated land (not pre-rendered image files).

## 19. Variants

| Map (our names, PROPOSED) | Tags | Sizes | Start bonus |
| --- | --- | --- | --- |
| Green Valley | river, flat | 128/256/384 | 0 % |
| Tea Slopes | hills | 128/256/384 | +20 % |
| Coral Bay | coast | 128/256/384 | +10 % |
| Twin Lakes | lakes | 128/256 | +10 % |

## 20. Lifecycle

```text
Closed ─▶ Step1 Map ─▶ Step2 City ─▶ Step3 Start ─▶ Loading ─▶ Playing
              ◀──Back──    ◀──Back──        │
                                            └─fail─▶ Step1 (error)
```

| From | To | Condition | Blocked by |
| --- | --- | --- | --- |
| Step1 | Step2 | Map chosen | locked map |
| Step2 | Step3 | Name valid | invalid name |
| Step3 | Loading | Build here | storage full |
| Loading | Playing | Generation ok | — |
| Loading | Step1 | Generation failed | — |

## 21. Combinations & conversions
A city cannot change map later. Size cannot grow in v1 (map expansion tiles are a progression feature, see [progression](progression.md)).

## Out of scope
Random map generator for players (map editor covers custom maps); real-world maps.

## Open questions
1. ~~Starting money~~ — approved 2026-11-13: Classic 100,000, Tough 50,000, Sandbox unlimited.
2. ~~Which 4 maps first~~ — approved: Green Valley, Tea Slopes, Coral Bay, Twin Lakes.
3. ~~Map expansion tiles~~ — decided 2026-11-13: later; the whole map is open in v1.
