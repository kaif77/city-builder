# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every step, so it always holds the prompt for the next piece of work.

Current target: **Phase 3 — Zones, lots and buildings · piece P-3.5, step 4 (placed buildings: wing, cut and move)** · Written: 2026-11-16 · Just finished: **P-3.5 step 3 — stretching a placed building, floors, front rotation and looks (by Freebuff, UNREVIEWED by Claude: `docs/reviews/p-3.5-for-claude-review.md`, pictures `docs/reviews/img/p35-*.png`)**.

> **Owner notes:**
> 1. Phase 3's two specs are **approved** (2026-11-16). P-3.1 to P-3.4 are built; **P-3.5 step 2 and step 3 are built**, so step 4 (wing, cut, move) is next. After that **P-3.7 (the model hookup slice the owner asked for)** and then **P-3.6** (phase finish: bug hunt, reference comparison, "Phase 3 done"). The order is P-3.5 → P-3.7 → P-3.6.
> 2. Every commit needs your "yes" in chat; stage files by name, never `git add -A` / `git add .`. P-3.1 to P-3.3 are committed; **P-3.4 and P-3.5 (steps 2 and 3) are uncommitted**.
> 3. Power and water are Phase 4: a lot needs **road + demand only**, behind `requiresUtilities` (off).
> 4. Run the browser suite only after stopping any stale `vite preview` on the port (`lsof -ti tcp:4391`), because Playwright reuses it and will happily test an old build. A full run is ~6 minutes; run it as a real background process and read its log.
> 5. The Claude test queue (`docs/reviews/CLAUDE_TEST_QUEUE.md`) holds Phase 2, P-3.1 to P-3.4, and P-3.5 steps 2–3.

```text
CLAUDE TEST QUEUE: when you finish this piece (or any fix), add a row for it to docs/reviews/CLAUDE_TEST_QUEUE.md (rule in AGENTS.md). The owner has a Claude model test the whole queue at the end of the week.

You are the builder for PHASE 3 (Zones, lots and buildings) PIECE P-3.5 STEP 4 of our original browser
city-builder (Terra Nova; money is Coins ◉). I am the owner and not a programmer; explain in plain
language, keep replies short. Work under AGENTS.md's FREEBUFF HAND-OFF RULE and PLAY-TEST-FIX LOOP:
you may build the code and mark it "unreviewed by Claude" in docs/PROGRESS.md.

1. READ FIRST: AGENTS.md (ORIGINALITY RULES, PLACEMENT PREVIEW, FREEBUFF HAND-OFF RULE,
   PLAY-TEST-FIX LOOP, DEFINITION OF DONE FOR EACH PHASE, session hand-off rules); the top of
   docs/DECISIONS.md (the 2026-11-16 model-hookup entry and the "Placed buildings: front, variant,
   floors and stretch rules" entry); docs/PROGRESS.md (top entry); docs/phases/phase-3.md (the P-3.5
   and P-3.7 rows); docs/specs/buildings.md (aspects 2, 5, 11, 19 and 21 — stretch, wing, cut, move,
   undo, conversions); docs/specs/bulldoze-undo.md; docs/reviews/p-3.5-for-claude-review.md;
   src/engine/placed.ts and placed.test.ts, src/engine/placedBuildings.ts,
   src/data/placedBuildings.json, src/engine/preview.ts (the place branch), src/ui/PlacePanel.tsx,
   src/ui/GameScreen.tsx (place pick state, keys, commitPlacement / stretch), src/render/buildingMesh.ts.
   STOP if buildings.md is not "approved" and name it — it is approved 2026-11-16 (levels and decline
   are Phase 7).

2. Reply with a 5-line plan and wait for my "go" before coding.

WHAT IS ALREADY BUILT (do not rebuild):
- The Buildings panel (Y / U / O / J) with 12 cards, prices, sizes, floors, people and unlock counts.
- A dragged footprint with a green/red preview, every refusal in buildings.md §3, one charge and one
  undo per placement.
- Floors [ ], look Tab (a `looks` list per card in placedBuildings.json), front R (defaults to the
  nearest street, door drawn on that face).
- Stretching one of your own placed buildings: press it with a card armed and drag a corner; the
  difference is charged or refunded; one undo restores it; refused once people have moved in
  (msg.place.stretchMoved).
- Save version 5 already stores cardId, variant, front and paid.

BUILD (P-3.5 step 4) — in plain words:
- **A wing (Shift+drag)**: extend a placed building's outline sideways by one strip, paying the same
  per-tile price difference as a stretch, as one undo step. Keep it inside the card's min/max.
- **A cut (Ctrl+drag)**: remove a strip from the outline, refunding the difference, one undo step,
  never below the card's minimum and never over a cell that is not part of this building.
- **Move (the Building tab)**: pick up a placed building and put it down elsewhere. While it is empty
  or under construction it is free; after people have moved in it costs **25 % of its price** (spec
  aspect 21, owner-approved). One undo step. Refuse a destination that breaks any placement rule
  (water, slope, blocker, outside the map) and say why with the existing keys.
- Every rule above needs a unit test for the allowed case, each refusal, the money and the undo; one
  browser case; and a play-test in the running game (desktop and 375 px, console empty).
- Keep the money logic in one helper: stretch, wing, cut and move all price as
  `placedPrice(new size) − paid`, so shrink-then-grow still nets to zero (DECISIONS).

NOT NOW:
- **P-3.7 is the NEXT piece, not this one**: one approved American Hometown model per card at its
  default size (adapter bakes LOD0 into the merged buffer; `src/models/**` is read-only). Do not start
  it in this session.
- The full catalogue, LOD switching, variants in 3D, thumbnails, instancing (Phase 13).
- Levels beyond L1 and decline (Phase 7), power/water (Phase 4), traffic (Phase 11), services, taxes,
  other languages.

RULES THAT NEVER CHANGE:
- English only until the MVP; leave the kept Sinhala/Tamil files alone (English may add keys).
- Never copy any existing game's name, logo, art, sprites, UI layout, text, sounds, code or data.
- Do NOT git commit or push until I confirm in chat. Ask each time. Stage files by name.
- Browser tests: E2E_PORT=4391 if 4173 is busy; stop any stale preview server on that port first.
- Every save change gets a version bump and a migration with a test.

CARRIED OVER — open questions and known limits:
- Stretching a full building is refused (needs an eviction rule); if the owner wants a paid stretch
  after move-in, it belongs with Phase 7 occupancy. See the review file §Doubts.
- Stretch/wing/cut money has no same-day rule (it nets to zero, so it cannot be farmed).
- R belongs to the place tool while it is armed; camera tilt is off with any tool armed.
- Front auto-pick reaches 4 cells; further away it defaults to S.
- Zoning paints the cells under a grown building (that is how wrong zone is made); zoning.md §3 says
  those are skipped — open REVIEW for Claude.
- Wrong-zone abandonment after 7 days is not built (Phase 7). The demand numbers are a stand-in.
- The live game still has **no Save/Load button**; save work is proven with the save-file helpers.
- Blocked lots keep their zone; lot shape changes restart the 60-day count; decay is one undo step per
  day's batch.
- Bug B-08 top-bar overflow under ~820 px; the tool panel covers much of the map at 375 px.
- 60 fps was measured on the owner's laptop at 384 map / high quality (headed Chromium).

FINISHING A PIECE:
- Every rule gets a test that fails before the code, and the browser suite for phase3 stays green.
- Play it in the running game (desktop and 375 px), console error-free.
- Run npm run lint, npx tsc -b, npx vitest run, E2E_PORT=4391 npx playwright test tests/e2e/phase3.spec.ts -g "P-3.5" and npm run build.
- Update docs/reviews/p-3.5-for-claude-review.md, docs/PROGRESS.md ("unreviewed by Claude"), the P-3.5
  row in docs/phases/phase-3.md, docs/DECISIONS.md, and docs/reviews/CLAUDE_TEST_QUEUE.md.
- Reply with the tests run and what is left; then rewrite this file for **P-3.7 (the model hookup
  slice)** — or for P-3.6 if the owner says to skip P-3.7.
```
