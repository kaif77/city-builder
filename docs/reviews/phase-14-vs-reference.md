# Phase 14 against the reference (2026-11-19)

The comparison follows `docs/standards/REFERENCE_COMPARISON.md`: level only, no art, layout, text, sound or code
copied. **Limit stated up front:** the reference site was not opened in a browser this session. The rows below compare
the build with the approved specs and with the feature level the reference guide records for saves, a city list and a
profile — they are a feature-level comparison, not a frame-by-frame look. A visual pass is open for the owner or Claude.

| Area | Reference level (from the guide) | This build | Verdict |
| --- | --- | --- | --- |
| Saving a city | A save button, an autosave and a list of cities | Ctrl+⌘+S, autosave every real minute and on close, last 3 kept, "saved just now", the unsaved-changes prompt | equal |
| Several cities | A city list with play and delete | Album with thumbnail, name, mode, map, people, money, day; Play / Rename / Duplicate / Export / Delete; a storage meter | above |
| Old saves | They keep loading after updates | A version per save, a migration per step, a v23 fixture regenerating its ground | above |
| Sharing a city | Not part of the reference's level | `.city` export/import with `badFile` / `tooNew` and a fresh id per import | above |
| Two tabs | Not handled | The second tab is read-only with a banner | above |
| Failure | A city can be lost | Approval under 35 % on a month's last day, 12 / 6 months, a takeover screen with two ways out | equal |
| Achievements | A profile with badges and a rank | 14 badges, bars, Next up, four ranks, a popup and a feed post, a profile both from the title and from play | equal |
| Profile totals | Minutes, people, cities | The same plus stars and maps played | equal |
| Map editor | Not in the reference's level | **Not built — Phase 14B** | below (by plan) |

**Below rows inside the approved specs:** the map editor, which is the one piece carried to 14B. Nothing else is
below.
