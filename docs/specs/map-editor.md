# Map Editor

Status: draft · Phase: 14 · Owner sign-off: ☐ · Related: [terrain](terrain.md), [maps-new-city](maps-new-city.md), [saves](saves.md)

## 1. Purpose
Players create their own maps (terrain, water, resources, edge connections, start conditions) and share them as files.

## 2. Core functionality
- Separate editor mode using terrain tools (free), resource painter (ore, oil, farmland, forest), edge connection points, start money/year, name/description/tags, thumbnail.
- Export `.map` file; import adds to the New City map list (marked "custom").
- Size choice 128/256/384.

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| No edge road connection | `msg.editor.needsEdge` → "Add at least one road connection at the map edge." |
| Empty name | `msg.editor.nameEmpty` → "Give the map a name." |
| Bad import file | `msg.editor.badFile` → "That file isn't a map." |

## 4. Edge cases
Imported map from a newer version: `msg.save.tooNew`. Huge water-only map: allowed if edge connection exists.

## 5. Controls & UI
Main menu → Map editor; terrain toolbar + resources + connections; Test play button.

## 6. Feedback
Same as terrain; validation checklist panel.

## 7. Effects on other systems
Maps list.

## 8. Game balance
Not applicable - player content.

## 9. Game modes
Custom maps playable in Sandbox/Classic/Tough.

## 10. Data & saving
`.map` = heights, types, water, resources, edges, meta, version.

## 11. Undo/redo
Full undo/redo per stroke (100 steps).

## 12. Performance
As terrain.

## 13. Platforms & inputs
Desktop recommended; touch supported.

## 14. Languages & accessibility
Map text is user text (not translated).

## 15. Stability & errors
Autosave editor work every minute.

## 16. Art & assets
Uses terrain assets.

## 17. Testing
- Given no edge connection, When export, Then `msg.editor.needsEdge`.
- Given export then import, Then the map appears and a city starts on it.
- Per size (variants), export/import round-trip.

## 18. Documentation & sign-off
Status draft. Owner sign-off ☐.

## 19. Variants

| Size | Max file size |
| --- | --- |
| 128 | 1 MB |
| 256 | 3 MB |
| 384 | 6 MB |

## 20. Lifecycle
New → Editing → Valid → Exported; Imported → Listed.

| From | To | Condition |
| --- | --- | --- |
| Editing | Valid | checklist passes |

## 21. Combinations & conversions
A city save can be turned into a map (terrain only) (PROPOSED).

## Out of scope
Online map sharing hub.

## Open questions
1. Allow converting a city into a map?
