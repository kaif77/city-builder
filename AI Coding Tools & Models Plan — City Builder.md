# AI Coding Tools & Models Plan — City Builder

Nov 12, 2026 · @Kaif

Use free agents for routine phases and save a top paid model for the hardest ones (terrain, roads, traffic, driving physics). This plan works with the City Builder Game — AI Agent Build Guide.

## Free coding agents

Both tools below can follow the build guide: they edit files and run commands like Claude Code.

| Tool | What you get free | Setup | Catches |
| --- | --- | --- | --- |
| [Freebuff](https://www.npmjs.com/package/freebuff) | About 5 hours a day on DeepSeek V4 Flash worldwide; models include MiMo V2.5, DeepSeek V4 and MiniMax M3. No subscription or API key | `npm install -g freebuff`, then run `freebuff` inside the project folder | Paid for by text ads; read the privacy policy on how prompts are handled before using client code |
| [OpenCode](https://opencode.ai/) | A rotating set of free models, usable without an account; type `/models` to see today's list | Install from opencode.ai, run `opencode` in the project folder | Free models change often and some may use prompts for training; Go plan from $10/month if you need more |

**Rule of thumb:** check the free model list in each tool at the start of every phase. A model that is free this week may be paid next week.

## Which models to use

Open-weight models are now close to the paid leaders for everyday coding, but rankings change month to month. As of late 2026:

| Model | Best at | Where to get it |
| --- | --- | --- |
| DeepSeek V4 / V4.1 Flash | Fast, cheap everyday coding; ranked top open-weight coding model in one October 2026 roundup | Freebuff, OpenCode free list |
| GLM-5.2 / 5.3 | Long, multi-step builds across many files; leads several third-party open-weight coding roundups | OpenCode, other gateways |
| Kimi K3 | Complex coding and multi-step tool use; ranked best overall open model in one October list | OpenCode, other gateways |
| MiniMax M3 | Coding plus image input — can read your screenshots when you send feedback | Freebuff, OpenCode |
| MiMo V2.5 | Free option with vision; good general coding | Freebuff, OpenCode free list |
| Claude (Opus / Sonnet) | Hardest problems: 3D math, physics, pathfinding, stubborn bugs | Claude Code, or plug into OpenCode with your account |

**Pick by task, not by ranking:** use the fastest free model for UI and data work, a stronger model for multi-file features, and Claude when a free model fails the same bug 2–3 times.

## Tool and model for each phase

Free agents handle about two-thirds of the phases. Claude is kept for the four hardest phases and for reviews.

> **Owner rule (2026-11-14):** the four **Hard** phases below are Claude-only, with no fallback to other models. The plan's numbers are the old ones; in the current phase list they are Phase 1 (terrain), Phase 2 (roads), Phase 11 (traffic) and the walk/drive modes in Phase 15. See AGENTS.md.

| Phase | Difficulty | Main tool + model | Fallback |
| --- | --- | --- | --- |
| 0 — Project setup | Easy | Freebuff · DeepSeek V4 Flash | OpenCode free model |
| 0.5 — Art style test | Medium | OpenCode · GLM-5.x or Kimi K3 | Claude for shaders and lighting |
| 1 — Terrain and terrain editing | Hard | **Claude** | GLM-5.x for small follow-ups |
| 2 — Roads, roundabouts, viaducts | Hard | **Claude** | GLM-5.x for small follow-ups |
| 3 — Zoning and districts | Medium | OpenCode · GLM-5.x | Kimi K3 |
| 4 — Utilities and simulation | Medium | OpenCode · GLM-5.x or Kimi K3 | Claude for the simulation core |
| 5 — Budget, services, loans | Medium | Freebuff · DeepSeek V4 | GLM-5.x |
| 6 — Progression, catalog, industry | Medium | Freebuff · DeepSeek V4 | GLM-5.x |
| 7 — Styles, maps, decoration | Medium | OpenCode · MiniMax M3 (can see screenshots) | GLM-5.x |
| 8 — Traffic and transport | Hard | **Claude** | Kimi K3 for UI parts |
| 9 — Walk, drive, Outbreak | Hard | **Claude** | Kimi K3 for menus and settings |
| 10 — Saves, modes, map editor | Medium | Freebuff · DeepSeek V4 | GLM-5.x |
| 11 — Tutorial, audio, languages, mobile | Easy | Freebuff · DeepSeek V4 Flash | OpenCode free model |
| 12 — Polish and release | Medium | OpenCode · GLM-5.x | Claude for a final code review |

**When to switch up to Claude mid-phase:**

- [ ] The same bug survives 2–3 fix attempts
- [ ] The game drops below 60 FPS and the free model cannot find why
- [ ] Changes start breaking features that already worked
- [ ] Before approving each Hard phase, ask Claude to review the code once

## Switching between agents safely

Every agent works from the same three files, so you can move between tools without losing progress.

1. **One-time setup:** save the build guide's "Master instructions" section as `AGENTS.md` in the project root. Most agents (OpenCode, Freebuff/Codebuff, Claude Code via a `CLAUDE.md` that says "Read AGENTS.md") pick it up automatically.
2. **Keep `/docs/PROGRESS.md` current:** the agent updates it at the end of every work session: what is done, what is next, known bugs.
3. **Commit after every working step:** if a model breaks something, roll back to the last good commit instead of asking it to fix its own mess.
4. **One agent at a time:** never let two tools edit the project at once.

**Start message for any agent:**

```text
Read AGENTS.md and /docs/PROGRESS.md. We are on Phase N.
Continue from where PROGRESS.md says we stopped. Before writing code,
summarise in 3 lines what you will do next.
```

**Hand-off message when switching to Claude for a hard part:**

```text
Read AGENTS.md and /docs/PROGRESS.md. Another agent built Phases 0-N.
Review the code for Phase N, list the top problems, then fix: [describe
the bug or feature]. Update PROGRESS.md when done.
```

**Cost tips:** start a fresh session per task instead of one endless chat, and point the agent at the exact files to change. Long sessions burn the most tokens.

## Sources

Free model lists and rankings change monthly; recheck before each phase.

- [Freebuff on npm](https://www.npmjs.com/package/freebuff) and [Codebuff README](https://cdn.jsdelivr.net/gh/codebuffai/codebuff@main/README.md)
- [Freebuff launch: 5 daily hours on DeepSeek V4 Flash](https://www.runtimewire.com/article/freebuff-free-coding-agent-deepseek-v4-flash)
- [Freebuff models overview (Bitdoze)](https://www.bitdoze.com/freebuff-free-ai-coding-agent/)
- [Freebuff review: ads and privacy](https://www.developersdigest.tech/blog/freebuff-free-coding-agent-ads-privacy-what-it-costs-2026)
- [OpenCode](https://opencode.ai/) and [OpenCode pricing (Oct 2026)](https://www.layer3labs.io/guides/opencode-pricing)
- [OpenCode Zen free models list](https://freellm.net/providers/opencode)
- [How to use OpenCode for free (Towards AI)](https://pub.towardsai.net/how-to-use-opencode-for-free-in-2026-90791d1a6d84)
- [Best open-weight LLMs for coding, Oct 2026 (Hashnode)](https://hashnode.com/blog/best-open-weight-llms)
- [Best open-source LLMs, Oct 2026 (Morph)](https://www.morphllm.com/best-open-source-llm)
- [Best open-weight LLM for agentic coding (HowAIWorks)](https://howaiworks.ai/best-open-weight-llm-agentic-coding/)
- [Open-weight models that matter in 2026 (Cline)](https://cline.bot/blog/best-open-weight-models-that-matter-in-2026)
