# NEXT: go on with the approved designs (written 2026-12-29, kept current while the job runs)

Paste `docs/prompts/build-approved-designs.md` (everything below its line) into a new session opened in this folder. It goes on from here.

- **Branch:** `build-approved-designs`, from `fix-play-test-20k`. Nothing is pushed. Both are unreviewed.
- **Done:** part 1 (speed).
- **Next:** the owner's added request, passed on from a side chat on 2026-12-29: while a service building is held over the map, show how many people or
  pupils it would cover, light up their homes, and give the reason when it covers nobody; the same reasons in its Services row and card. Then part 2.
- **Choices to confirm:** the table at the top of `docs/DECISIONS.md`.
- **Speed must stay:** `npm run test:speed`, and `scripts/speed/browser.mjs ... --check` (see `docs/reviews/speed-baseline.md`).
- **Open from before:** "people walk the pavements near the camera" (`improvement-plan.spec.ts:129`) fails since before the repairs. Real phones, Safari,
  Firefox and Edge are not checked. Phase 16 waits for the owner: `docs/prompts/old/2026-12-28-phase-16-continue.md`.
- **Leave alone, uncommitted and not ours:** the changed pictures in `docs/reviews/img`, and the owner's untracked files in `docs/plans` and `docs/prompts`.
