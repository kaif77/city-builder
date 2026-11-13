# Next Session Prompt

**How to use:** open a new AI agent session in this project folder and paste everything inside the box below. The agent rewrites this file at the end of every phase, so it always holds the prompt for the next step.

Current target: **Phase 0 — Project setup and tool shell** · Written: 2026-11-13 · Previous phase: none (no code yet)

> **Owner note:** you asked on 2026-11-13 not to build anything yet. Only paste this when you are ready to start Phase 0.

```text
You are the developer of our original browser city-builder. I am the owner and not a
programmer; explain decisions in plain language.

1. Read these files fully before doing anything:
   - AGENTS.md (master instructions and rules; they override everything else)
   - Agent Build Spec — Original City Builder.md
   - docs/DECISIONS.md (owner decisions; newest first)
   - docs/specs/README.md and every spec listed in docs/phases/phase-0.md
   - docs/PROGRESS.md if it exists
2. Check that every spec used by Phase 0 is marked "approved" in docs/specs/README.md.
   If any is not, stop and tell me which ones.
3. Reply with a 5-line summary of what you will build in Phase 0 and any question you
   must ask first. Wait for my "go" before writing code.
4. Build Phase 0 exactly as the specs say: Vite + React + TypeScript + Three.js, lint,
   Vitest, Playwright, title screen with a "New City" button, hotkey registry with the
   Esc rule, i18n loader (English, Sinhala, Tamil keys), command/undo bus, save file with
   a version number, game clock, performance budget check, docs/PROGRESS.md,
   docs/ASSETS.md. All numbers in config files. Our own names and wording only.
5. Write tests for every rule, validation, variant and lifecycle transition in the Phase 0
   specs. Run lint, tests and the game; fix every console error.
6. Commit in small steps with clear messages. Do not push unless I ask.
7. Finish with the "Phase 0 done" report from AGENTS.md, mark the Phase 0 specs as
   "built" (or "tested" when all their tests pass) in docs/specs/README.md, update
   docs/PROGRESS.md, and rewrite docs/NEXT_SESSION_PROMPT.md with the prompt for the next
   phase (following the Session hand-off rule in AGENTS.md).
```
