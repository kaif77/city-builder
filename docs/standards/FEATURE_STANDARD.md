# Feature Standard

Every game feature gets one spec file in `/docs/specs/`. A spec is **complete** only when all 21 aspects below are filled, in this order, with the headings exactly as written. If an aspect truly does not apply, write `Not applicable - <reason>`. Never leave a heading empty.

Written for a non-programmer owner: plain language, short sentences, numbers in tables.

## The 21 aspects

| # | Heading | What it must contain |
| --- | --- | --- |
| 1 | Purpose | Why the feature exists and what the player gets from it, in 2–4 sentences. |
| 2 | Core functionality | How it works, step by step. **Every number lives in a config file** (`/src/data/*.json`); name the file and key. |
| 3 | Validation | Every case the game must block, the rule that blocks it, and the **exact player message** (as an i18n key plus the English text). |
| 4 | Edge cases | Unusual but legal situations and what happens. Use the checklist below. |
| 5 | Controls & UI | Buttons, panels, hotkeys, mouse and touch gestures, tooltips. |
| 6 | Feedback | What the player sees, hears and feels: visuals, animation, sound, toasts, feed posts. |
| 7 | Effects on other systems | Which other features read or change this one, in both directions. |
| 8 | Game balance | Costs, rewards, tuning ranges, and known **exploits** with the fix. |
| 9 | Game modes | Differences in Sandbox, Classic, Tough and Scenarios. |
| 10 | Data & saving | The saved data shape (schema), save version, and migration notes. |
| 11 | Undo/redo | What can be undone, how far back, and what cannot (and why). |
| 12 | Performance | Budget on a 384×384 map with 3,000 buildings, and on a phone set to Low graphics. |
| 13 | Platforms & inputs | Desktop mouse and keyboard, touch, gamepad (where relevant), browsers. |
| 14 | Languages & accessibility | Translatable text, colour-blind safety, UI scale, keyboard-only use. |
| 15 | Stability & errors | What can go wrong at runtime and how the game recovers without losing the city. |
| 16 | Art & assets | Models, textures, icons, sounds; detail bar; **3 levels of detail (LODs)**; licence logged in `ASSETS.md`. |
| 17 | Testing | Tests in **Given / When / Then** form: one per rule, per validation item, per variant, per lifecycle transition. |
| 18 | Documentation & sign-off | Status (draft / approved / built / tested), owner sign-off line, links. |
| 19 | Variants | A table with **one row per type**, each with its own values. |
| 20 | Lifecycle | Every state as a simple text diagram, plus a transitions table: from, to, condition, what blocks it, downgrades, and what happens to people, money and vehicles inside. |
| 21 | Combinations & conversions | What happens when types meet (e.g. two road types join) and how one type upgrades or converts into another. |

After aspect 21 every spec ends with two sections: **Out of scope** and **Open questions**.

## The cross-cutting rule

**Aspects 3 (Validation), 11 (Undo/redo), 12 (Performance) and 17 (Testing) apply to every variant row (aspect 19) and every lifecycle transition (aspect 20), not only to the feature as a whole.** A spec that validates "roads" but not "tunnel under water" or "bridge over a slope" is incomplete.

## Edge-case checklist (use in aspect 4, and check in aspect 3)

| Area | Ask |
| --- | --- |
| Money | Not enough money? Exactly enough? Money goes negative mid-action? Refunds? |
| Map bounds | At the map edge? Partly outside? Dragged off the map? |
| Overlap | On top of buildings, roads, water, trees, props, other zones? |
| Terrain, water, slope | Steep slope? Underwater? On a riverbank? After the ground is edited later? |
| Connectivity | Needs a road, power, water, a network? What if the link is cut later? |
| Limits | Maximum count, size, length, height, depth? |
| Unlocks | Locked by population, stage, mode or reward? Message when locked? |
| Undo | Undo right after? Undo after time has passed? Undo after something depends on it? |
| Removal | Bulldozed, destroyed by disaster, removed by downgrade? What happens to dependants? |
| Save/load | Saved mid-action? Loaded from an older version? Corrupted data? |
| Simulation impact | Effect on demand, money, approval, traffic, pollution, services? |
| Mode | Different in Sandbox, Classic, Tough, Scenarios? |
| Scale | 384×384 map, 3,000 buildings, many vehicles? |
| Input | Mouse, touch, keyboard only, very fast clicks, double-clicks, drag outside the window? |
| Language | Long translated text? Right-to-left not planned; note if text wraps. |
| Interruptions | Esc, pause, tool switch, panel opened, tab hidden, mid-drag? |

## Writing rules

1. **Config, not code.** Every number names its config key, e.g. `balance.json → roads.street.costPerTile`.
2. **Unknown numbers** get a sensible default marked **PROPOSED**, and are repeated under *Open questions*.
3. **No invented code facts.** If the code does not exist yet, say so. If it exists, read it before describing it.
4. **Originality.** Our own names, wording and designs. Never copy another game's names, text, UI layout or art. Reference research lives in the repo root (`CityRT …` files) and is for ideas only.
5. **Owner content is never deleted.** If something looks wrong, add `REVIEW:` with the reason.
6. **Large features split** into linked files (e.g. `roads.md`, `road-structures.md`, `junctions.md`).
7. **Player messages** use an i18n key: `msg.roads.tooSteep` = "Too steep for a road here. Try a gentler route or a viaduct."

## Status values

| Status | Meaning |
| --- | --- |
| draft | Written by the agent; not yet read by the owner. |
| approved | Owner has read it and signed off. Building may start. |
| built | Code exists and matches the spec. |
| tested | Every test in aspect 17 passes in CI. |

A phase is done only when every spec it uses is **tested**.

## Spec template

```markdown
# <Feature name>

Status: draft · Phase: N · Owner sign-off: ☐ · Related: [link](other.md)

## 1. Purpose
## 2. Core functionality
## 3. Validation
## 4. Edge cases
## 5. Controls & UI
## 6. Feedback
## 7. Effects on other systems
## 8. Game balance
## 9. Game modes
## 10. Data & saving
## 11. Undo/redo
## 12. Performance
## 13. Platforms & inputs
## 14. Languages & accessibility
## 15. Stability & errors
## 16. Art & assets
## 17. Testing
## 18. Documentation & sign-off
## 19. Variants
## 20. Lifecycle
## 21. Combinations & conversions
## Out of scope
## Open questions
```
