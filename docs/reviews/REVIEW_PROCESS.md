# How reviews are done (opencode) — owner rule 2026-11-15

Reviews of Freebuff changes are now run with **opencode** (terminal coding agent), not only by Claude.
The reviewer is a *different model from the builder*, so it does not repeat the builder's blind spots.

## Steps
1. Open a new opencode session in the project folder. Pick the reviewer model (see below) with `/models`.
2. Paste the **review prompt** below, replacing `<piece>`.
3. The reviewer writes `docs/reviews/<piece>-review-verdict.md` (pass, or numbered fixes) and adds one row per
   fix to `docs/reviews/OPEN_FIXES.md` (status OPEN). It changes NO code under src/ or tests/.
4. The builder fixes OPEN rows first in its next session (see NEXT_SESSION_PROMPT.md), then a re-review runs
   the same way and marks rows VERIFIED.

## Review prompt (paste into opencode)
```text
You are a code REVIEWER, not the builder. Do not edit src/ or tests/. Read AGENTS.md, then
docs/reviews/<piece>-for-claude-review.md (the builder's notes), then `git diff` for the piece.
1. Run `npx tsc -b`, `npx eslint .`, `npx vitest run`; report failures.
2. Check every rule the builder says it touched against the matching spec in docs/specs and the latest entry
   in docs/DECISIONS.md. Look for rules re-implemented instead of reused, missing tests, and unhandled edge
   cases (E-xxx table in the Agent Build Spec).
3. Probe real use: write throwaway tests (delete them after) for realistic inputs, not only the builder's own.
4. Write docs/reviews/<piece>-review-verdict.md: verdict (pass / pass with fixes / fail), then each fix with
   repro, expected, got, cause, suggested fix. Add a row per fix to docs/reviews/OPEN_FIXES.md.
Report faithfully: say what you did not run.
```

## Suggested models (check what your opencode providers offer; names change often)
| Use | Suggestion | Why |
| --- | --- | --- |
| Routine review of a piece | Claude Sonnet (latest) via Anthropic key, or GPT-5-class coding model | Strong at diff reading and tests, moderate cost |
| Hard logic (road geometry, graph, saves, pathfinding) | Claude Opus (latest) or the best GPT-5-class / Gemini Pro reasoning model | Geometry bugs need deep reasoning |
| Cheap second opinion / bulk probing | DeepSeek, Qwen3-Coder, Kimi K2 or GLM (open models via OpenRouter) | Low cost, good for throwaway-test probing |
Rule of thumb: never review with the same model that built the piece. Freebuff built C-2.2.3, so review it with
one of the first two rows.
