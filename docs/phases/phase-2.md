# Phase 2 — Roads

> **CLAUDE-ONLY PHASE (owner rule, 2026-11-14):** only a Claude model may build or change this phase. Any other model must stop and tell the owner, except for the no-code prep step 2.0 below. See AGENTS.md, CLAUDE-ONLY PHASES.
>
> **PHASE 2 EXCEPTION (owner rule, 2026-11-15, "Option B"):** Freebuff may build the pieces marked **Freebuff** in the work-split table below (data/text, panel UI, art/looks, tests, reviews). Everything marked **Claude** stays Claude-only. Claude reviews every Freebuff change before the owner commits it. Full wording: AGENTS.md, "PHASE 2 EXCEPTION".

Status: in progress (steps 2.0 and 2.1 done; pieces F-2.2a, C-2.2a, C-2.2.1, C-2.2.2, C-2.2.3, C-2.2.4 done; F-2.2 done; C-2.3 built by Freebuff, unreviewed by Claude; F-2.3 done by Freebuff, unreviewed by Claude) · Plan source: *Agent Build Spec — Original City Builder.md* section 11

**Goal:** Road catalogue, drawing, snapping, slope/angle/water checks, junctions, roundabouts, bridges, viaducts, tunnels.

## Specs used in this phase

Every spec below must be **approved** before building starts and **tested** before this phase is done.

| Spec | Status |
| --- | --- |
| [roads](../specs/roads.md) | approved |
| [road-structures](../specs/road-structures.md) | approved |
| [junctions](../specs/junctions.md) | approved |
| [bulldoze-undo](../specs/bulldoze-undo.md) | approved |

## Steps (one Claude session each, owner rule 2026-11-14 to save tokens)

| Step | What | Who | Model | Status |
| --- | --- | --- | --- | --- |
| 2.0 | Prep: check the 4 specs for gaps (mark `REVIEW:`), list every validation rule / variant / transition as a test checklist in `docs/reviews/phase-2-prep.md`, note which Phase 1 hooks roads must use (`TerrainWorld.addRoadCell`, `roadCells`, `window.__terra`). No code. | Freebuff (or Claude) | DeepSeek / Sonnet | done |
| 2.1 | Road catalogue in data files, road graph data model, save/version hook, straight road drawing with snapping, min length, live cost, green/red hover preview, roads lock terrain. Road panel (T). | Claude | Sonnet | done (2026-11-14) |
| 2.2a | **NEW (2026-11-15, live test vs reference):** quick fixes inside the 2.1 scope — price per tile in the hover pill; faint local grid around the hover marker; refused drags mark only the bad cells red and keep length + price in the pill; Esc = cancel drag, second Esc = put tool away; fix blank selected tile on re-pick; collapse button on the road panel; "Road built · ◉ n" toast; click without drag shows `msg.roads.tooShort`; interim crossing message instead of "Blocked by road"; **own prices and tab names** in `roads.json` (owner Q6). Details: `docs/reviews/phase-2-roads-vs-cityrt-live.md` section 5. | Claude | Sonnet | not started |
| 2.2 | **ADDED 2026-11-15:** L-shape mode for Straight; pencil Curve, 3-point tool becomes Arc (Esc = one step back); pill shows tile count, turn angle, smallest radius, per-leg lengths; side-view profile in the pill when level ≠ 0; clean diagonal cell band. **Originally:** Curves (3-point), arcs, free angle, 15° Shift snap, min curve radius, height profile (V modes, level stepper, steep override, side treatment), all "blocked" messages. | Claude | Sonnet | not started |
| 2.3 | **ADDED 2026-11-15:** crossing a road builds a 4-arm junction (biggest gap); ends near a road snap into it; junction surface patch; roundabout with 2 sizes × 3 islands, click again = remove. **Originally:** Junctions and roundabouts (`junctions.md`): split roads on crossing, angle < 20° and too-close refusals. | Claude | Sonnet | not started |
| 2.4 | **ADDED 2026-11-15:** automatic bridge when a normal drag crosses water; hover over water shows the bridge price; pill names the structure and its tile count; level −1 under water marks only water cells red; dragging along a bridge replaces it. **Originally:** Bridges (beam/arch/cable by span), viaducts with piers, tunnels with portals, over/under passes (`road-structures.md`). | Claude | Sonnet | not started |
| 2.5 | **ADDED 2026-11-15:** lamps placed automatically; turning circle on every dead end; readable roads at far zoom; undo toast names the action; Replace / Repaint / Surface in the settings row. **Originally:** Bulldoze roads with refunds and one-step undo (`bulldoze-undo.md`); street furniture (lamps, kerbs, crosswalks, lane markings). | Claude | Sonnet | not started |
| 2.6 | **ADDED 2026-11-15:** starting road from the map's `edgeConnections` in new cities; "not linked to the city" warning (still builds); re-run the live comparison in `docs/reviews/phase-2-roads-vs-cityrt-live.md` on both games. **Originally:** Finish: missing tests from the 2.0 checklist, Playwright (road drag, bridge over river, refused steep road, undo), lint/tsc/build, console clean, reference comparison, docs, "Phase 2 done" report. | Claude | Sonnet | not started |

Each step ends with tests for what it built, an owner commit confirmation, and a rewritten `docs/prompts/NEXT_SESSION_PROMPT.md` for the next step.

## Work split after 2026-11-15 (Option B)

The "Who" column above is replaced by this table. One row = one session. Order matters where a row says "after". Every **F** row ends with a **Claude review** (read the diff, run tests; Sonnet, short) before the owner commits.

| Piece | What | Who | Model | After | Status |
| --- | --- | --- | --- | --- | --- |
| F-2.2a | Own road prices + own tab names (`roads.json`, `en.json`); hover pill shows price per tile (`roadLabel` text only); "Road built · ◉ n" toast; fix blank selected tile on re-pick + "already in use" hint; collapse button on the road panel; tests for these. Prompt: `docs/prompts/freebuff-phase-2-2.2a.md` | Freebuff | — | 2.1 commit | done (2026-11-15; Claude review in `docs/reviews/f-2.2a-claude-review.md`, commit 903a5d2) |
| C-2.2a | Refused drags mark only the bad cells red (pill keeps length + price); Esc = cancel drag, second Esc = put tool away; click without drag shows `msg.roads.tooShort`; interim crossing reason; faint local grid around the hover marker | Claude | Sonnet | F-2.2a review | done (2026-11-15, uncommitted) |
| C-2.2.1 | L-shape Straight (one drag = two grid legs, per-leg lengths; the corner was left sharp here and rounded in C-2.2.2), Free angle, Shift 15° snap, shape-tool state exposed for the panel buttons, clean diagonal cell band, plus the FIX / DECIDE list (chip hover bug, tough multiplier) | Claude | Sonnet | C-2.2a | done (2026-11-15, uncommitted; corner deferred to C-2.2.2) |
| C-2.2.2 | **First the C-2.2.1 fixes F-01 to F-04 and F-06 to F-08, F-11, then:** Arc (3-point, Esc / right-click one step back), min radius per type, `tooSharp` and `invalidShape` refusals (bad cells red), RoadEdge.curve filled, rounded L corner. Fix list: `docs/reviews/c-2.2.1-test-report.md` | Claude | Sonnet | C-2.2.1 | done (2026-11-15, uncommitted) |
| C-2.2.3 | Pencil Curve (pointer trail, smoothing, radius check) — hardest part; Opus for this one session only if affordable, else Sonnet with extra tests | Claude | Sonnet (Opus optional) | C-2.2.2 | done (2026-11-15, built by Freebuff under the hand-off rule, **reviewed by Claude: pass with F1 fixed** — `docs/reviews/c-2.2.3-claude-verdict.md`, notes in `docs/reviews/c-2.2.3-for-claude-review.md`) |
| C-2.2.4 | Height profile (follow / constant grade / level), level stepper PgUp/PgDn, steep override, side treatment data, grade check along the whole shape, pill numbers (tiles, turn, radius) | Claude | Sonnet | C-2.2.3 | done (2026-11-15, built by Freebuff under the hand-off rule, **unreviewed by Claude** — notes in `docs/reviews/c-2.2.4-for-claude-review.md`) |
| F-2.2 | Panel settings-row buttons (Straight / Curve / Arc / Free, level − n +) wired to Claude's tool state; side-view profile drawing in the pill; i18n strings; Playwright tests for the shape tools | Freebuff | — | C-2.2.4 | done (2026-11-15, **unreviewed by Claude** — notes in `docs/reviews/f-2.2-for-claude-review.md`) |
| C-2.3 | Crossings make 4-arm junctions, snap near ends/sides, angle and spacing refusals, roundabout placement (2 sizes) and removal | Claude | Sonnet | F-2.2 | done (2026-11-15, built by Freebuff under the hand-off rule, **unreviewed by Claude** — notes in `docs/reviews/c-2.3-for-claude-review.md`) |
| F-2.3 | Roundabout popover (size + island choice), 3 island models (grass, tree, fountain), junction surface patch and crosswalk paint look, tests | Freebuff | — | C-2.3 | done (2026-11-15, **unreviewed by Claude** — notes in `docs/reviews/f-2.3-for-claude-review.md`; the existing join patch was kept and arms now stop at the roundabout ring) |
| C-2.4 | Automatic bridge over water, viaduct and tunnel placement, `tunnelWater` refusal, replace a bridge by dragging along it, bridge price on water hover | Freebuff | — | F-2.3 | built 2026-11-16, **unreviewed by Claude** (`docs/reviews/c-2.4-for-claude-review.md`) |
| F-2.4 | Bridge deck/railing models (beam, arch, cable by span), viaduct pillars, tunnel portals (own designs, ASSETS.md), structure names in the pill text, tests | Freebuff | — | C-2.4 | done (2026-11-16, **unreviewed by Claude** — notes in `docs/reviews/f-2.4-for-claude-review.md`) |
| C-2.5 | Bulldoze roads with refunds, one-step undo records, turning-circle geometry at every dead end, Replace / Repaint logic. **Built 2026-11-15 (single tile) and 2026-11-16 (C-2.5):** the drag box over many tiles (one edit, one refund, one undo, > 10 asks), a roundabout's own price through the bulldozer (its centre is not cut, so the arms stay joined), and `turningCircles` geometry at dead ends. **Replace / Repaint not built: the approved spec is silent, question in `docs/reviews/c-2.5-for-claude-review.md` §6.** | Claude | Sonnet | F-2.4 | done (2026-11-16, built by Freebuff under the hand-off rule, **unreviewed by Claude** — drag box, roundabout refunds, turning-circle geometry; notes in `docs/reviews/c-2.5-for-claude-review.md`) |
| F-2.5 | Street lamps placed along roads (look + spacing from data), kerbs, lane markings, far-zoom road colour and edge line, turning-circle look, "Undone: road" wording, surface picker UI, tests | Freebuff | — | C-2.5 | done (2026-11-16, **unreviewed by Claude** — lamps, kerbs, lane paint, far-zoom edge line, the bulb, the Surface row and "Undone: Road"; Repaint not built (spec silent). The owner's 2026-11-16 "circles at start and end" report was fixed on the same day: the bulb now follows the ground instead of floating on a hillside. Notes in `docs/reviews/f-2.5-for-claude-review.md` and `docs/reviews/owner-report-2026-11-16-turning-circle-bulbs.md`, pictures `docs/reviews/img/f25-*.png`) |
| C-2.6 | Starting road from `edgeConnections`, "linked to the city" check and warning key | Claude | Sonnet | F-2.5 | done (2026-11-16, built by Freebuff under the hand-off rule, **unreviewed by Claude** — one road entrance per map (owner answer), the starting street from it to the start cell, a live link check and `msg.roads.notLinked` in the pill; notes in `docs/reviews/c-2.6-for-claude-review.md`, pictures `docs/reviews/img/c26-*.png`) |
| F-2.6 | Bug hunt, live comparison re-run vs the reference (update `docs/reviews/phase-2-roads-vs-cityrt-live.md`), missing Playwright tests from the 2.0 checklist | Freebuff | — | C-2.6 | done (2026-11-16, **unreviewed by Claude** — found and fixed four bugs: the steep override did nothing on the default "follow ground" profile (logic, `roads.ts`), lamps stood on a large roundabout's ring, the Bulldoze panel text still said "building" only, and the toast + confirm bar covered the tool panel; added the missing refused-steep-road browser case; the live reference re-run was blocked by the reference's account gate, recorded in the file. Notes: `docs/reviews/f-2.6-bug-hunt.md`, pictures `docs/reviews/img/f26-*.png`) |
| C-2.6b | Fix what F-2.6 found in Claude-only code, lint/tsc/build, console clean, spec status, "Phase 2 done" report | Claude | Sonnet | F-2.6 | not started |

Claude sessions left: **8** (a short review of C-2.2.4 and F-2.2 first, then C-2.3, C-2.4, C-2.5, C-2.6, C-2.6b; C-2.6 and C-2.6b are short), plus a short review after each F row. Freebuff sessions: **6**.

## Done when

- Every spec above is marked **tested** in [`/docs/specs/README.md`](../specs/README.md).
- Every validation rule, variant row and lifecycle transition in those specs has a passing test.
- Owner has played the build and approved the phase.
