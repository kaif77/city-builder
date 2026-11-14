# Reference comparison check (quality bar vs cityrt.com)

Owner rule, 2026-11-14. After the development work of a phase or feature is finished (by any agent, and **always** when a non-Claude agent such as Freebuff did the work), and **before** the "Phase N done" report, the agent compares our build with the reference game (cityrt.com) to check that ours is at least at the same **level**. This checks quality and completeness. It is not a licence to copy.

## What "up to the level" means

Compare these, feature by feature, for the features this phase built:

1. **Completeness:** every action the reference offers for this feature exists in ours too (or is a recorded owner decision to leave it out).
2. **Behaviour and flow:** how many clicks a task needs, what happens on success and failure, what feedback the player gets (cost labels, blocked reasons, previews, undo).
3. **Feel:** responsiveness (no lag on pointer move or brush strokes), smooth camera, clear hover states, readable at a glance.
4. **Visual quality level:** detail, lighting, water, terrain shading and polish are at a similar standard. Our own art and style, never theirs.
5. **Robustness:** no console errors, no stuck states, sensible edge cases (map edge, no money, water, steep slope).

## Allowed sources

- The private reference screenshots in `/screenshots` and the notes in *CityRT Analysis and Recreation Guide.md* (it lists which screenshot numbers cover which feature). Use these first.
- If the agent has a browser, it may **open cityrt.com and play it to watch behaviour** (public pages, no login unless the owner signs in themselves). New screenshots go only in the git-ignored `/screenshots` folder, numbered after the last one, and are added to the guide's index.

## Never

- Download, scrape, save or decompile the reference's files, code, models, textures, sounds or data.
- Copy its art, UI styling, layout pixel-for-pixel, icons, names, text or sounds into our game.
- Commit, ship or publish reference screenshots.

Matching their **level** must be done with our own design. Where we deliberately differ, write it in `docs/DECISIONS.md`.

## How to do it

1. Run our game, take screenshots of each feature this phase built, and save them in `docs/reviews/img/` (our own game only).
2. For each feature, look at the matching reference screenshots or the live site.
3. Write `docs/reviews/phase-N-vs-reference.md` with this table:

| Feature | Reference does (screenshot no. / observed) | Ours does (our screenshot) | Level: below / equal / above | Fix or owner question |
| --- | --- | --- | --- | --- |

4. Fix every **below** row that is inside this phase's specs, then re-check it. A row that needs a new feature or a spec change goes to the owner as a question. Do not build outside the approved spec.
5. Put a short summary in the "Phase N done" report: how many rows are equal or above, what was fixed, and what is still below and why.

A phase is not done until this review file exists and has no unexplained **below** rows.
