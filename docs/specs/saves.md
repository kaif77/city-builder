# Saves & Versioning

Status: approved · Phase: 0 (version field), 14 (full) · Owner sign-off: ☑ 2026-11-13 · Related: [game-modes](game-modes.md), [maps-new-city](maps-new-city.md), [pwa-release](pwa-release.md)

## 1. Purpose
Players never lose their cities. Saves live on the device, autosave often, can be exported and imported, and old saves always load after updates.

## 2. Core functionality
- IndexedDB album: unlimited cities (our game; no paid limit). Card: thumbnail, name, mode tag, map and size, residents, money, day, last saved; Play / Rename / Duplicate / Export / Delete.
- Autosave every `saves.autosaveMinutes` = 1 real minute and when the tab closes, into an autosave slot per city (keeps last 3, PROPOSED).
- Manual save Ctrl+S; "saved just now" indicator.
- Export: `.city` file (compressed JSON + thumbnail); Import from file.
- Every save has `saveVersion`; migrations run in order on load; test fixtures from each released version.
- Storage meter: "N saves, X MB of ~Y GB the browser allows".

## 3. Validation

| Blocked case | Message key → English |
| --- | --- |
| Storage full | `msg.save.noSpace` → "Your browser storage is full. Delete or export a city first." |
| Import of a non-city file | `msg.save.badFile` → "That file isn't a city save." |
| Import from a newer game version | `msg.save.tooNew` → "This city was made in a newer version. Update the game to open it." |
| Delete | confirm `msg.save.confirmDelete` → "Delete {name} for good? This can't be undone." |
| Leave with unsaved changes | prompt "Save your city?" Cancel / Don't save / Save |

## 4. Edge cases
Tab closed mid-autosave: write is atomic (temp key, then swap). Two tabs open the same city: second tab read-only with a banner. Private browsing: warn that saves may vanish.

## 5. Controls & UI
Main menu Continue / Load Game; pause menu Save / Load; album screen.

## 6. Feedback
Saving indicator; toast "Saved".

## 7. Effects on other systems
Reads all state.

## 8. Game balance
Save-scumming allowed (single-player).

## 9. Game modes
Same for all; scenarios store progress.

## 10. Data & saving
Top-level: `{saveVersion, gameVersion, meta{}, world{}, roads{}, zones{}, buildings[], budget{}, loans[], …}`; compressed (zstd/gzip in a worker).

**The ground is part of the save (added 2026-11-19, Phase 14).** Today `world` holds only `{seed}` and the terrain is regenerated from the map id, size and seed. That loses every terraforming stroke, so from Phase 14 on `world` also stores the city's own ground: `heights` (16-bit per corner), `types` (one byte a cell) and `water` (16-bit a cell), plus `customMap` when the city stands on a player-made map (see `map-editor.md` §10). A 384² city's arrays are about 0.7 MB raw and compress well inside the 3 MB budget in §12. Migration: a save that has only `{seed}` gets its ground regenerated exactly as today, which is correct because nothing was ever stored before version 24; the version bump and its migration land with this work, and tests read `CURRENT_SAVE_VERSION` instead of a literal.

## 11. Undo/redo
Not applicable - deleting asks for confirmation; Export is the backup.

## 12. Performance
Autosave ≤ 150 ms main-thread time (serialisation in a worker); 3,000-building save ≤ 3 MB **including the ground** (0.7 MB of terrain at 384² leaves room for the rest).

## 13. Platforms & inputs
All browsers; Safari storage quota handled.

## 14. Languages & accessibility
Dates per locale.

## 15. Stability & errors
Corrupt save: keep the file, offer to load the latest autosave; report to crash logging. Migration failure: never overwrite the original.

## 16. Art & assets
Thumbnails rendered at save time (256×160).

## 17. Testing
- Given a city, When saved and loaded, Then the state is identical (round-trip), **including the ground** — a hill raised and a pond dug before saving are there after loading, at all three sizes.
- Given a v23 save with only `world.seed`, When loaded, Then its ground is regenerated exactly as that version's map made it and the city plays unchanged.
- Per saveVersion fixture (variants), Given an old save, Then it loads after migration.
- Validation rows each tested.
- Given a crash mid-write, Then the previous save is intact.
- Given two tabs, Then the second is read-only.

## 18. Documentation & sign-off
Status **approved** by the owner on 2026-11-13. The Phase 0 version field, migration runner, validation and round-trip are built and tested on 2026-11-14; the IndexedDB album and autosave arrive in Phase 14.

## 19. Variants

| Save kind | Trigger | Kept |
| --- | --- | --- |
| Manual | Ctrl+S / button | 1 per city (overwrites) |
| Autosave | every minute / tab close | last 3 per city |
| Export file | button | user's disk |
| Scenario progress | stage complete | per scenario |

## 20. Lifecycle

```text
New ─save─▶ Saved ─edit─▶ Dirty ─autosave─▶ Saved
Saved ─delete (confirm)─▶ Gone
Saved (old version) ─load─▶ Migrated ─▶ Saved
```

| From | To | Condition |
| --- | --- | --- |
| Dirty | Saved | autosave/manual ok |
| Saved | Gone | confirmed delete |

## 21. Combinations & conversions
Duplicate city → new id; import of a duplicate id gets a new id.

## Out of scope
Cloud sync accounts (backlog).

## Open questions
1. ~~Autosaves kept~~ — decided 2026-11-13: last 3 per city.
2. Cloud sync later?
