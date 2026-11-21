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
| Map editor | Not in the reference's level (its maps are fixed) | A screen of its own: the Phase 1 terrain tools with the resource palette, edge links and a start marker with the green/red preview, a four-row checklist, Details (name, description, tags, start money 20,000–200,000), Save with a 256 px picture, Test play in Sandbox with nothing saved, Export/Import of a `.map`, the wizard's Custom section and the map carried inside the city save. 2 browser cases at 1440 and 375 px | above |

**Below rows inside the approved specs:** none. The map editor (carried to 14B) is built and tested — see
`docs/reviews/p-14.7-map-editor-for-claude-review.md`; its two remaining gaps (a library screen that reopens and
deletes saved maps, and a city → map button) are named there and in `docs/specs/map-editor.md` §18 as REVIEW rather
than reported as done.
