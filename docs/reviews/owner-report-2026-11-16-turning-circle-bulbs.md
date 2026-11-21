# Owner report — circles at the start and end of a road (2026-11-16)

**In one line:** the circles are the turning-circle bulbs, which the approved spec asks for at every
dead end. They are not a stray mesh: they are the F-2.5 look work, and that session was **actively
building them while this report was written**.

## What the owner saw

A screenshot of several roads on Green Valley: every free end of every road (both ends of a lone road,
each arm of a cross, the two ends of a curved road) is drawn as a round asphalt disc with a light rim
and a dark inner line. Some of them sit a little proud of sloping ground, so they read as low drums.

## What they are

- `turningCircles(world)` in `src/engine/roads.ts` (C-2.5 geometry) lists every node with exactly one
  edge; radius = half the road's width + `roads.json` `turning.extraRadiusMeters` (2.5 m, **PROPOSED**).
- It is drawn in `src/render/roadMesh.ts`, section "Turning-circle bulbs at every dead end (F-2.5)",
  during the F-2.5 piece.
- The rule is owner-approved: `docs/specs/roads.md` aspect 4 — "**OWNER DECISION 2026-11-15 (replaces
  the 64 m limit):** every dead end gets a turning circle, whatever its length", also recorded in
  `docs/DECISIONS.md` (2026-11-15, Q3) and planned as F-2.5.

So both ends of a newly drawn road get a bulb because both are dead ends until they are joined. That is
the rule as written, not a bug in the graph.

## Why no code was changed in this session

The F-2.5 session is working in the same folder at the same time:

- `src/render/roadMesh.ts` modified 18:04, `src/engine/roads.ts` 18:01, `src/render/roadLook.ts` and
  `roadLook.test.ts` are new untracked files;
- `dist/` was rebuilt at 18:06;
- its `E2E_PORT=4391 npx playwright test tests/e2e/phase2.spec.ts` run was still going, and a
  `vite preview` on 4393 was up.

Editing `roadMesh.ts` for the bulb now would collide with that session's work, so it was left untouched.

## Look doubts for the F-2.5 builder to judge (no rule change implied)

1. **On a slope the bulb is a drum, not a road end.** Its height is the highest ground under the disc
   (`top` in the bulb loop), with no bank or skirt down to the lower ground, so it floats above the
   downhill side. A roundabout does the same today, but a small bulb makes it more obvious.
2. **The rim has no side wall.** The rim ring is drawn at `y + kerb.heightMeters` as flat paint over the
   disc, so from a low camera it reads as a raised ring standing on the asphalt.
3. **Size is still PROPOSED.** 6.5 m radius on a one-cell street is a bulb 1.6 tiles wide; the owner
   should judge it in play (that was the stated purpose of F-2.5).

If the owner's real wish is "no turning circle at all", that reverses the 2026-11-15 decision and
`docs/specs/roads.md` aspect 4 must be changed first; it is not a bug fix.
