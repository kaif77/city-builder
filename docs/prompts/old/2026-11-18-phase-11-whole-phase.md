# Next session — Phase 11 (traffic and public transport), whole-phase mode

Written 2026-11-18, after Phase 10 (disasters) was built by Freebuff and left uncommitted, waiting for the owner's
"Approve phase 10". **Do not start Phase 11 until the owner writes "Approve phase 10".**

You are the builder for **Phase 11 — TRAFFIC, TRANSIT AND EXTERNAL TRANSPORT**, in **WHOLE-PHASE MODE** (the rule is in
AGENTS.md), of our original browser city-builder (Terra Nova; money is Coins ◉). The owner is not a programmer: explain
in plain language, keep replies short.

## STEP A — read (no code yet)
AGENTS.md (whole-phase rule, the Claude-only phase rule, the Freebuff hand-off rule, the reference-comparison rule);
the Agent Build Spec section on traffic and transit and the phase list; `docs/phases/phase-11.md` (write it if it does
not exist); `docs/specs/README.md` and **every spec the phase file names** — today `traffic.md`, `public-transport.md`
and `external-transport.md`; the newest sections of `docs/DECISIONS.md` (2026-11-18, Phase 10 is newest); the top of
`docs/PROGRESS.md` (the "PHASE 10 DONE" block); `docs/reviews/phase-10-vs-reference.md`; the Phase 10 review notes.
Then the code Phase 11 grows: `src/engine/{roads,roadGraph,roadCurve,services,population,fire,region}.ts`,
`src/render/CityScene.tsx` and `roadMesh.ts`, `src/ui/GameScreen.tsx`, `src/i18n/locales/en.json`, `docs/ASSETS.md`.

⚠️ **Phase 11 is a Claude-only phase in AGENTS.md.** The Freebuff hand-off rule (owner, 2026-11-15) lets a non-Claude
builder work on it; if this session runs on a non-Claude model, it must (a) read the matching spec and the latest
DECISIONS entry first, (b) write tests for every rule it touches, and (c) mark the change "unreviewed by Claude" in
PROGRESS.md. Do not skip those three.

## STEP B — stop if a spec is not approved
`traffic.md`, `public-transport.md` and `external-transport.md` are **drafts** today. If any spec the phase file names
is still marked draft when you read it, say so in one line, name it, and wait: the owner will approve it. Do not build a
phase on a draft spec. Never delete owner-written spec text; mark doubts with "REVIEW:" and the reason.

## STEP C — questions first, all in one list, then the owner's "go" for the whole phase
Ask every open question for every piece in ONE numbered list: each with 2–3 options, a recommended default and a
plain-words reason. Include every PROPOSED number, every REVIEW line and everything carried over at the foot of this
prompt. Then stop. On the answers: record them in `docs/DECISIONS.md` and the phase file, give the 5-line plan, and
treat "go" as the go for every piece.

## STEP D — what Phase 11 must deliver (from the phase file and the specs; confirm against them)
- **Traffic the player can see:** cars on the roads, congestion growing with the city, and a travel time that the
  commute, the services and the economy all read (the Phase 7 commute placeholder and the Phase 6 hourly recalculation
  are waiting for this).
- **Signals, stop and give-way signs and no-left-turn**, placed and removed from the road panel, refusing where they make
  no sense (the Phase 2 specs left these rows here).
- **Public transport:** bus stops and routes, and the modes the approved spec lists, with coverage like other services.
- **External transport:** rail, harbour, airport, taxi and bikes — whichever the approved spec keeps for v1.
- **Everything through the existing rules:** all numbers in data, every string an i18n key, saves versioned with a
  migration, phone layout at 375 px, and the feed posts a new event deserves.

## STEP E — for every piece, without stopping to ask
Tests for every rule, variant and transition; the play-test-fix loop in the running game (1440 px and 375 px, console
empty); lint, `npx tsc -b`, `npx vitest run`, the browser suite with `--workers=1` after `npm run build`; a
`docs/reviews/<piece>-for-claude-review.md` note; a CLAUDE_TEST_QUEUE row; "unreviewed by Claude" in PROGRESS.md; the
row ticked in `docs/phases/phase-11.md`. If a failure cannot be fixed after 3 honest attempts, or a spec turns out
wrong, stop and write it up.

## STEP F — finish with ONE "Phase 11 done" report
How to play it, what was built, the acceptance checklist, an "Assumed, owner to confirm" list, open issues, and the
suggested commits in order (small, by piece, code and data first, docs after). Write
`docs/reviews/phase-11-vs-reference.md` and fix every "below" row inside the approved specs; mark each spec **tested**
in `docs/specs/README.md`; then rewrite this file as the whole-phase prompt for Phase 12 (copy this one to
`docs/prompts/old/2026-11-18-phase-11-whole-phase.md` first). Never commit or push: the owner says "yes" for each
commit. Do not start Phase 12 until the owner writes "Approve phase 11".

## Carried over from Phase 10 (also in docs/PROGRESS.md)
- Nothing from Phase 7, 8, 9 or 10 is committed; P-7.2 … P-10.6 are waiting in the Claude test queue.
- The whole browser suite at the end of Phase 10: **153 passed / 8 failed / 18 skipped**; seven failures are the
  recorded baseline (two `p36-hunt`, two `phase0` parks-category cases, `phase2.spec.ts:908`, `phase2.spec.ts:1504`,
  the Phase 3 "is finished" toast). Fix those before blaming Phase 11.
- Phase 10's open issues: disaster art is the Phase 6 fire models plus the ruin stand-in until Phase 13; the Disasters
  panel covers the lower map while open (the tool stays armed after Close); the Sandbox restore rewrites the whole
  building list from its snapshot.
- Phase 9's open issues: chain art is a parametric stand-in until Phase 13; the Industry tab lives inside the Region
  panel; a joint project lifts both growth targets but the city has no stored target of its own.
- Still open from Phase 7: the commute's free end pays +3 (approved, kept) — **Phase 11 owns the real commute**, so its
  numbers will finally move; the elite land-value band (86) needs water + a park + all three services on one cell.
- No sound yet (owner answer 18 of Phase 8); quests are a greyed shell until Phase 12.
