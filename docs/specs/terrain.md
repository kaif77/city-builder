# Terrain & Terrain Editing

Status: approved · Phase: 1 · Owner sign-off: ☑ 2026-11-13 · Related: [maps-new-city](maps-new-city.md), [roads](roads.md), [road-structures](road-structures.md), [buildings](buildings.md), [map-editor](map-editor.md)

## 1. Purpose
The ground the city stands on: hills, valleys, rivers, lakes and coast. Players can reshape it to make room, add water features or create scenic spots. Slopes matter: they change what can be built and how much it costs.

## 2. Core functionality
- Height grid: one height value per cell corner; map sizes 128, 256, 384 cells; 1 cell = 8 m (PROPOSED, `balance.json → terrain.cellMeters = 8`).
- Ten ground types: grass, forest floor, sand, rock, snow, marsh, farmland, clay, gravel, wetland (`terrain.json → types[]`). Type affects build cost multiplier and tree growth.
- Water: a global sea level plus per-body water level (lakes, rivers). Water fills cells whose height is below the body's level.
- Tools (Terrain panel, key `\`):

| Tool | Effect | Cost rule |
| --- | --- | --- |
| Raise | Lifts ground under the brush | `terrain.cost.perCubicMetre` × volume moved (PROPOSED ¢1 per m³), charged continuously while the brush is held |
| Lower | Lowers ground | same |
| Level | Flattens to the height where the drag started | same |
| Smooth | Averages neighbour heights | 50 % of raise cost |
| Slope | Makes a straight ramp between press and release points | same as raise |
| Flat lot | Stamps a level rectangle 1×1 to 32×32 | same |
| Pond / Lake | Digs and fills with water | dig volume + `terrain.cost.waterFill` per m² |
| Canal | Width 1 or 2 cells, follows the drag | per metre (`terrain.cost.canalPerMetre`) |
| Drain water | Removes a water body to its bed height | per m² |
| Beach | Sand slope at a shoreline | per m² |
| Hill / Mountain | One-click stamp with procedural erosion | fixed price per stamp |
| Erosion | Runs erosion on the brush area | per second |

- Brush: size S/M/L/XL (8, 16, 24, 48 m), strength 0–100 %, soft or hard edge (`terrain.brush.*`).
- Slope rules for building (`terrain.slope.*`): ≤ 8 % builds as flat; 8–20 % building on a plinth, cost × 1.25; 20–35 % building with a lower floor, cost × 1.5; > 35 % no buildings.
- Live label while brushing: "Raise +2.6 m · ≈ 299/s · M · 50 %", and blockers if any.
- Terrain generation runs in a Web Worker.

## 3. Validation

| Blocked case | Rule | Message key → English |
| --- | --- | --- |
| Brushing under a building | Cells under any building are locked | `msg.terrain.heldBy` → "Can't move the ground here: held by {list}." |
| Brushing under a road | Road cells locked (roads must be rebuilt) | same message, list includes "road" |
| Not enough money | Stop the stroke when money hits zero (Classic/Tough) | `msg.money.notEnough` → "Not enough money for this. You need {cost}." |
| Outside the map | Brush clipped to map bounds | none (silent clip) |
| Raise above max height | `terrain.maxHeight` = 400 m (PROPOSED) | `msg.terrain.tooHigh` → "That's as high as the land goes." |
| Lower below min | `terrain.minHeight` = −60 m | `msg.terrain.tooDeep` → "That's as deep as you can dig." |
| Water body would flood buildings | Lake/pond fill refused if water would reach a building | `msg.terrain.wouldFlood` → "Water here would flood {name}. Move it or dig elsewhere." |
| Canal across a road | Refused unless a bridge is placed first | `msg.terrain.canalRoad` → "A canal can't cut a road. Build a bridge first." |
| Locked tool | Hill/Mountain stamps locked below 500 residents in Classic/Tough | `msg.lock.population` → "Unlocks at {n} residents." |

## 4. Edge cases
- Brush half over a building: only the free cells change; the label lists the blocker.
- Lowering ground next to a building creates a cliff; the game adds a retaining wall automatically (cost included).
- Removing water under a bridge: bridge stays, becomes a viaduct visually.
- Water body draining into a lower area: water level is per body, so no automatic flooding in v1.
- Editing during a disaster: allowed; ruins count as buildings (blocked).
- Save while dragging: the stroke is committed up to the last frame.
- Esc mid-drag: stops the stroke; what was done stays (and can be undone as one step).
- Zero-volume stroke (Level on flat ground): no cost, no undo step.

## 5. Controls & UI
- Open: Terrain button or `\`. Elevation view toggle: Shift+`\` (contours every 5 m, bold every 25 m).
- Brush size: `[` `]`, Shift+wheel smooth; strength: Shift+`[` `]` or Alt+wheel.
- Hold LMB and drag to apply; Shift+LMB = straight stroke; Ctrl = 1 m steps; Alt+LMB = height eyedropper.
- RMB or Esc puts the tool away.
- Touch: one-finger drag paints, two fingers move the camera; size and strength sliders in the panel.

## 6. Feedback
- Brush ring on the ground; colour shows action (green raise, orange lower, blue water).
- Live label with height change, cost per second and blockers.
- Soft dust particles while raising; water ripples when filling; ground sound loop.
- Money counter ticks down during the stroke.

## 7. Effects on other systems
- Roads: follow terrain; steep stretches refused ([roads](roads.md)).
- Buildings: slope tier changes cost and model base ([buildings](buildings.md)).
- Water: lakes and rivers raise land value nearby ([land-value](land-value.md)); water intakes need water ([water](water.md)).
- Garbage trucks and traffic need bridges over new canals ([garbage](garbage.md), [traffic](traffic.md)).
- Pathfinding graphs rebuilt for affected chunks.

## 8. Game balance
- Terraforming should be useful but not free: a 100×100 m flat lot costs about one small house (PROPOSED).
- Exploit: raise then undo to get refunds at a different price → undo refunds exactly what was charged.
- Exploit: creating land value with lakes everywhere → lake land-value bonus capped per cell.

## 9. Game modes

| Mode | Difference |
| --- | --- |
| Sandbox | Free, no locks |
| Classic | Costs as listed |
| Tough | Costs × 1.25 (`modes.json` `buildCostMult`, one number shared with roads). **Changed from × 1.5 by the owner on 2026-11-15**; the old key `modes.tough.terrainCostMult` no longer exists. |
| Scenarios | Per scenario: may disable terrain tools |

## 10. Data & saving
`world.heights: Float32Array (size+1)²`, `world.types: Uint8Array size²`, `world.water: { id, level, cells: RLE }[]`. Saved compressed. Save version field `saveVersion`; migrations add new terrain types as grass.

## 11. Undo/redo
Each stroke = one undo step, storing the changed height patch and money spent. Undo restores heights and refunds the exact amount. Undo blocked if a building or road was placed on the changed cells afterwards (`msg.undo.blockedByLater` → "Can't undo: something was built here since.").

## 12. Performance
- Brush update ≤ 2 ms per frame on 384×384; mesh rebuild only for touched 32×32 chunks.
- Phone on Low: brush preview at half resolution, erosion runs in the worker in slices.
- Terrain generation of a 384 map < 4 s in the worker.

## 13. Platforms & inputs
Desktop mouse + keyboard (full); touch (paint with one finger, sliders for size/strength); gamepad not supported for terrain in v1. Chrome, Edge, Firefox, Safari.

## 14. Languages & accessibility
All labels via i18n keys. Brush colours also use a pattern (stripes for lower) for colour-blind players. Hotkeys remappable.

## 15. Stability & errors
- Worker crash during generation: retry once, then show "Couldn't build the land. Try again." and return to the map picker.
- NaN heights: clamp and log to crash reporting.
- Autosave never runs mid-stroke.

## 16. Art & assets
Terrain shader with blended ground types, cliffs and retaining walls (3 LODs: full, simplified, flat-colour far chunks). Water shader with shore foam. Sounds: digging, filling. Licences in `ASSETS.md`.

## 17. Testing
- Given flat ground, When Raise is held for 1 s with M brush at 50 %, Then height rises by the configured amount and money drops by volume × price.
- Given a house on a cell, When Raise is brushed over it, Then that cell does not change and `msg.terrain.heldBy` lists "house".
- Given a road cell, When Lower is brushed, Then the road cell is unchanged.
- Given money 0 in Classic, When a stroke starts, Then it stops and `msg.money.notEnough` shows.
- Given max height reached, When Raise continues, Then height stays and `msg.terrain.tooHigh` shows once.
- Given a lake that would reach a building, When Lake is placed, Then it is refused with `msg.terrain.wouldFlood`.
- Given a canal drag across a road, Then refused with `msg.terrain.canalRoad`.
- Per variant: one test per tool row in aspect 19 (Raise, Lower, Level, Smooth, Slope, Flat lot, Pond, Lake, Canal, Fill, Beach, Hill, Mountain, Erosion) checking shape and cost.
- Per slope tier: Given slope 5 %, 15 %, 30 %, 40 %, When a house is placed, Then cost × 1, 1.25, 1.5, refused.
- Undo: Given a stroke, When Undo, Then heights and money are restored exactly; Given a house built after, When Undo, Then refused with `msg.undo.blockedByLater`.
- Lifecycle: test each transition in aspect 20.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. Not built yet.

**Built and tested 2026-11-14 (Phase 1 slice):** all 14 tools, brush sizes/strength/edge, every blocked case, money rules per mode, one-stroke undo with exact refund, Ctrl 1 m steps, Shift straight stroke, Alt height eyedropper, elevation view. Tests: `src/engine/terrainEditor.test.ts`, `src/engine/preview.test.ts`, `src/engine/world.test.ts`, `tests/e2e/phase1.spec.ts`. Not yet: retaining-wall visuals and terrain LODs (no buildings yet; speed target met without LODs), dust/ripple particles and sounds.

**Rename 2026-11-14 (owner):** the tool called "Fill water" in the approved draft is now **Drain water** everywhere the player sees it, because "fill" read as "add water". Behaviour, rules and data ids (`fill-water`, `terrain.tool.fillWater`) are unchanged.

## 19. Variants

| Tool | Shape | Size range | Cost rule | Blocked by |
| --- | --- | --- | --- | --- |
| Raise | brush | 8–48 m | per m³ | buildings, roads |
| Lower | brush | 8–48 m | per m³ | buildings, roads |
| Level | brush | 8–48 m | per m³ | buildings, roads |
| Smooth | brush | 8–48 m | 50 % per m³ | buildings, roads |
| Slope | line | any | per m³ | buildings, roads |
| Flat lot | rectangle | 1×1–32×32 cells | per m³ | buildings, roads |
| Pond | brush | 8–24 m | dig + fill | flooding buildings |
| Lake | area | up to 64×64 cells | dig + fill | flooding buildings |
| Canal | line | width 1–2 cells | per metre | roads without bridge |
| Drain water | area | one water body | per m² | — |
| Beach | brush at shore | 8–24 m | per m² | buildings |
| Hill | stamp | 64–128 m | fixed | buildings, roads |
| Mountain | stamp | 128–256 m | fixed | buildings, roads |
| Erosion | brush | 16–48 m | per second | buildings, roads |

Ground types (10): grass, forest floor, sand, rock, snow, marsh, farmland, clay, gravel, wetland, each with `buildCostMult` and `treeGrowth` in `terrain.json`.

## 20. Lifecycle

```text
Untouched ──brush──▶ Editing ──release──▶ Committed ──undo──▶ Untouched
                         │                     │
                         └──money runs out──▶ Committed (partial)
Committed ──later build on cells──▶ Locked for undo
```

| From | To | Condition | Blocked by | Money / people |
| --- | --- | --- | --- | --- |
| Untouched | Editing | Tool held on valid cells | buildings, roads, bounds | Charged per frame |
| Editing | Committed | Release / Esc / tool switch | — | Total recorded for undo |
| Editing | Committed (partial) | Money hits 0 | — | Stops charging |
| Committed | Untouched | Undo | later builds | Exact refund |
| Committed | Locked | Building placed on changed cells | — | — |

## 21. Combinations & conversions
- Lake next to a river: separate water bodies unless their levels match; then they merge.
- Canal crossing a canal: forms a junction, same level.
- Beach on a lake shore: allowed; on a river shore: allowed.
- Flat lot then zone: zone uses the flat lot height.

## Out of scope
Underground caves, dynamic water flow simulation, tides, volcanoes erupting.

## Open questions
All four were **approved as drafted by the owner on 2026-11-13**:
1. ~~Cell size~~ — 8 m.
2. ~~Terrain cost~~ — 1 per m³ moved; Tough × 1.25 (was × 1.5 when approved on 2026-11-13; the owner moved Tough to one shared `buildCostMult` of 1.25 on 2026-11-15, see DECISIONS).
3. ~~Hill/mountain lock~~ — unlocks at 500 residents in Classic/Tough.
4. ~~Height limits~~ — max 400 m, min −60 m.
