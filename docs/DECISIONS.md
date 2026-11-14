# Decisions

Important choices and why, newest first. Plain language.

## 2026-11-14 — Phase 0.5 approved; Tropical Coast is the main look

**Owner decisions:** Phase 0.5 is approved. The main look is **Tropical Coast**. The working title **Terra Nova** is final.

**What this means:** Tropical Coast is the default style for new cities and the reference look for future buildings, street furniture and landmarks. The other two approved styles (Garden City, Lankan Fort Town) stay in the game as alternative looks. Full style content, district painting and the unlock ladder still arrive in Phase 13. If a later phase needs a default `styleId`, use `tropical-coast`.

**Recorded in:** this file, `docs/PROGRESS.md`, `docs/phases/phase-0.5.md`, the specs index note and the next-session prompt.

## 2026-11-14 — Phase 0.5 built: three original looks to compare

**Decision:** Ship a look-test screen reachable from the title screen ("Compare looks") with the three owner-approved styles: **Garden City**, **Lankan Fort Town**, **Tropical Coast**. The default view is **tabs** (one street block, flip between looks); a **side-by-side** button shows all three at once. Each style is our own low-poly Three.js geometry: different palette, roof shape, facade details, street furniture and one landmark (Garden Pavilion, Fort Clock Tower, Coast Lighthouse).

**Data:** `src/data/styles.json` follows the approved `city-styles` shape (`id`, `nameKey`, `descKey`, `palette`, `roofKit`, `facadeKit`, `streetFurniture`, `landmarks`, `buildingDefs`, `unlock`) and also holds the shared street-block plan and sizes. A neutral fallback style is used and logged when a model is missing. English-only i18n keys; no Sinhala/Tamil work.

**Originality:** the reference screenshots (22 style picker, 13 industry panel) were used only to understand flow and layout logic. Our layout is our own: three style cards with a colour swatch, a live 3D block and a short caption. No reference art, names, UI styling, text or sounds were copied. The reference's 14 paid styles, painted district brush and thumbnails are not built (Phase 13).

**Comparison choices:** the camera is fixed (no auto-spin) so all three panels are seen from the identical angle, which makes judging shapes fair. The Garden Pavilion was made taller on purpose so its landmark is not hidden behind the two-storey office.

**Why:** the owner asked to compare the looks and pick one before art direction is locked. The phase is the look slice only; full style content and unlocks stay for Phase 13.

## 2026-11-14 — Phase 0.5 fixes found while playing

**Single-brace text placeholders were not filling in.** i18next defaults to `{{name}}`, but our approved text uses `{name}`. Result: the HUD showed "Day {day}" and the hover label showed "Blocked by {name}". Fixed the i18n setup to use single braces and translated the blocked-building name before filling it. A unit test now checks `Day 4` and `Blocked by Little Cottage`, and the browser preview test rejects any leftover `{` or raw `demo.` key.

**Sinhala/Tamil key test relaxed (files untouched).** The owner rule is English only until the MVP, so new English keys must not force edits to the kept Sinhala/Tamil files. The old test required identical key sets. It now requires the Sinhala/Tamil keys to be a **subset** of English (no orphan keys); missing keys still fall back to English. The files themselves were not changed.

## 2026-11-14 — English only until the MVP; other languages come after

**Decision:** English is the only language we write, test and review until the MVP (the first full, playable release, end of Phase 16) is built. Sinhala, Tamil and any other language move to a post-MVP step. Every player-facing string is still an i18n key (so translating later is easy), but new keys only need English. Existing Sinhala and Tamil files from Phase 0 stay in the repo as they are, are not extended or reviewed, and missing keys already fall back to English. Language fonts (Noto Sans Sinhala/Tamil), the translator question and the Tamil/Sinhala wrapping checks move to post-MVP too.

**Why:** translating and testing three languages while rules still change slows every phase. English first, translate once the game is stable.

**Phase 0 adjustment (same day):** the build already had all three languages. The UI now offers English only (`ENABLED_LANGUAGES`), a stored Sinhala/Tamil preference falls back to English, and the browser tests assert that Sinhala and Tamil are not selectable. The kept locale files and the unit test that their keys match English stay for after the MVP.

**What changed in the docs:** AGENTS.md, languages spec, phase 15 notes, Build Guide, Agent Build Spec, PROGRESS.md, ASSETS.md, the specs index and the next-session prompt.

## 2026-11-14 — Phase 0 built: Terra Nova, Coins, and the tool shell

**Owner choices:** the working title is **Terra Nova** and money is shown as **Coins (◉)**.

**What was built:** Vite + React + TypeScript + Three.js with ESLint, Vitest and Playwright; a title screen with New City; English/Sinhala/Tamil translation files; the hotkey registry with the Esc order; the command/undo bus; a versioned save schema with migrations; the game clock; performance budgets; and a small original 3D demo scene.

**Why a demo scene:** the phase exists to prove the tool shell before roads, zones and utilities. A tiny 24×24 map with a river and five buildings lets the real hover preview (green/red) and real bulldoze/undo be seen and tested now. The demo map will be replaced by the Phase 1 world.

**Tech choices in plain language:**
- All numbers live in `src/data/*.json` (balance, bulldoze, saves, perf budgets, hotkeys, categories), never hard-coded.
- The simulation is plain TypeScript with no browser code, so it can be tested without a screen.
- Saves use an ordered migration list: one small function per version step. Phase 0 stores only preferences in the browser; the IndexedDB album comes in Phase 14.
- Translation files are loaded only when chosen (each is about 3 KB), keeping the first load small.
- The 3D look is original low-poly boxes and CSS gradients; no third-party art or fonts are bundled.

**Tests:** 89 unit tests and 10 browser tests pass. They cover every Phase 0 rule, refund variant, save lifecycle and Esc transition, and check the hover preview in the running game for both green and red.

## 2026-11-14 — Prompts folder, and no commits without the owner's OK

**Decision:** (1) All session prompts live in `docs/prompts/`. The current one is `docs/prompts/NEXT_SESSION_PROMPT.md`; older ones are kept in `docs/prompts/old/`, named by date and target phase. (2) The agent never commits or pushes until the owner confirms in chat, each time. This replaces the earlier "commit in small steps" line in AGENTS.md (commits are still small once approved).

**Why:** the owner wants to see changes before they enter git history and wants old prompts easy to find.

**Also:** agents must check the matching reference screenshots in `/screenshots` before building each feature, for behaviour and layout logic only (originality rules still apply). Added to AGENTS.md and the starting prompt.

## 2026-11-13 — Every phase starts in a new session from a ready-made prompt

**Decision:** `docs/prompts/NEXT_SESSION_PROMPT.md` holds the exact prompt the owner pastes into a new agent session. It currently targets Phase 0. **Rule (in AGENTS.md, "Session hand-off"):** when a phase is completed, the agent must rewrite that file with the prompt for the next phase, including files to read, an approval check, what to build, carried-over issues and the finishing steps. If a phase is unfinished, it writes a "continue Phase N" prompt instead.

**Why:** long sessions get confused and expensive. A fresh session per phase, started from one known prompt, keeps work consistent and lets the owner switch agents or tools safely.

## 2026-11-13 — Keep stricter road rules than the reference

Hands-on tests showed the reference game accepts shallow junction angles, highways joined straight to streets, tiny drags without a message, and long water-side spans. **We keep our stricter approved rules** (20° minimum junction angle, highways only via ramps, a "too short" message, bridge span limits, bridge style by span). **Why:** fewer messy layouts, clearer feedback, and simpler traffic and junction geometry.

## 2026-11-13 — Phase 0–2 specs approved (not built)

The owner approved all 12 specs used by Phases 0, 0.5, 1 and 2: hud-toolbar, bulldoze-undo, languages, saves, day-night, performance, city-styles, terrain, maps-new-city, roads, road-structures, junctions. **The owner also said not to build anything yet.** Approval means the specs are the agreed reference; building waits for a separate go-ahead.

## 2026-11-13 — Phase 0–2 details

| Topic | Decision |
| --- | --- |
| Road wear | Not in v1 |
| Steep roads | Override key allows up to 15 % slope at double cost |
| Tunnels under water | Not in v1 |
| Bridge style | Automatic by span (beam / arch / cable) |
| Traffic signals | Fixed 30-second cycle in v1 |
| Roundabout prices | 2,000 / 4,000 / 7,000 |
| Day length | 24 real minutes per game day at ×1 (adjustable 6–60) |
| Autosaves | Keep the last 3 per city |
| City styles | Looks only; 3 at start, one more every 2,000 residents |
| Undo bulldoze | Restores the building and residents within 1 game hour |
| Map expansion | Later; whole map open in v1 |

The Phase 0–2 specs were approved later the same day (see above).

## 2026-11-13 — Owner answers to the first 10 open questions

| Topic | Decision |
| --- | --- |
| Game modes | Sandbox / Classic / Tough / Scenarios ("Career" in older documents = Classic) |
| Loans | 3 sizes, up to 3 active loans, credit rating AAA–D, city bonds later |
| Taxes | 0–30 % per zone; residents get angry above 14 % |
| Roads | Road table approved as starting values |
| Terrain | 8 m cells, cost 1 per m³ moved, heights 400 m / −60 m, hills unlock at 500 residents |
| Zone densities | Low / medium / high for every zone type |
| First content | Styles: Garden City, Lankan Fort Town, Tropical Coast. Maps: Green Valley, Tea Slopes, Coral Bay, Twin Lakes |
| Starting money | Classic 100,000; Tough 50,000; Sandbox unlimited |
| v1 scope | Deathcare, tourism, trams, rail, harbour, airport stay in v1. Outbreak mode moves to after v1 |
| Refunds | 100 % same day, 50 % later, 0 % for grown buildings |

**Why:** these choices fix the data shapes (loans, zones, modes) and the first content, so Phase 0–2 can start without guessing. Specs stay draft until each is signed off.

## 2026-11-13 — Every feature needs a complete spec before it is built

**Decision:** We added a standard (`/docs/standards/FEATURE_STANDARD.md`) with 21 aspects every feature spec must cover: purpose, rules, blocked cases with exact player messages, edge cases, controls, feedback, effects on other systems, balance, game modes, saved data, undo, performance, platforms, languages and accessibility, error handling, art, tests, sign-off, variants, lifecycle, and combinations. One spec per feature lives in `/docs/specs/` (57 drafted, index in `/docs/specs/README.md`).

**Why:** AI agents fill gaps with guesses. Writing down every type of road, every state a building can be in, and every case the game must refuse (too steep, on water, no money) before coding means fewer bugs, fewer arguments later, and tests that prove each rule works.

**Rules that come with it:**
- A feature is built only after its spec is **approved** by the owner.
- Validation, undo, performance and tests must cover **every variant and every lifecycle transition**, not just the feature in general.
- A phase is done only when all its specs are **tested**.
- Numbers we could not confirm are marked **PROPOSED** and listed as open questions.

**Also decided in this audit:**
- The 17-phase plan from *Agent Build Spec — Original City Builder.md* is used for phase numbers (it supersedes the Build Guide's 14 phases).
- Game modes are named Sandbox / Classic / Tough / Scenarios (Classic replaces "Career"). Pending owner confirmation.
- `AGENTS.md` was created from the Build Guide's Master instructions, with the spec rule appended.
- Research screenshots of the reference game are git-ignored and must never be published.
