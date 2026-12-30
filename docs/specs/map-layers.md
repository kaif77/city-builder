# Map Layers (Overlays)

Status: approved · Phase: 4 (utilities layers), 6, 7 · Owner sign-off: ☑ 2026-11-17 · Related: every system spec

## 1. Purpose
Overlays colour the map to show one topic at a time (power, traffic, smog…) with a headline number and a plain sentence that explains what to do.

## 2. Core functionality

**Changed 2026-12-28 (play-test 20k, owner's answers):** every legend word has its colour, and no two words or colours of a legend are the same. An empty street is "Clear". The Air layer also colours homes and draws wind arrows.
- `layers.json`: `{id, nameKey, metric(), legend[], textKeys, buildShortcut?}`.
- 19 layers: Building info, Power, Water, Sewage, Traffic jams, Transport, Air pollution, Dirty water, Garbage, Approval, Police, Fire, Health, Education, Parks, District styles, Land value, Elevation, Eras & heritage.
- **Phase 4 builds six of them** (owner-approved 2026-11-17): **Power, Water, Sewage, Garbage, Air pollution
  (Smog) and Dirty water**, plus the layer card list and the `I` key that opens it. The other thirteen are listed
  with their own phases in aspect 19 and are not built now; the card list shows only what exists.
- Each shows a left card: headline ("15 of 137 homes in smog"), legend, sentence, pins on the worst spots, optional "Build …" button.
- Tools auto-show related layers (e.g. Power layer while placing a power plant; contours while terraforming).

## 3. Validation
Not applicable - view only.

## 4. Edge cases
Layer open during load: shows after first sim tick. Two layers: only one at a time.

## 5. Controls & UI
`I` opens Layers; click a card; Esc closes; scroll for more cards.

## 6. Feedback
Smooth 200 ms fade; pins pulse.

## 7. Effects on other systems
Reads only.

## 8. Game balance
Not applicable.

## 9. Game modes
Same.

## 10. Data & saving
Last open layer saved as a UI preference.

## 11. Undo/redo
Not applicable.

## 12. Performance
Layers rendered as a ground texture at 128² resolution; ≤ 2 ms to switch.

## 13. Platforms & inputs
All.

## 14. Languages & accessibility
Colour-blind-safe ramps plus patterns; every legend has text.

## 15. Stability & errors
If a metric fails, card shows "No data yet".

## 16. Art & assets
Ramps, pins, icons.

## 17. Testing
- Per layer (19 variants), Given known inputs, Then the headline number and legend match.
- Given colour-blind mode, Then patterns appear.
- Given a placement tool, Then the related layer auto-shows.

## 18. Documentation & sign-off
Status approved. Owner sign-off ☑ 2026-11-17, as written: Phase 4 builds the six utility layers (Power, Water,
Sewage, Garbage, Smog, Dirty water) with a headline number, legend and one plain sentence each; the other layers
belong to Phases 6, 7 and 11.

## 19. Variants
One row per layer listed in aspect 2; each defines metric, legend steps, sentence key and optional build shortcut in `layers.json`.

**Built in Phase 4** (the other layers keep their rows and stay unbuilt until their phase):

| Layer | Metric (headline) | Legend | Built |
| --- | --- | --- | --- |
| Power | buildings without power, of the total | 5 steps: supplied → cut off | Phase 4 |
| Water | buildings without water | 5 steps | Phase 4 |
| Sewage | buildings with no sewage | 5 steps | Phase 4 |
| Garbage | t/day produced vs collected, landfill days left | 5 steps | Phase 4 |
| Air pollution (Smog) | homes in smog | 5 steps + wind arrow | Phase 4 |
| Dirty water | km of dirty water, homes on it | 5 steps | Phase 4 |
| Traffic jams, Transport, Approval, Police, Fire, Health, Education, Parks, District styles, Land value, Elevation, Eras & heritage, Building info | their own metrics | — | Phases 6, 7, 11, 13 |

## 20. Lifecycle
Closed → Open (one layer) → Closed.

| From | To | Condition |
| --- | --- | --- |
| Closed | Open | I or card click |
| Open | Closed | Esc / same card |

## 21. Combinations & conversions
Not applicable - one at a time.

## Out of scope
Custom player-made layers.

## Open questions
None.
