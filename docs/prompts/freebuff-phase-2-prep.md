# Freebuff prompt — Phase 2 prep (step 2.0, no code)

**How to use:** paste the box below into a Freebuff (DeepSeek) session in this project folder. Run it once, before the Claude session for step 2.1. It saves Claude tokens by doing the reading and checklist work.

```text
You are helping on Phase 2 (roads) of our original browser city-builder. Phase 2 is a
CLAUDE-ONLY phase: you must NOT create or edit any file under src/, tests/, e2e/, data
or config files, package.json, or any code at all. You only write the Markdown files
named below. If you are asked to write code, stop and tell me.

Read: AGENTS.md (CLAUDE-ONLY PHASES section), docs/phases/phase-2.md,
docs/specs/roads.md, docs/specs/road-structures.md, docs/specs/junctions.md,
docs/specs/bulldoze-undo.md, docs/standards/FEATURE_STANDARD.md,
docs/standards/REFERENCE_COMPARISON.md. Skim src/engine/ only to find the terrain hooks
roads must use (TerrainWorld.addRoadCell, roadCells, window.__terra) and the files
where they live.

Write ONE file: docs/reviews/phase-2-prep.md with these sections:
1. Spec gaps: for each of the 4 specs, any of the 21 aspects that is missing, unclear,
   or has numbers that disagree between specs. Quote the spec line and file. Do not edit
   the specs; just list them. Mark numbers still "PROPOSED".
2. Test checklist: one table per spec listing EVERY validation rule, variant row and
   lifecycle transition, with columns: id, rule in plain words, expected result
   (allowed / refused + message key), which step builds it (2.1–2.5 from phase-2.md).
3. Hover preview cases: every green and red case for each road tool, with its reason text.
4. Terrain hooks: file path + function name for each hook roads need, and anything in
   the terrain code that will block or conflict with roads.
5. Reference comparison checklist: the rows Claude must compare in step 2.6, from
   REFERENCE_COMPARISON.md and the /screenshots numbers listed in
   docs/prompts/NEXT_SESSION_PROMPT.md. Do not open or copy anything from other games.
6. Questions for the owner (max 5), each with 2–3 options.

Then set step 2.0 to "done" in the table in docs/phases/phase-2.md (the only edit you
may make there). Do not git commit. Reply with a 5-line summary.
```
